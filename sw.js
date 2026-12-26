// Keeps a copy of the game on the device, so the installed app also opens without internet.
// Asks the website first, so an update shows up the next time the game is opened. The big car files come from the device at once
// and are compared with the website afterwards: a changed car is there the next time.
const NAME = 'skyrush-1', FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, CARS = /\/models\/(?!list)/, asked = new Set();
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('skyrush-') && n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())));
const keep = async (key, res) => { const c = await caches.open(NAME), old = await c.match(key), tag = res.headers.get('etag'); if (!old || !tag || old.headers.get('etag') !== tag) await c.put(key, res); };
const ask = async (key) => { const n = await fetch(key, { cache: 'no-cache' }); if (n.ok) asked.add(key); return n; };
addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || q.headers.has('range')) return;
  if (FONTS.test(q.url)) { e.respondWith(caches.match(q).then((r) => r || fetch(q).then((n) => { e.waitUntil(keep(q, n.clone()).catch(() => {})); return n; }))); return; }
  if (u.origin !== location.origin || !u.href.startsWith(registration.scope)) return;
  const key = u.origin + u.pathname;
  if (CARS.test(key)) { e.respondWith(caches.match(key).then((r) => { if (r) { if (!asked.has(key)) { asked.add(key); e.waitUntil(new Promise((f) => setTimeout(f, 6000)).then(() => ask(key)).then((n) => n.ok && keep(key, n)).catch(() => {})); } return r; } return ask(key).then((n) => { if (n.ok) e.waitUntil(keep(key, n.clone()).catch(() => {})); return n; }); })); return; }
  e.respondWith(fetch(key, { cache: 'no-cache' }).then((n) => { if (n.ok) e.waitUntil(keep(key, n.clone()).catch(() => {})); return n; }, async (err) => { const r = await caches.match(key); if (r) return r; throw err; }));
});
// the installed app asks for every car file to be kept
let busy = false;
addEventListener('message', (e) => { const l = e.data?.keep; if (!Array.isArray(l) || busy) return; busy = true;
  e.waitUntil((async () => { const c = await caches.open(NAME), full = l.map((f) => new URL(f, registration.scope).href), miss = []; for (const f of full) if (f.startsWith(registration.scope) && !(await c.match(f))) miss.push(f); let n = 0; const of = miss.length; const tell = () => e.source?.postMessage({ cars: n, of }); if (of) tell();
    await Promise.all([0, 1, 2].map(async () => { for (let f; (f = miss.shift());) { try { const r = await ask(f); if (r.ok) await keep(f, r); } catch { } n++; tell(); } })); })().finally(() => (busy = false))); });
