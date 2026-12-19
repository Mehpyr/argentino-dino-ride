/* Argentino – Dino Ride · offline support for the installed app (home screen).
   BUILD is replaced with the commit id by the GitHub Pages workflow, so every deploy gets a fresh cache
   and installed copies update on their next start. */
const BUILD = '__BUILD__';
const CACHE = 'argentino-' + BUILD;
const STAMPED = BUILD.indexOf('__') !== 0; // not stamped (served without the workflow): prefer the network
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/lib/three.min.js', 'js/util.js', 'js/audio.js', 'js/models/treetop-falls.js', 'js/world.js', 'js/island-walk.js', 'js/island-parts.js', 'js/daynight.js', 'js/dino-model.js',
  'js/dino-platform.js', 'js/dino.js', 'js/raptor-model.js', 'js/raptors.js', 'js/band-model.js', 'js/band.js', 'js/player.js', 'js/pet-model.js', 'js/pet.js', 'js/hud.js', 'js/main.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('argentino-') === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (!STAMPED) {
    e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // cache first (works offline); ?lang=de etc. still finds the cached page
  e.respondWith(
    caches.open(CACHE).then((c) =>
      c.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) c.put(req, res.clone());
        return res;
      }))
    )
  );
});
