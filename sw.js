// Keeps the app opening without a connection. Pages and scripts: network first, so updates arrive at once.
// Pictures: cache first. Firestore keeps its own offline copy of the data.
const V = 'fz-v1';
const SHELL = ['./', 'index.html', 'fz.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/fz.svg', 'icons/app-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  const put = res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); } return res; };
  if (r.mode === 'navigate' || /\.(js|html|webmanifest)$/.test(u.pathname)) {
    e.respondWith(fetch(r).then(put).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(put)));
});
