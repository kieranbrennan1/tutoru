// Keeps TutorU working with a weak signal: serve saved files first, refresh them in the background.
const CACHE = 'tutoru-v10';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'tutor.js', 'tas.js', 'catalog.js', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/logo.svg',
  'https://cdn.jsdelivr.net/npm/lucide@1.61.0/dist/umd/lucide.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; }).catch(() => hit || Response.error());
    return hit || net;
  }));
});
