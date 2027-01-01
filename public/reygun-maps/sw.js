const V = 'mapa-0.6.2', F = ['index.html', 'app.css', 'app.js', 'core.js', 'places.js', 'roads.js', 'portal.js', 'manifest.json', 'lib/leaflet.css', 'lib/leaflet.js', 'lib/fflate.js', 'lib/proj4.js', 'brand/forge.webp', 'brand/g-studio.webp', 'brand/g-arcade.webp', 'brand/g-pro.webp', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-180.png'];
const fill = async () => { const c = await caches.open(V); await Promise.all(F.map(async f => { if (!await c.match(f)) { const r = await fetch(new Request(f, { cache: 'reload' })); if (!r.ok) throw new Error(f); await c.put(f, r); } })); };
self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mapa-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// App lang ang iniimbak. Hindi iniimbak ang tiles ng Esri/OSM o sagot ng portal.
// Binubuo ulit ang imbakan sa bawat bukas, kung sakaling nabura ito ng service worker ng portal (iisang domain).
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(caches.open(V).then(c => c.match('index.html')).then(r => r || fetch(e.request))); e.waitUntil(fill().catch(() => {})); return; }
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
