/*
 * ASCENSION PWA service worker. Cache only the tiny offline shell and immutable,
 * content-hashed Next.js static assets. Dynamic routes, query-driven records,
 * API responses, requests with user data, and all non-GET requests are excluded.
 */
const CACHE_PREFIX = 'ascension-pwa-';
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const PRECACHE_URLS = ['/offline.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE_URLS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

function isHashedNextStaticAsset(url) {
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/_next/static/')) return false;
  // Require a filename segment containing a sufficiently long hex content hash;
  // avoid caching mutable manifests, build metadata, and un-hashed resources.
  const filename = url.pathname.split('/').pop() || '';
  return /(?:^|[.-])[a-f0-9]{8,}(?:[.-]|$)/i.test(filename);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Serve explicitly precached app chrome (manifest and icon) offline as well.
  if (PRECACHE_URLS.includes(url.pathname) && !url.search && request.mode !== 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(request)) || fetch(request);
    })());
    return;
  }

  if (request.mode === 'navigate') {
    // Do not cache navigations or dynamic records. The offline page is shown only
    // when the network request fails (not for server errors or application routes).
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch (_error) {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('/offline.html')) || Response.error();
      }
    })());
    return;
  }

  // Only immutable content-hashed static files may use cache-first. Reject any
  // query string so query-driven variants or user-specific resources stay uncached.
  if (url.search || !isHashedNextStaticAsset(url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })());
});
