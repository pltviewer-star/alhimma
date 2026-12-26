// Page and script: network first, so updates arrive. Large fixed files: cache first.
const V = 'himma-3', BIG = /\/(asr|pack|fonts)\/|warsh\.json|similar\.json/;
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(['./', 'app.js', 'engine.js', 'warsh.json', 'similar.json', 'fonts/warsh.woff2', 'icon.svg'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const net = () => fetch(e.request).then(r => { if (r.status === 200) { const k = r.clone(); caches.open(V).then(c => c.put(e.request, k)).catch(() => {}); } return r; });
  e.respondWith(BIG.test(u.pathname) ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true })));
});
