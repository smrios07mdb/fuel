// mTOR service worker: app shell works offline, updates land on the next open.
// Publishing the site fills in the commit (.github/workflows/site.sh), so every version has a cache of its own.
const CACHE = 'fuel-c99f49631181';
// The SHA-256 of each file of this version, filled in by publishing too. Empty in a copy that was not published.
const PRINTS = {'fonts/LICENSE-bricolage-grotesque.txt':'923f4ddf0fd39f9b7794ab0df7332f3d95dc43e8ad7ec2289d6d9e8491177f51','fonts/LICENSE-dm-mono.txt':'d2766c396a8534cba53340f8af2037749b6a0a1dd3587348c917a70e779d2e32','fonts/LICENSE-dm-sans.txt':'6fbd040a29c2037a765dfb9f2561e9965b5c95c6dcb5dce516089d63d5f17af7','fonts/bricolage-grotesque-latin-800.woff2':'3e1b5f0a56ee995b7c1445bc54e6ec98c5dffb585ef5c4baf86731cf68e27c61','fonts/dm-mono-latin-400.woff2':'e1896b13b2b1bb112fac2f9571bd6c40e118746e77a4511edbf43fbb41bf3e1e','fonts/dm-mono-latin-500.woff2':'9964608a849396bd00c4bfd7034afe03486469dcf20b4f6b8cbdfdd310369951','fonts/dm-sans-latin-400.woff2':'4ab51eb2cd7305d177187908d6397474d4520663f6c6e572feb0a64f4fa80006','fonts/dm-sans-latin-500.woff2':'19bf1984956517c35c2bd35b6cdedac12a21d6fcd3596c614ecdfb88b648909d','fonts/dm-sans-latin-700.woff2':'35c5efa0e5daa52ee5c6500f5be354bf751fb65c4e49e1d6806c6eb5883e8fe9','icon-180.png':'d86d43b88b57d86b8d4f1acc3ff3909ba7b4e4635ccaa5e286fae1a8022b6c2e','icon-192.png':'3e1d189f51a80f71c8a020893a23918edacc4df6c8babf195c7b0ed28184824a','icon-512.png':'3f55182eec32d2030748d18bee70fed7b88c7c27c119f1114e39f9d9f0f0fa0c','index.html':'5a500624df318b5fec71299f811a50d52f323493f45efa6038509c0ea5137e9e','manifest.webmanifest':'472d58839303b6d305891c771ab5ca5b8f2e21fe15aa2ce30c1699736612ec4c','page/app.js':'306275d435cff9fe6a7e13f9c73b3b3a52e6e0cafa5efb60721aaa1c7ada0f94','page/data.js':'583f3ef20f046fb08084bf949f1bd00f131ffcdfd4e2cbf2959f978b5234fefe','page/foods.js':'8f5adc3205ae1cd93ebd7f13dbdab1d934531bff5dab90da8f94c21dc5eef23f','page/progress.js':'51d80ca32d2deb53607e1a4452d8c677ebc2a58144ac2857e73da500184ecb3b','page/readings.js':'1c80cc758596d4234846f311be0da4943ad6ef013a14e9c3017f22fae6e64799','page/settings.js':'4543f6b56d76bc0581c503198992ecfccec952bc9acd97b99d52e7de5a3c8aaa','page/style-last.css':'51540058f4c043fde9abf3ddffffb419caff1c34e8e1abf765c9ecfee588cb2a','page/style.css':'737086cb3f28a650970c09f017ece15647df78b00f74ab36a766f50c12dd2735','page/today.css':'b0ffc73ce34f3f57290374c544d553f88f63cb01ebac71194b24f4a1d614fb8b','page/today.js':'1dd9be5831ea6e2e62cf45b28c19a91f267a489702207cb6c95d92c8f114208b','page/train.css':'d8f8bdfbf02e2e4580a53b55546dbb747b4c7d134e6165c5ee8af1c5d072a21d','page/train.js':'cb3adcfb62b10aee51d7e1c9dfe7c838bc2659b713626b887491d98375e2be53'};
const SHELL = ['./', 'index.html',
  'page/style.css', 'page/train.css', 'page/today.css', 'page/style-last.css',
  'page/data.js', 'page/foods.js', 'page/train.js', 'page/today.js', 'page/readings.js', 'page/progress.js', 'page/settings.js', 'page/app.js',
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
