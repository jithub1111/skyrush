// Keeps a copy of the game on the device, so the installed app also opens without internet.
// Asks the website first, so an update shows up the next time the game is opened. The big model files come from the device at once, but only
// while they are the ones this version of the game was made with: models/list.json holds a checksum of each, and any other copy is fetched anew.
const NAME = 'skyrush-1', FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, MODELS = /\/models\/(?!list)/, LIST = 'models/list.json';
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('skyrush-') && n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())));
const keep = async (key, res) => { const c = await caches.open(NAME), old = await c.match(key), tag = res.headers.get('etag'); if (!old || !tag || old.headers.get('etag') !== tag) await c.put(key, res); };

// ---------- model files ----------
const home = registration.scope, sum = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 6).map((v) => v.toString(16).padStart(2, '0')).join('');
let list = null; // file name → checksum, read again each time the game is opened
const wanted = () => (list ||= Promise.race([fetch(home + LIST, { cache: 'no-cache' }).then((r) => (r.ok ? r.clone().json().then((l) => keep(home + LIST, r).catch(() => {}).then(() => l)) : Promise.reject(r.status))), new Promise((_, no) => setTimeout(no, 5000))])
  .catch(() => caches.match(home + LIST).then((r) => r?.json())).then((l) => (l && !Array.isArray(l) ? l : {})).catch(() => ({})));
const put = async (c, key, res) => { const b = await res.arrayBuffer(); await c.put(key, new Response(b, { headers: { 'content-type': res.headers.get('content-type') || '', 'x-sum': await sum(b) } })); };
const saved = async (c, key) => { // the copy on the device, if it is the right one
  const r = await c.match(key), want = (await wanted())[key.slice(home.length)]; if (!r || !want) return { r, ok: !!r }; let is = r.headers.get('x-sum');
  if (!is) { const b = await r.clone().arrayBuffer(); is = await sum(b); if (is === want) await put(c, key, r.clone()).catch(() => {}); } // kept by an older version, without a checksum
  return { r, ok: is === want };
};
async function model(key, e, fresh) {
  const c = await caches.open(NAME), { r, ok } = await saved(c, key); if (ok && !fresh) return r;
  try { const n = await fetch(key, { cache: fresh ? 'reload' : 'no-cache' }); if (!n.ok && r) return r; if (n.ok) e.waitUntil(put(c, key, n.clone()).catch(() => {})); return n; } catch (err) { if (r) return r; throw err; }
}

addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || q.headers.has('range')) return;
  if (FONTS.test(q.url)) { e.respondWith(caches.match(q).then((r) => r || fetch(q).then((n) => { e.waitUntil(keep(q, n.clone()).catch(() => {})); return n; }))); return; }
  if (u.origin !== location.origin || !u.href.startsWith(home)) return; if (q.mode === 'navigate') list = null;
  const key = u.origin + u.pathname; if (MODELS.test(key)) { e.respondWith(model(key, e, q.cache === 'reload')); return; }
  e.respondWith(fetch(key, { cache: 'no-cache' }).then((n) => { if (n.ok) e.waitUntil(keep(key, n.clone()).catch(() => {})); return n; }, async (err) => { const r = await caches.match(key); if (r) return r; throw err; }));
});

// the installed app asks for every model file to be kept; files the game no longer has are let go
let busy = false;
addEventListener('message', (e) => { const l = e.data?.keep; if (!Array.isArray(l) || busy) return; busy = true;
  e.waitUntil((async () => { const c = await caches.open(NAME), full = l.map((f) => new URL(f, home).href).filter((f) => f.startsWith(home)), miss = [], all = new Set(full); for (const f of full) if (!(await saved(c, f)).ok) miss.push(f);
    if (full.length > 50) for (const q of await c.keys()) if (MODELS.test(q.url) && !all.has(q.url)) await c.delete(q);
    let n = 0; const of = miss.length, tell = () => e.source?.postMessage({ cars: n, of }); if (of) tell();
    await Promise.all([0, 1, 2].map(async () => { for (let f; (f = miss.shift());) { try { const r = await fetch(f, { cache: 'no-cache' }); if (r.ok) await put(c, f, r); } catch { } n++; tell(); } })); })().finally(() => (busy = false))); });
