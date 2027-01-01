const CACHE_NAME = 'gurugaman-pwa-v6';
const DATA_CACHE = 'gurugaman-data-v6';

function scopedPath(rel) {
  return new URL(rel, self.registration.scope).pathname;
}

function getPrecacheUrls() {
  return [
    scopedPath(''),
    scopedPath('manifest.json'),
    scopedPath('favicon.ico'),
    scopedPath('icons/favicon-32x32.png'),
    scopedPath('icons/favicon-48x48.png'),
    scopedPath('icons/apple-touch-icon.png'),
    scopedPath('icons/icon-192.png'),
    scopedPath('icons/icon-512.png'),
    scopedPath('icons/icon-maskable-512.png'),
    scopedPath('data/routes.json'),
    scopedPath('data/stops.json'),
    scopedPath('data/fares.json'),
    scopedPath('data/metadata.json'),
  ];
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        getPrecacheUrls().map((url) =>
          fetch(url, { cache: 'no-cache' })
            .then((res) => {
              if (res.ok) return cache.put(url, res);
            })
            .catch(() => undefined)
        )
      );
      self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== DATA_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const dataPrefix = scopedPath('data/');
  const staticPrefix = scopedPath('_next/static/');
  const iconsPrefix = scopedPath('icons/');
  const homePath = scopedPath('');

  // Offline-first for official transit JSON datasets
  if (url.pathname.startsWith(dataPrefix)) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => null);
        if (cached) {
          networkPromise;
          return cached;
        }
        const precached = await caches.match(request);
        if (precached) return precached;
        const fresh = await networkPromise;
        return fresh || new Response('Offline data unavailable', { status: 503 });
      })
    );
    return;
  }

  // Navigation requests: network first with cached app shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          return res;
        })
        .catch(async () => {
          return (await caches.match(request)) || (await caches.match(homePath));
        })
    );
    return;
  }

  // Static Next.js assets: stale-while-revalidate
  if (url.pathname.startsWith(staticPrefix) || url.pathname.startsWith(iconsPrefix)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fetchPromise = fetch(request)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'REFRESH_TIMETABLES') {
    event.waitUntil(
      caches.open(DATA_CACHE).then(async (cache) => {
        const dataUrls = [
          scopedPath('data/routes.json'),
          scopedPath('data/stops.json'),
          scopedPath('data/fares.json'),
          scopedPath('data/metadata.json'),
        ];
        await Promise.allSettled(
          dataUrls.map((u) =>
            fetch(u, { cache: 'reload' }).then((r) => {
              if (r.ok) return cache.put(u, r);
            })
          )
        );
        const clients = await self.clients.matchAll();
        clients.forEach((c) => c.postMessage({ type: 'TIMETABLES_REFRESHED', timestamp: Date.now() }));
      })
    );
  }
});
