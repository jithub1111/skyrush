// Keeps a copy of the game on the device, so the installed app also opens without internet.
// Always asks the website first, so an update shows up the next time the game is opened.
const NAME = 'skyrush-1', FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('skyrush-') && n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())));
const keep = async (key, res) => { const c = await caches.open(NAME), old = await c.match(key), tag = res.headers.get('etag'); if (!old || !tag || old.headers.get('etag') !== tag) await c.put(key, res); };
addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || q.headers.has('range')) return;
  if (FONTS.test(q.url)) { e.respondWith(caches.match(q).then((r) => r || fetch(q).then((n) => { e.waitUntil(keep(q, n.clone()).catch(() => {})); return n; }))); return; }
  if (u.origin !== location.origin || !u.href.startsWith(registration.scope)) return;
  const key = u.origin + u.pathname;
  e.respondWith(fetch(key, { cache: 'no-cache' }).then((n) => { if (n.ok) e.waitUntil(keep(key, n.clone()).catch(() => {})); return n; }, async (err) => { const r = await caches.match(key); if (r) return r; throw err; }));
});
