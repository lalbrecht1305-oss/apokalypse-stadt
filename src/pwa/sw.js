// Macht das Spiel offline startbar. VERSION wird beim Bauen gesetzt, damit neue Versionen ankommen.
const V = 'apo-__VERSION__', KARTE = 'apokarte-1', MAX = 900;
const FILES = ['./', './index.html', './three.js', './karte.js', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('apo-') && n !== V && n !== 'apo-foto-1').map(n => caches.delete(n)))).then(() => self.clients.claim())));
let zahl = 0;
async function kachel(req) { // Kartenstücke: einmal geladen, auch ohne Netz da
  const c = await caches.open(KARTE), h = await c.match(req); if (h) return h;
  const r = await fetch(req); if (r.ok) { c.put(req, r.clone()); if (++zahl % 60 === 0) c.keys().then(k => { if (k.length > MAX) k.slice(0, k.length - MAX).forEach(x => c.delete(x)); }); } return r;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url);
  if (u.hostname === 'tiles.openfreemap.org') { if (/\.pbf$/.test(u.pathname)) e.respondWith(kachel(e.request)); else e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(KARTE).then(q => q.put(e.request, c)); } return r; }).catch(() => caches.match(e.request))); return; }
  if (u.origin !== location.origin || /foto\.bin$/.test(u.pathname)) return; // die Foto-Prüfung merkt sich das Spiel selbst
  // Erst Netz (neueste Version), ohne Netz aus dem Speicher
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(q => q.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
