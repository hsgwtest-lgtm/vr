// アプリ本体はつながっていれば最新を取得。大きいデータ(vendor/splats)は保存分を優先する
const CACHE = 'gs-room-v1';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'js/main.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/spark.module.min.js', 'vendor/addons/postprocessing/Pass.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('gs-room-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const net = (opt) => fetch(e.request, opt).then((res) => {
    if (res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  });
  e.respondWith(/\/(vendor|splats)\//.test(e.request.url)
    ? caches.match(e.request).then((r) => r ?? net())
    : net({ cache: 'no-cache' }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
