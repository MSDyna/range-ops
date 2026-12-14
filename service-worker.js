const CACHE = 'range-ops-v109';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './qualifications.js',
  './shot-timer.js',
  './stage-timer.js',
  './timer-styles.css',
  './drill-library.css',
  './training-center.css',
  './qualification-manager.css',
  './drill-library.js',
  './drills.js',
  './training-center.js',
  './manifest.webmanifest',
  './resources/DryFire Training Program.pdf',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './assets/topo-pattern.svg',
  './assets/msd-mark-transparent.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(FILES))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE).map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) {
    if (!['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) return;

    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(event.request);
        if (cached) return cached;

        try {
          const response = await fetch(event.request);
          if (response.ok || response.type === 'opaque') {
            cache.put(event.request, response.clone()).catch(() => {});
          }
          return response;
        } catch (error) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then(cached =>
          cached || caches.match('./index.html')
        )
      )
  );
});
