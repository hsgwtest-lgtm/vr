// つながっていれば常に最新を取得し、オフラインのときだけ保存分を使う
const CACHE = 'zushin-v3';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/kosugi-maru-400.woff2', 'voice/index.json', 'voice/pack.bin', 'music/index.json', 'music/0.mp3', 'music/1.mp3', 'music/2.mp3', 'music/3.mp3',
  ...['main', 'shade', 'kit', 'bank', 'city', 'town', 'air', 'robot-model', 'robot', 'cockpit-model', 'cockpit', 'kaiju-models', 'kaiju-rig', 'kaiju', 'chick', 'fx', 'combat', 'base', 'game', 'stages', 'lines', 'ui', 'pad', 'sound'].map((f) => `js/${f}.js`),
  'vendor/three.module.min.js', 'vendor/three.core.min.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // 同じドメインの他アプリのキャッシュには触らない
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('zushin-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
