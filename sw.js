// Network-only for normal use. Cache just the public, self-contained connection screen.
const CACHE = 'smv-connection-v1';
const OFFLINE = '/app/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.add(new Request(OFFLINE, {cache: 'reload'})))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('smv-connection-') && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !(/\.html$|\/$/i.test(url.pathname))) return;
  event.respondWith(fetch(request).catch(async () => {
    const screen = await caches.match(OFFLINE, {cacheName: CACHE});
    return screen || new Response('You are offline. Reconnect and refresh to try again.', {
      status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}
    });
  }));
});
