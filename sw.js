// mTOR service worker: app shell works offline, updates land on the next open.
// Publishing the site fills in the commit (.github/workflows/site.sh), so every version has a cache of its own.
const CACHE = 'fuel-fb35dec1187c';
// The SHA-256 of each file of this version, filled in by publishing too. Empty in a copy that was not published.
const PRINTS = {'fonts/LICENSE-bricolage-grotesque.txt':'923f4ddf0fd39f9b7794ab0df7332f3d95dc43e8ad7ec2289d6d9e8491177f51','fonts/LICENSE-dm-mono.txt':'d2766c396a8534cba53340f8af2037749b6a0a1dd3587348c917a70e779d2e32','fonts/LICENSE-dm-sans.txt':'6fbd040a29c2037a765dfb9f2561e9965b5c95c6dcb5dce516089d63d5f17af7','fonts/bricolage-grotesque-latin-800.woff2':'3e1b5f0a56ee995b7c1445bc54e6ec98c5dffb585ef5c4baf86731cf68e27c61','fonts/dm-mono-latin-400.woff2':'e1896b13b2b1bb112fac2f9571bd6c40e118746e77a4511edbf43fbb41bf3e1e','fonts/dm-mono-latin-500.woff2':'9964608a849396bd00c4bfd7034afe03486469dcf20b4f6b8cbdfdd310369951','fonts/dm-sans-latin-400.woff2':'4ab51eb2cd7305d177187908d6397474d4520663f6c6e572feb0a64f4fa80006','fonts/dm-sans-latin-500.woff2':'19bf1984956517c35c2bd35b6cdedac12a21d6fcd3596c614ecdfb88b648909d','fonts/dm-sans-latin-700.woff2':'35c5efa0e5daa52ee5c6500f5be354bf751fb65c4e49e1d6806c6eb5883e8fe9','icon-180.png':'d86d43b88b57d86b8d4f1acc3ff3909ba7b4e4635ccaa5e286fae1a8022b6c2e','icon-192.png':'3e1d189f51a80f71c8a020893a23918edacc4df6c8babf195c7b0ed28184824a','icon-512.png':'3f55182eec32d2030748d18bee70fed7b88c7c27c119f1114e39f9d9f0f0fa0c','index.html':'e331c4baea58fa25f335acafa44885c216a819bd80b5d55543cb37a41a64d673','manifest.webmanifest':'472d58839303b6d305891c771ab5ca5b8f2e21fe15aa2ce30c1699736612ec4c','page/app.js':'e5372b48e69669e5b650135348ac5794faf1f9127b5def3d573fdfea46d8f362','page/data.js':'4b703894ac650b1075687497f1bb37321afd82ba7943a51a6c36f19a8cbe3612','page/foods.js':'5d362f9f1ab2bcf08a0d2d33aa87a7d4e227ce39338f81ffc0dc6a3edd3b700f','page/progress.js':'68018322e10f4ac99cdc9ff626d9974b260b67a1aef3bc02f5312a185ebef26a','page/readings.js':'cdbdd96630b3af67f65bbba8fec3cc8a2f2df7cd37596bb035f8e44030429954','page/settings.js':'7ded452405c8be210664e775f434570c260b5af9a8cfae7338e89f92b08ef262','page/style-last.css':'5ee3a46d5acf06d1817f53e4db6d5e01c15267b6010b11d6aaf7c4295091bdef','page/style.css':'904a8a029bb944645f29774bf8b40af4dbe2b63dd9ae97574136a30124b48c72','page/today.css':'f08a85bcae7bc1ebdc1f7b2c343a186d886497f53d323d1415e405d725149e91','page/today.js':'ff14caf0f1aea9079f9ab0c495b912b53556d74cd801ab6ae71435fc404445fa','page/train.css':'5e3fe4aca1112a95f3d8ff7750a99ab0ac23e28f3292cf28d2708534f224016a','page/train.js':'72b8d53d74ec6052baa05d497b4defa67ec61ab5f35ac18fc9fd432669c93a28'};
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
