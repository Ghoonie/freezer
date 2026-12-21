// Keeps the app opening without a connection. Pages and scripts: network first, so updates arrive at once.
// Pictures: cache first. Firestore keeps its own offline copy of the data.
const V = 'fz-v3';
const SHELL = ['./', 'index.html', 'fz.js', 'recipes.js', 'firebase-config.js', 'manifest.webmanifest', 'icons/fz.svg', 'icons/app-192.png'];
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

// Daily "곧 녹아요" message. Safari requires every push to show a notification, so this always shows one.
self.addEventListener('push', e => {
  let d = {};
  try { const j = e.data ? e.data.json() : {}; d = Object.assign({}, j.notification || {}, j.data || {}); } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || '우리집 냉동실', {
    body: d.body || '냉동실을 확인해 주세요', icon: 'icons/app-192.png', badge: 'icons/app-192.png', tag: 'daily', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return clients.openWindow(url);
  }));
});
