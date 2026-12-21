const CACHE_VERSION = 'ball-sort-v3';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const ICON_ASSETS = [
  '/manifest.json',
  '/assets/icons/icon.svg',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/icon-maskable-512.png',
  '/assets/icons/apple-touch-icon.png',
];

function isValidResponseForRequest(request, response) {
  if (!response || !response.ok) return false;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const dest = request.destination;
  const pathname = new URL(request.url).pathname.toLowerCase();

  if (dest === 'style' || pathname.endsWith('.css')) {
    return contentType.includes('text/css');
  }
  if (dest === 'script' || pathname.endsWith('.js')) {
    return contentType.includes('javascript');
  }
  if (request.mode === 'navigate' || dest === 'document') {
    return contentType.includes('text/html');
  }
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      // Cache HTML shell and static icons; CSS/JS are cached dynamically with strict MIME checks
      await Promise.allSettled(
        [
          cache.add(new Request('/index.html', { headers: { Accept: 'text/html' } })),
          ...ICON_ASSETS.map((url) => cache.add(url)),
        ].map((p) => p.catch(() => null))
      );
      return self.skipWaiting();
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
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  // Never intercept Vite internal dev/HMR endpoints
  if (
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/__vite') ||
    url.pathname.startsWith('/@id/') ||
    url.pathname.startsWith('/@fs/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Cache-first strategy for Google Fonts
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok || response.type === 'opaque') {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Never serve cached Vite dev module wrappers for CSS requests
  const isCodeOrDoc =
    request.mode === 'navigate' ||
    request.destination === 'document' ||
    request.destination === 'style' ||
    request.destination === 'script' ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js');

  if (isCodeOrDoc) {
    // Network-first so dev edits & new builds apply immediately, with MIME-safe offline fallback
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (isValidResponseForRequest(request, response)) {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached && isValidResponseForRequest(request, cached)) {
            return cached;
          }
          if (request.mode === 'navigate') {
            return (
              (await caches.match('/index.html')) ||
              new Response('Offline', { status: 503 })
            );
          }
          return Response.error();
        })
    );
    return;
  }

  // Images, manifest, icons: cache-first with network fallback
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
