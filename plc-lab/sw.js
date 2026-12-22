// つながっていれば常に最新を取得し、オフラインのときだけ保存分を使う
//   名前の頭「plclabvr-」は、同じドメインの「PLC実験室」（plclab-）と重ならないようにしてある
const CACHE = 'plclabvr-v3';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/kosugi-maru-400.woff2',
  'js/main.js', 'js/boardview.js', 'js/desk.js', 'js/flat.js', 'js/fx.js', 'js/game.js', 'js/guide.js', 'js/hall.js', 'js/hands.js', 'js/io.js', 'js/kit.js', 'js/ladder.js', 'js/layout.js',
  'js/lessons.js', 'js/line.js', 'js/parts.js', 'js/phys.js', 'js/plant.js', 'js/plc.js', 'js/programs.js', 'js/robot.js', 'js/shade.js', 'js/sim.js', 'js/sound.js', 'js/touch.js', 'js/vec.js', 'js/words.js',
  'vendor/three.module.min.js', 'vendor/three.core.min.js', 'vendor/cannon-es.js', 'voice/index.json', 'voice/pack.bin'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // 同じドメインの他アプリのキャッシュには触らない
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('plclabvr-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
