/*
 * The Logbook: service worker (offline support).
 * The page itself (index.html) is fetched from the network first, falling back to the saved copy
 * when offline or when the network takes more than 4 seconds; each good network copy is saved.
 * Icons and the manifest are served from the saved copy. Nothing else is touched, so Dropbox
 * requests and the test page always go to the network.
 * The app shows "A new version is ready" itself (see SHELL 13 in index.html); this file never
 * reloads a page.
 */
'use strict';
const CACHE = 'logbook-shell';
const ROOT = new URL('./', self.location).href;
const ASSETS = ['manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'].map(p => new URL(p, ROOT).href);
const isShell = url => url === ROOT || url === ROOT + 'index.html';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const res = await fetch(ROOT, { cache: 'no-store' });
    if (res.ok) await cache.put(ROOT, res);
    await Promise.all(ASSETS.map(a => cache.add(a).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => { event.waitUntil(self.clients.claim()); });

async function shell() {
  const cache = await caches.open(CACHE);
  const network = fetch(ROOT, { cache: 'no-store' }).then(async res => {
    if (res.ok) await cache.put(ROOT, res.clone());
    return res;
  });
  network.catch(() => {});
  try {
    const res = await Promise.race([network, new Promise(resolve => setTimeout(resolve, 4000, null))]);
    if (res && res.ok) return res;
  } catch (e) { /* offline: use the saved copy */ }
  return (await cache.match(ROOT)) || network;
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const clean = url.origin + url.pathname;
  if (isShell(clean)) { event.respondWith(shell()); return; }
  if (ASSETS.includes(clean)) {
    event.respondWith(caches.match(clean).then(hit => hit || fetch(req)));
  }
});
