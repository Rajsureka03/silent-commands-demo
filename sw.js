'use strict';
const scope = new URL(self.registration.scope);
const prefix = `silent-commands-shell:${scope.pathname}:`;
const cacheName = `${prefix}10-google-reads`;
const shell = ['calendar-access.mjs','contacts-access.mjs', 'cue-profile.mjs', 'workspace-read.mjs', 'manifest.webmanifest', 'icons/app-192.png', 'icons/app-512.png', 'icons/app-maskable-512.png', 'icons/apple-touch-icon.png'];
const assets = new Set(shell.map(path => new URL(path, scope).href));
const urlForPage = scope.href;
const index = new URL('index.html', scope);

self.addEventListener('install', event => {
  const requests = [...assets, urlForPage].map(url => new Request(url, {cache:'reload'}));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin) return;
  if (event.request.mode !== 'navigate') {
    if (assets.has(url.href)) event.respondWith(caches.open(cacheName).then(cache => cache.match(url.href)).then(hit => hit || fetch(event.request)));
    return;
  }
  if (url.pathname !== scope.pathname && url.pathname !== index.pathname) return;

  // Only the app shell is cached. Camera frames, contacts and lookup results never pass through this worker.
  const cache = caches.open(cacheName);
  const network = fetch(event.request,{cache:'no-cache'});
  event.waitUntil(Promise.all([cache, network.then(response => response.ok && !response.redirected ? response.clone() : null)]).then(async ([store, response]) => {
    if (!response) return;
    const etag = response.headers.get('etag');
    const cached = etag && await store.match(urlForPage);
    if (!etag || !cached || cached.headers.get('etag') !== etag) await store.put(urlForPage, response);
    else await response.body?.cancel();
  }).catch(() => {}));
  event.respondWith(network.catch(async () => (await (await cache).match(urlForPage)) || Response.error()));
});
