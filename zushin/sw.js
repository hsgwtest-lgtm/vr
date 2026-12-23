// つながっていれば常に最新を取得し、オフラインのときだけ保存分を使う
const CACHE = 'zushin-v1';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/main.js', 'js/city.js', 'js/robot.js', 'js/cockpit.js', 'js/kaiju.js', 'js/kaiju-models.js', 'js/game.js', 'js/stages.js', 'js/ui.js', 'js/fx.js', 'js/sound.js', 'js/geo.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/BufferGeometryUtils.js'];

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
