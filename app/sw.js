// Keeps TutorU working with a weak signal: saves the app's files and uses them when there is no connection.
const CACHE = 'tutoru-5e9ced163d';
const FILES = ['./', 'index.html', 'styles.css', 'start.css', 'full.css', 'together.css', 'app.js', 'tutor.js', 'tas.js', 'wall.js', 'lists.js', 'catalog.js', 'config.js', 'schools.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/logo.svg', 'icons/tu.svg', 'icons/wordmark.svg', 'icons/tab.png',
  'https://cdn.jsdelivr.net/npm/lucide@1.61.0/dist/umd/lucide.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // accounts, messages and tutors always come fresh from the database, never from this cache
  if (url.origin !== location.origin && url.hostname !== 'cdn.jsdelivr.net') return;
  // the newest version first; the saved copy only when there's no signal or it takes over 3 seconds
  const own = url.origin === location.origin;
  const net = fetch(e.request, own ? { cache: 'no-cache' } : {}).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; });
  const slow = new Promise(done => setTimeout(done, 3000));
  e.respondWith(caches.match(e.request, { ignoreSearch: own }).then(hit => {
    if (!hit) return net;
    if (!own) { net.catch(() => {}); return hit; }
    return Promise.race([net.then(r => (r.ok ? r : hit), () => hit), slow.then(() => hit)]);
  }));
  e.waitUntil(net.catch(() => {}));
});
