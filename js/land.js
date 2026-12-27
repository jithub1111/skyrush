// The land west of the old city: hills, the streets of The Heights, the highway round it and the canyon road. Only numbers here, no pictures, so the
// physics, the map, the traffic and the drawing all read the same ground. Metres; x runs to the west on the map, z to the north.
// Streets are laid out on a square grid of 100 m ("i" along x, "j" along z) which is then bent, so none of them is quite straight.
export const B = 100, X0 = 1700, REGION = { x0: 1700, x1: 8260, z0: -2560, z1: 5440 }, CELL = 8, CHUNK = 320;
export const RING = { i0: 20, i1: 52, j0: -17, j1: 44, r: 3 }; // the highway: lines of the grid with round corners, r in blocks
export const DIST = { i0: 22, i1: 50, j0: -15, j1: 42 }, LAKE = { i: 38, j: 2.5, a: 3.1, b: 2.1, y: 0 }; // the district, and its lake
const S = Math.sin, C = Math.cos, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// ---------- the bend of the grid ----------
export const bendX = (gz) => 56 * S(gz / 205) + 13 * S(gz / 71 + 1), bendZ = (x) => (46 * S((x - 2250) / 185) + 11 * S(x / 66)) * sm(2250, 2700, x); // outland.js says the same to the graphics chip
export function toWorld(gx, gz) { const x = gx + bendX(gz) * clamp((gx - 1700) / 500, 0, 1); return [x, gz + bendZ(x)]; }
export function toGrid(x, z) { const gz = z - bendZ(x), F = bendX(gz); let gx = x - F; if (gx < 2200) gx = (x + F * 3.4) / (1 + F / 500); if (gx < 1700) gx = x; return [gx, gz]; }

// ---------- which streets there are ----------
const h2 = (a, b, c) => { let n = Math.imul(a + 101, 374761393) ^ Math.imul(b + 211, 668265263) ^ Math.imul(c + 7, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const inLake = (i, j, k = 1) => ((i - LAKE.i) / (LAKE.a * k)) ** 2 + ((j - LAKE.j) / (LAKE.b * k)) ** 2 < 1;
const mainI = (i) => (i - 22) % 5 === 0, mainJ = (j) => ((j % 5) + 5) % 5 === 0;
export const LINKS = [-10, 0, 10, 15], WEST = [-10, 0, 10, 20, 30, 39], EAST = [-10, 0, 10, 15, 20, 30, 40], ENDS = [27, 37, 47];
// ax 0: the street along z on line `line`, from junction k to k + 1; ax 1: along x. 0 none, 1 a side street, 2 an avenue, 3 the highway
export function street(ax, line, k) {
  const R = RING, D = DIST;
  if (ax === 0) {
    if (line === 17) return k >= -15 && k < 15 ? 4 : 0; // where the old city ends
    if ((line === R.i0 || line === R.i1) && k >= R.j0 + R.r && k < R.j1 - R.r) return 3;
    if (ENDS.includes(line) && (k >= D.j1 && k < R.j1 || k < D.j0 && k >= R.j0)) return 2;
    if (line < D.i0 || line > D.i1 || k < D.j0 || k >= D.j1 || inLake(line, k + 0.5, 1.08)) return 0;
    return mainI(line) ? 2 : line === D.i0 || line === D.i1 || h2(line, k, 1) > 0.34 ? 1 : 0;
  }
  if ((line === R.j0 || line === R.j1) && k >= R.i0 + R.r && k < R.i1 - R.r) return 3;
  if (k >= 16 && k < R.i0) return LINKS.includes(line) ? (k === 16 ? 4 : 2) : 0;
  if (k >= R.i0 && k < D.i0) return EAST.includes(line) ? 2 : 0; if (k >= D.i1 && k < R.i1) return WEST.includes(line) ? 2 : 0;
  if (k < D.i0 || k >= D.i1 || line < D.j0 || line > D.j1 || inLake(k + 0.5, line, 1.08)) return 0;
  return mainJ(line) || WEST.includes(line) ? 2 : line === D.j0 || line === D.j1 || h2(k, line, 2) > 0.34 ? 1 : 0;
}
export const HALF = [0, 6, 8, 14, 10]; // half the width of a street of each kind
// signed distance to the middle of the highway, in metres on the grid (negative inside the ring)
export function ring(gx, gz) { const R = RING, cx = (R.i0 + R.i1) * B / 2, cz = (R.j0 + R.j1) * B / 2, hx = (R.i1 - R.i0) * B / 2, hz = (R.j1 - R.j0) * B / 2, r = R.r * B, dx = Math.abs(gx - cx) - hx + r, dz = Math.abs(gz - cz) - hz + r; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r; }
// the nearest street to a point of the grid: { e: metres from its edge (negative: on it), kind, d: metres from its middle }
export function nearStreet(gx, gz) {
  const i = Math.round(gx / B), j = Math.round(gz / B), kz = Math.floor(gz / B), kx = Math.floor(gx / B); let best = { e: 999, kind: 0, d: 999 }; const put = (d, kind) => { const e = d - HALF[kind]; if (kind && e < best.e) best = { e, kind, d }; };
  const a = Math.abs(gx - i * B), b = Math.abs(gz - j * B), va = street(0, i, kz), hb = street(1, j, kx); if (va !== 3) put(a, va); if (hb !== 3) put(b, hb);
  let k = 0; for (const s of [street(0, i, j), street(0, i, j - 1), street(1, j, i), street(1, j, i - 1)]) if (s !== 3) k = Math.max(k, s); if (k) put(Math.hypot(a, b), k); put(Math.abs(ring(gx, gz)), 3); return best;
}
export const isMain = (ax, line, k) => street(ax, line, k) >= 2;

// ---------- noise ----------
const TAB = new Float32Array(65536); for (let i = 0; i < 65536; i++) TAB[i] = h2(i & 255, i >> 8, 77);
function noise(x, z) { const X = Math.floor(x), Z = Math.floor(z); let a = x - X, b = z - Z; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); const x0 = X & 255, x1 = (X + 1) & 255, z0 = (Z & 255) << 8, z1 = ((Z + 1) & 255) << 8; return (TAB[z0 + x0] * (1 - a) + TAB[z0 + x1] * a) * (1 - b) + (TAB[z1 + x0] * (1 - a) + TAB[z1 + x1] * a) * b; }
const ridge = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);

// ---------- the ground before any canyon road is cut into it ----------
const edgeAt = (x, z) => sm(REGION.x1, REGION.x1 - 560, x) * sm(REGION.z0, REGION.z0 + 420, z) * sm(REGION.z1, REGION.z1 - 420, z);
function soft(x, z) { // the gentle slope the district lies on, level again where the region ends
  const up = sm(1700, 2300, x) * 3 + sm(2100, 5400, x) * 44; return edgeAt(x, z) * (up + Math.min(1, up / 10) * (5 * S(x / 210 + 1) * S(z / 260) + 3.5 * S(z / 150 + x / 330))); }
function wild(x, z) { // the mountains
  const [gx, gz] = toGrid(x, z), out = Math.max(0, ring(gx, gz) - 40), west = sm(5180, 5900, x), side = Math.max(sm(4700, 5200, z), sm(-1900, -2400, z)) * sm(2000, 2700, x); let m = Math.max(west, side * 0.55) * sm(0, 260, out); if (m <= 0) return 0;
  m *= edgeAt(x, z); if (m <= 0) return 0;
  const wx = x + 120 * noise(z / 420, x / 420), wz = z + 120 * noise(x / 390 + 9, z / 390); let h = 0, a = 1, f = 1 / 1150, k = 1; for (let o = 0; o < 6; o++) { const r = ridge(wx * f + o * 17.3, wz * f + o * 5.1); h += a * r * k; k = clamp(r * 1.5, 0, 1); a *= 0.5; f *= 2.13; } return m * (10 + 330 * Math.pow(h / 1.6, 1.7)); }
const natural = (x, z) => soft(x, z) + wild(x, z);

// ---------- the canyon roads ----------
const cr = (p, n) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (let k = 0; k < n; k++) { const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([f(0), f(1)]); } } o.push(p.at(-1)); return o; };
const even = (p, step) => { const o = [p[0]]; let left = step; for (let i = 1; i < p.length; i++) { let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let l = Math.hypot(bx - ax, bz - az); while (l >= left) { const t = left / l; ax += (bx - ax) * t; az += (bz - az) * t; o.push([ax, az]); l -= left; left = step; } left -= l; } return o; };
const smooth = (a, w) => { const n = a.length, o = new Float64Array(n), s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + a[i]; for (let i = 0; i < n; i++) { const r = Math.min(w, i, n - 1 - i); o[i] = (s[i + r + 1] - s[i - r]) / (2 * r + 1); } return o; };
const CANYONS = [{ id: 'serpent', name: 'Serpent Ridge', from: [52, 39], to: [52, 10], via: [[5650, 4150], [6350, 4500], [7050, 4150], [7350, 3300], [7000, 2300], [6500, 1650], [5700, 1250]], amp: 330, n: 7.5, s: 0.6, top: 215 }];
const made = {};
export const canyonIds = CANYONS.map((c) => c.id);
// the middle of the road, one point a metre: { x, z, y, h (heading), b (bank), k (curve), r (rail) }
export function canyon(id) {
  if (made[id]) return made[id]; const c = CANYONS.find((q) => q.id === id), a = toWorld(c.from[0] * B, c.from[1] * B), e = toWorld(c.to[0] * B, c.to[1] * B);
  const base = even(cr([a, [a[0] + 160, a[1]], ...c.via, [e[0] + 160, e[1]], e], 60), 4), n = base.length; let P = base.map(([x, z], i) => { const p = base[Math.max(0, i - 2)], q = base[Math.min(n - 1, i + 2)], h = Math.atan2(q[0] - p[0], q[1] - p[1]), t = i / (n - 1), w = sm(0.03, 0.13, t) * sm(0.97, 0.87, t) * c.amp * (S(t * c.n * 6.283 + c.s + 1.1 * S(t * 17 + c.s)) * (0.75 + 0.3 * S(t * 23 + c.s * 3)) + 0.22 * S(t * c.n * 2.6 * 6.283 + c.s * 2)); return [x + C(h) * w, z - S(h) * w]; });
  for (let q = 0; q < 3; q++) { P = even(P, 2); const X = smooth(smooth(P.map((v) => v[0]), 11), 11), Z = smooth(smooth(P.map((v) => v[1]), 11), 11); P = P.map((_, i) => [X[i], Z[i]]); } P = even(P, 1); // no bend tighter than a car can take
  const N = P.length, hd = P.map((_, i) => { const p = P[Math.max(0, i - 3)], q = P[Math.min(N - 1, i + 3)]; return Math.atan2(q[0] - p[0], q[1] - p[1]); }), kv = smooth(hd.map((_, i) => wrap(hd[Math.min(N - 1, i + 4)] - hd[Math.max(0, i - 4)]) / 8), 9);
  // the climb: it follows the mountain, but never steeper than 9 in 100
  let Y = P.map(([x, z], i) => { const t = i / N, u = Math.min(1, Math.min(i, N - i) / 420); return natural(x, z) * (1 - u) + u * (soft(x, z) + c.top * S(Math.PI * t) ** 1.2 * 0.62 + 0.42 * wild(x, z)); }); Y = smooth(smooth(Y, 130), 90); const G = 0.09; for (let i = 1; i < N; i++) Y[i] = Math.min(Y[i], Y[i - 1] + G); for (let i = N - 2; i >= 0; i--) Y[i] = Math.min(Y[i], Y[i + 1] + G); Y = smooth(Y, 45); { const y0 = natural(...P[0]) + 0.05 - Y[0], y1 = natural(...P[N - 1]) + 0.05 - Y[N - 1]; for (let i = 0; i < N; i++) Y[i] += y0 * sm(300, 0, i) + y1 * sm(300, 0, N - 1 - i); }
  const L = P.map(([x, z], i) => ({ x, z, y: Y[i], h: hd[i], k: kv[i], b: clamp(kv[i] * 5, -0.12, 0.12) * Math.min(1, Math.min(i, N - 1 - i) / 60), r: Math.min(i, N - i) > 40 && (h2(Math.floor(i / 70), 5, 9) < 0.52 || Math.abs(kv[i]) > 0.026 && h2(Math.floor(i / 70), 6, 9) < 0.5) }));
  { const V = smooth(smooth(L.map((p, i) => clamp(-p.k * 60, -1, 1) + 0.55 * S(i / 330 + c.s)), 40), 30); L.forEach((p, i) => (p.v = clamp(V[i] * 1.7, -1, 1) * Math.min(1, Math.min(i, N - i) / 500))); } // v: which side falls away, 1 left, -1 right
  const cells = new Map(); L.forEach((p, i) => { if (i % 4) return; const k = Math.floor(p.x / 64) * 4096 + Math.floor(p.z / 64); let q = cells.get(k); if (!q) cells.set(k, (q = [])); q.push(i); });
  return (made[id] = Object.assign(L, { id, name: c.name, from: c.from, to: c.to, cells, W: 12 }));
}
// the nearest point of a canyon road within `reach` metres: { L, i, d }
export function nearCanyon(x, z, reach = 60) { let best = null; if (x < 5000) return best; for (const id of canyonIds) { const L = canyon(id), r = Math.ceil(reach / 64), a = Math.floor(x / 64), b = Math.floor(z / 64); for (let p = a - r; p <= a + r; p++) for (let q = b - r; q <= b + r; q++) for (const i of L.cells.get(p * 4096 + q) || []) { const d = Math.hypot(L[i].x - x, L[i].z - z); if (d < reach && (!best || d < best.d)) best = { L, i, d }; } } return best; }

// ---------- the ground as it is ----------
export function raw(x, z, out) { // out: takes { dirt } for the drawing
  let y = natural(x, z); const [gx, gz] = toGrid(x, z); if (out) out.dirt = 0;
  { const i = gx / B, j = gz / B; if (Math.abs(i - LAKE.i) < 5 && Math.abs(j - LAKE.j) < 4) { const q = Math.sqrt(((i - LAKE.i) / LAKE.a) ** 2 + ((j - LAKE.j) / LAKE.b) ** 2); y += (LAKE.y - y) * sm(1.5, 1.0, q); } }
  if (x < 5120) return y;
  for (const id of canyonIds) { const L = canyon(id), a = Math.floor(x / 64), b = Math.floor(z / 64); let lo = -1e9, hi = 1e9, nd = 1e9, ny = 0, np = null;
    for (let p = a - 3; p <= a + 3; p++) for (let q = b - 3; q <= b + 3; q++) for (const i of L.cells.get(p * 4096 + q) || []) { const c = L[i], d = Math.hypot(c.x - x, c.z - z); if (d > 190) continue; if (d < nd) { nd = d; np = c; ny = c.y - Math.abs(c.b) * Math.min(d, 9); } const e = c.y - 0.4 - Math.abs(c.b) * Math.min(d, 9); lo = Math.max(lo, e - Math.max(0, d - 13) * 1.7); hi = Math.min(hi, e + Math.max(0, d - 18) * 1.5); }
    if (nd < 1e8) { { const w = ((x - np.x) * C(np.h) - (z - np.z) * S(np.h)) / nd * np.v, f = sm(12, 40, nd) * sm(190, 110, nd) * Math.min(1, Math.abs(w) * 1.6); y += (w > 0 ? Math.min(0, np.y - 62 - y) : Math.max(0, np.y + 34 - y)) * f; } // a drop on one side, a rock face on the other
      const k = sm(30, 14, nd); y = lo > hi ? clamp(ny - 0.4, hi, lo) : clamp(y, lo, hi); y += (ny - 0.4 - y) * k; if (out) out.dirt = Math.max(out.dirt, sm(26, 8, nd)); } }
  return y;
}
{ const [x, z] = toWorld(LAKE.i * B, LAKE.j * B); LAKE.y = soft(x, z) - 1.5; }
const NQ = CHUNK / CELL + 1, NP = NQ + 2, chunks = new Map(), tmp = {};
export const chunkKey = (a, b) => (a + 64) * 1024 + b + 64;
// a square of ground: heights on a lattice of 8 m with one row more on every side for the slopes. In slices, so it can be made while driving
export function * makeChunk(a, b) {
  const k = chunkKey(a, b); if (chunks.has(k)) return chunks.get(k); const P = new Float32Array(NP * NP), c = { a, b, h: new Float32Array(NQ * NQ), d: new Float32Array(NQ * NQ), n: new Float32Array(NQ * NQ * 3), near: false }; let done = 0;
  for (let i = 0; i < NP; i++) { for (let j = 0; j < NP; j++) { const x = REGION.x0 + a * CHUNK + (i - 1) * CELL, z = b * CHUNK + (j - 1) * CELL; P[i * NP + j] = x < REGION.x0 ? 0 : raw(x, z, tmp); if (i && j && i <= NQ && j <= NQ) { const o = (i - 1) * NQ + j - 1; c.h[o] = P[i * NP + j]; c.d[o] = tmp.dirt; if (tmp.dirt > 0) c.near = true; } } if (++done % 6 === 0) yield; if (chunks.has(k)) return chunks.get(k); }
  for (let i = 0; i < NQ; i++) for (let j = 0; j < NQ; j++) { const o = (i + 1) * NP + j + 1, dx = (P[o - NP] - P[o + NP]) / (2 * CELL), dz = (P[o - 1] - P[o + 1]) / (2 * CELL), l = 1 / Math.hypot(dx, 1, dz), q = (i * NQ + j) * 3; c.n[q] = dx * l; c.n[q + 1] = l; c.n[q + 2] = dz * l; }
  if (chunks.size > 260) { let n = 60; for (const q of chunks.keys()) { chunks.delete(q); if (--n < 0) break; } } chunks.set(k, c); return c;
}
export const ready = (a, b) => chunks.get(chunkKey(a, b));
export function chunk(a, b) { const c = chunks.get(chunkKey(a, b)); if (c) return c; const g = makeChunk(a, b); let r; do r = g.next(); while (!r.done); return r.value; }
export const inside = (x, z) => x > REGION.x0 && x < REGION.x1 && z > REGION.z0 && z < REGION.z1;
// the surface of a canyon road at a point beside its middle: { y, s: metres to the left of the middle, q: the point of the road }
const ON = { y: 0, s: 0, q: null, L: null, i: 0 };
export function onCanyon(x, z, reach = 8.5) { const b = nearCanyon(x, z, reach + 3); if (!b) return null; const L = b.L, q = L[b.i], fx = S(q.h), fz = C(q.h), al = (x - q.x) * fx + (z - q.z) * fz, s = (x - q.x) * fz - (z - q.z) * fx; if (Math.abs(s) > reach || Math.abs(al) > 8) return null; const i = clamp(b.i + Math.round(al), 0, L.length - 1), p = L[i], w = Math.abs(s); if (i !== b.i) { const gx = S(p.h), gz = C(p.h); ON.s = (x - p.x) * gz - (z - p.z) * gx; } else ON.s = s;
  ON.y = p.y - p.b * clamp(ON.s, -6, 6); if (w > 6) ON.y -= (ON.y - (p.y - 0.5 - Math.abs(p.b) * 8.5)) * (w - 6) / 2.5; ON.q = p; ON.L = L; ON.i = i; return ON; }
// height of the ground, and its slope in `n` if given: exactly the triangles that are drawn
export function height(x, z, n) {
  if (!inside(x, z)) { n?.set(0, 1, 0); return 0; } const u = (x - REGION.x0) / CHUNK, v = z / CHUNK, a = Math.floor(u), b = Math.floor(v), c = chunk(a, b), p = (u - a) * (NQ - 1), q = (v - b) * (NQ - 1), i = Math.min(NQ - 2, p | 0), j = Math.min(NQ - 2, q | 0), s = p - i, t = q - j, o = i * NQ + j, h0 = c.h[o], h1 = c.h[o + NQ], h2 = c.h[o + 1], h3 = c.h[o + NQ + 1]; let dx, dz, y;
  if (s + t < 1) { dx = h1 - h0; dz = h2 - h0; y = h0 + dx * s + dz * t; } else { dx = h3 - h2; dz = h3 - h1; y = h3 - dx * (1 - s) - dz * (1 - t); }
  if (c.near && c.d[o] + c.d[o + 1] + c.d[o + NQ] + c.d[o + NQ + 1] > 0) { const r = onCanyon(x, z); if (r && r.y > y) { if (n) { const p = r.q, g = (r.L[Math.min(r.L.length - 1, r.i + 2)].y - r.L[Math.max(0, r.i - 2)].y) / 4, fx = S(p.h), fz = C(p.h), k = Math.abs(r.s) > 6 ? 0 : p.b; n.set(k * fz - g * fx, 1, -k * fx - g * fz).normalize(); } return r.y; } }
  if (n) { n.set(-dx / CELL, 1, -dz / CELL).normalize(); } return y;
}
export { NQ };
export const water = (x, z) => { if (x < 3300 || x > 4400) return false; const [gx, gz] = toGrid(x, z); return inLake(gx / B, gz / B, 0.97); };

// ---------- the way there, over all streets old and new ----------
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]], old = (ax, line, k) => Math.abs(line) <= 15 && k >= -16 && k < 16;
export const exists = (ax, line, k) => old(ax, line, k) || street(ax, line, k) > 0; const go = (i, j, d) => (d % 2 ? exists(1, j, Math.min(i, i + DIR[d][0])) : exists(0, i, Math.min(j, j + DIR[d][1])));
const key = (i, j, d) => (i + 50) * 4000 + (j + 100) * 4 + d;
const corners = () => { const R = RING, r = R.r; return [[[R.i0, R.j1 - r], 0, [R.i0 + r, R.j1], 1], [[R.i1 - r, R.j1], 1, [R.i1, R.j1 - r], 2], [[R.i1, R.j0 + r], 2, [R.i1 - r, R.j0], 3], [[R.i0 + r, R.j0], 3, [R.i0, R.j0 + r], 0]].flatMap(([a, da, b, db]) => [{ a, da, b, db, len: 471 }, { a: b, da: (db + 2) % 4, b: a, db: (da + 2) % 4, len: 471 }]); };
const LEAPS = [...corners(), ...canyonIds.flatMap((id) => { const c = CANYONS.find((q) => q.id === id); return [{ a: c.from, da: 1, b: c.to, db: 3, len: 9000, id, sg: 1 }, { a: c.to, da: 1, b: c.from, db: 3, len: 9000, id, sg: -1 }]; })];
// the street a point is on: { ax, line, k, u (metres along), d }
export function snap(x, z, h = null) {
  const [gx, gz] = toGrid(x, z); let best = null; for (let r = 0; r < 5 && !best; r++) for (const ax of [0, 1]) { const u = ax ? gx : gz, w = ax ? gz : gx, l0 = Math.round(w / B), k0 = Math.floor(u / B); for (let l = l0 - r; l <= l0 + r; l++) for (let k = k0 - r; k <= k0 + r; k++) { if (!exists(ax, l, k)) continue; const U = clamp(u, k * B + 1, k * B + 99), d = Math.hypot(w - l * B, u - U) + (h == null ? 0 : (Math.abs(ax ? C(h) : S(h)) > 0.72 ? 22 : 0)); if (!best || d < best.d) best = { ax, line: l, k, u: U, d }; } } return best;
}
const segKey = (ax, line, k) => (ax ? 1e6 : 0) + (line + 50) * 1000 + k + 50;
// from { x, z, h }, to { x, z, h or null }: [{ x, y, z, h, d }] every two metres or so. shut: stretches of the old city that a race track lies across. plain: no lane, for laying out races
export function wayTo(from, to, shut = null, { R = 11, plain = false, main = false } = {}) {
  let nc = plain ? null : nearCanyon(from.x, from.z, 30), runs = []; let start; // runs: pieces of the way, on the grid or as they are
  const a = nc ? null : snap(from.x, from.z, from.h); if (!a && !nc) nc = nearCanyon(from.x, from.z, 1500); const b = snap(to.x, to.z, to.h); if (!b || !a && !nc) return null; const D = new Map(), F = new Map(), Q = [];
  const push = (i, j, d, c, f) => { const k = key(i, j, d); if (D.get(k) <= c) return; D.set(k, c); F.set(k, f); let n = Q.length; Q.push(null); while (n > 0) { const p = (n - 1) >> 1; if (Q[p].c <= c) break; Q[n] = Q[p]; n = p; } Q[n] = { i, j, d, c, k }; };
  const pop = () => { const r = Q[0], e = Q.pop(); if (Q.length) { let n = 0; for (;;) { let m = 2 * n + 1; if (m >= Q.length) break; if (m + 1 < Q.length && Q[m + 1].c < Q[m].c) m++; if (Q[m].c >= e.c) break; Q[n] = Q[m]; n = m; } Q[n] = e; } return r; };
  const dirOf = (ax, sg) => (ax ? (sg > 0 ? 1 : 3) : sg > 0 ? 0 : 2), at = (s, u) => (s.ax ? [u, s.line * B] : [s.line * B, u]), bar = (ax, line, k) => (shut?.has(segKey(ax, line, k)) ? 2600 : 0);
  const want = to.h == null ? 0 : Math.sign(b.ax ? S(to.h) : C(to.h)) || 1, head = a ? Math.sign(a.ax ? S(from.h || 0) : C(from.h || 0)) || 1 : 0;
  if (a && a.ax === b.ax && a.line === b.line && a.k === b.k && (b.u - a.u) * head > 0 && (!want || want === head)) { start = [at(a, a.u), at(b, b.u)]; runs.push({ g: start }); }
  else {
    if (nc) { const L = nc.L, f = Math.cos(L[nc.i].h - from.h) >= 0; for (const sg of [1, -1]) { const n = sg > 0 ? L.to : L.from, c = (sg > 0 ? L.length - nc.i : nc.i) + ((sg > 0) === f ? 0 : 400); push(n[0], n[1], 3, c, { road: L, i: nc.i, sg }); } }
    else for (const sg of [head, -head]) { const k = sg > 0 ? a.k + 1 : a.k; push(a.ax ? k : a.line, a.ax ? a.line : k, dirOf(a.ax, sg), Math.abs(k * B - a.u) + (sg === head ? 0 : 160), null); }
    const ends = new Map(); for (const sg of want ? [want] : [1, -1]) { const k = sg > 0 ? b.k : b.k + 1; ends.set(key(b.ax ? k : b.line, b.ax ? b.line : k, dirOf(b.ax, sg)), Math.abs(k * B - b.u)); }
    let best = null; while (Q.length) { const s = pop(); if (s.c > D.get(s.k)) continue; if (best && s.c >= best.c) break;
      for (const t of [0, 1, 3]) { const d = (s.d + t) % 4, turn = t ? 34 : 0, e = ends.get(key(s.i, s.j, d)); if (e != null && (!best || s.c + turn + e < best.c)) best = { c: s.c + turn + e, k: s.k }; if (!go(s.i, s.j, d)) continue; const ax = d % 2, i = s.i + DIR[d][0], j = s.j + DIR[d][1], line = ax ? s.j : s.i, k = ax ? Math.min(s.i, i) : Math.min(s.j, j), kind = street(ax, line, k); push(i, j, d, s.c + B * (kind === 3 ? 0.62 : kind === 1 && main ? 1.3 : 1) + turn + bar(ax, line, k), s.k); }
      for (const l of LEAPS) if (l.a[0] === s.i && l.a[1] === s.j && (l.da - s.d + 4) % 4 !== 2) push(l.b[0], l.b[1], l.db, s.c + l.len, { leap: l, k: s.k }); }
    if (!best) return null; let g = [at(b, b.u)], k = best.k; for (;;) { const f = F.get(k), n = [(Math.floor(k / 4000) - 50) * B, (Math.floor(k % 4000 / 4) - 100) * B]; g.push(n); if (f == null) { g.push(at(a, a.u)); break; } if (typeof f === 'object') { runs.unshift({ g: g.reverse() }); if (f.road) { runs.unshift({ L: f.road, i: f.i, sg: f.sg }); g = null; break; } runs.unshift({ leap: f.leap }); g = [n]; g = [[f.leap.a[0] * B, f.leap.a[1] * B]]; const p = f.k, q = F.get(p); if (q == null) { g.push(at(a, a.u)); break; } if (typeof q === 'object') { k = p; g.pop(); continue; } k = q; continue; } k = f; } if (g?.length) runs.unshift({ g: g.reverse() });
  }
  return lay(runs, R);
}
// the pieces of a way become one line with round corners, bent like the streets and lying on the ground
function lay(runs, R) {
  const out = [], put = (x, z, y) => { const e = out.at(-1); if (e && Math.hypot(x - e.x, z - e.z) < 0.4) return; out.push({ x, z, y: y ?? null, h: 0, d: e ? e.d + Math.hypot(x - e.x, z - e.z) : 0 }); }, world = (gx, gz) => put(...toWorld(gx, gz));
  for (const r of runs) {
    if (r.L || r.leap?.id) { const L = r.L || canyon(r.leap.id), sg = r.sg ?? r.leap.sg; let i = r.i ?? (sg > 0 ? 0 : L.length - 1); for (; i >= 0 && i < L.length; i += sg * 2) put(L[i].x, L[i].z, L[i].y); continue; }
    if (r.leap) { const { a, b, da } = r.leap, c = da % 2 ? [a[0], b[1]] : [b[0], a[1]]; for (let q = 0; q <= 160; q++) { const t = q / 160 * Math.PI / 2, u = C(t), v = S(t); world((c[0] + (a[0] - c[0]) * u + (b[0] - c[0]) * v) * B, (c[1] + (a[1] - c[1]) * u + (b[1] - c[1]) * v) * B); } continue; }
    const P = r.g.filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.5); let used = 0;
    for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), h = Math.atan2(dx, dz), q = P[i + 2]; let t = 0, a = 0, r2 = 0; if (q) { const ex = q[0] - P[i + 1][0], ez = q[1] - P[i + 1][1]; a = wrap(Math.atan2(ex, ez) - h); if (Math.abs(a) > 0.02 && Math.abs(a) < 3) { const tn = Math.tan(Math.abs(a) / 2); r2 = Math.min(R, (l - used) * 0.95 / tn, Math.hypot(ex, ez) * 0.48 / tn); t = r2 * tn; } else a = 0; }
      const u0 = used, u1 = l - t, n = Math.max(1, Math.round((u1 - u0) / 2)); for (let k = 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; world(P[i][0] + dx / l * u, P[i][1] + dz / l * u); }
      if (a) { const s = Math.sign(a), ex = P[i][0] + dx / l * u1, ez = P[i][1] + dz / l * u1, cx = ex + C(h) * r2 * s, cz = ez - S(h) * r2 * s, m = Math.max(3, Math.round(Math.abs(a) * r2 / 1.5)); for (let k = 1; k <= m; k++) { const g = h + a * k / m; world(cx - C(g) * r2 * s, cz + S(g) * r2 * s); } } used = t; }
  }
  const n = out.length; if (n < 2) return null; for (let i = 0; i < n; i++) { const p = out[Math.max(0, i - 1)], q = out[Math.min(n - 1, i + 1)], o = out[i]; o.h = Math.atan2(q.x - p.x, q.z - p.z); if (o.y == null) o.y = height(o.x, o.z) + (o.x > X0 ? 0.03 : 0); } return out;
}
// a course for a race over the streets through the given junctions, one point a metre, with an evened height
export function course(marks, { loop = false, R = 27 } = {}) {
  const runs = [], M = marks.map(([i, j]) => [i * B, j * B]), g = [M[0]]; void runs; for (let n = 1; n < M.length + (loop ? 1 : 0); n++) { const a = M[(n - 1) % M.length], b = M[n % M.length]; if (a[0] !== b[0] && a[1] !== b[1]) throw new Error('course ' + marks[n - 1] + ' > ' + marks[n]); g.push(b); }
  if (loop) { const mid = [(M[0][0] + M[1][0]) / 2, (M[0][1] + M[1][1]) / 2]; g[0] = mid; g.push(mid); } const l = lay([{ g }], R), P = even(l.map((p) => [p.x, p.z]), 1), n = P.length, Y = smooth(P.map(([x, z]) => height(x, z)), 14); if (loop) for (let i = 0; i < 40; i++) { const m = (Y[i] + Y[n - 1 - i]) / 2, w = 1 - i / 40; Y[i] += (m - Y[i]) * w; Y[n - 1 - i] += (m - Y[n - 1 - i]) * w; }
  return P.map(([x, z], i) => { const p = P[Math.max(0, i - 2)], q = P[Math.min(n - 1, i + 2)]; let y = Y[i]; for (const s of [-6, 0, 6]) y = Math.max(y, height(x + C(Math.atan2(q[0] - p[0], q[1] - p[1])) * s, z - S(Math.atan2(q[0] - p[0], q[1] - p[1])) * s)); return { x, z, y: y + 0.07, h: Math.atan2(q[0] - p[0], q[1] - p[1]) }; });
}

// ---------- what stands beside the streets ----------
export const ZONES = [{ id: 'crest', name: 'Crestview', j0: 26, j1: 42 }, { id: 'orchard', name: 'Orchard Park', j0: 10, j1: 26 }, { id: 'lake', name: 'Lakeshore', j0: -4, j1: 10 }, { id: 'hill', name: 'Hillfoot', j0: -15, j1: -4 }];
export const zoneAt = (x, z) => { if (x < 2100 || x > 5300) return null; const [gx, gz] = toGrid(x, z), i = gx / B, j = gz / B; return i < 21.5 || i > 50.5 ? null : ZONES.find((q) => j >= q.j0 && j < q.j1) || null; };
const lotsOf = new Map();
// the buildings and trees of a block: b: { x, z, a (heading of its front), w, l, h, y, k (kind), c (a number for its looks) }, t: { x, z, y, s, v }
export function lots(i, j) {
  const k = (i + 50) * 1000 + j + 100; let L = lotsOf.get(k); if (L) return L; L = { b: [], t: [], i, j }; if (lotsOf.size > 900) lotsOf.clear(); lotsOf.set(k, L); if (i < 17 || i > 53 || j < -19 || j > 46) return L; const D = DIST, inD = i >= D.i0 && i < D.i1 && j >= D.j0 && j < D.j1, z = inD ? ZONES.find((q) => j >= q.j0 && j < q.j1).id : '';
  const tree = (gx, gz, s, v) => { const e = nearStreet(gx, gz).e; if (e < 2.2 || inLake(gx / B, gz / B, 1.04)) return; const [x, zz] = toWorld(gx, gz); if (x > REGION.x0 + 4) L.t.push({ x, z: zz, y: height(x, zz) - 0.1, s, v }); };
  if (inD) {
    const V = [street(0, i, j), street(0, i + 1, j)], H = [street(1, j, i), street(1, j + 1, i)], flats = z === 'hill' ? 0.55 : z === 'orchard' ? 0.2 : 0.06, whole = h2(i, j, 11) < flats, park = h2(i, j, 12) < 0.05;
    if (!park && !inLake(i + 0.5, j + 0.5, 1.3)) for (const u of [0, 1]) for (const v of [0, 1]) { // four lots, each looking at the street it lies on
      const r = h2(i * 2 + u, j * 2 + v, 13), fx = V[u], fz = H[v], ax = fx && (!fz || h2(i * 2 + u, j * 2 + v, 14) < 0.5) ? 1 : fz ? 0 : -1; if (ax < 0 || r > 0.94) continue; const a = ax ? (u ? 1 : -1) * Math.PI / 2 : v ? 0 : Math.PI, big = whole ? 1 : 0; // a: the way the front looks
      const half = HALF[ax ? fx : fz], w = big ? 24 + 6 * h2(i * 2 + u, j, 15) : 15 + 5 * h2(i * 2 + u, j * 2 + v, 15), l = big ? 15 : 10.5 + 3 * h2(i, j * 2 + v, 16), out = 50 - half - (big ? 7 : 9.5) - l / 2, gx = i * B + 50 + (ax ? (u ? 1 : -1) * out : (u ? 1 : -1) * 24), gz = j * B + 50 + (ax ? (v ? 1 : -1) * 24 : (v ? 1 : -1) * out), [x, zz] = toWorld(gx, gz); const [x1, z1] = toWorld(gx + S(a) * 5, gz + C(a) * 5), aw = Math.atan2(x1 - x, z1 - zz); let y = 1e9; for (const p of [-1, 1]) for (const q of [-1, 1]) y = Math.min(y, height(x + p * 8, zz + q * 8)); const top = height(x, zz);
      L.b.push({ x, z: zz, a: aw, w, l, y, up: Math.max(0.2, top - y + 0.25), h: big ? 11 + Math.floor(3 * h2(i, j, 17)) * 3.3 : 6.4, k: big ? 9 : Math.floor(4 * h2(i * 2 + u, j * 2 + v, 18)), c: h2(i * 2 + u, j * 2 + v, 19) }); }
    const free = (x, zz) => L.b.every((q) => Math.hypot(q.x - x, q.z - zz) > Math.hypot(q.w, q.l) / 2 + 1.5), n = park ? 22 : 9; for (let q = 0; q < n; q++) { const gx = (i + h2(i, j, 30 + q)) * B, gz = (j + h2(i, j, 60 + q)) * B, [x, zz] = toWorld(gx, gz); if (free(x, zz)) tree(gx, gz, 0.75 + 0.6 * h2(i, j, 90 + q), Math.floor(3 * h2(i, j, 120 + q))); }
    V.forEach((s, u) => { if (s && s < 3) for (let q = 0; q < 5; q++) tree((i + u) * B + (u ? -1 : 1) * (HALF[s] + 3.6), (j + 0.18 + q * 0.16) * B, 0.7 + 0.2 * h2(i, j, 150 + q + u * 9), Math.floor(3 * h2(i + u, j, 160))); }); H.forEach((s, v) => { if (s && s < 3) for (let q = 0; q < 5; q++) tree((i + 0.18 + q * 0.16) * B, (j + v) * B + (v ? -1 : 1) * (HALF[s] + 3.6), 0.7 + 0.2 * h2(i, j, 180 + q + v * 9), Math.floor(3 * h2(i, j + v, 190))); });
  } else for (let q = 0; q < 12; q++) { const gx = (i + h2(i, j, 30 + q)) * B, gz = (j + h2(i, j, 60 + q)) * B; if (nearStreet(gx, gz).e > 9) tree(gx, gz, 0.9 + 0.7 * h2(i, j, 90 + q), Math.floor(3 * h2(i, j, 120 + q))); }
  return L;
}
export const lotsAt = (x, z) => { const [gx, gz] = toGrid(x, z); return lots(Math.floor(gx / B), Math.floor(gz / B)); };
// pines on the mountains, by squares of 64 m: [x, y, z, size] in a row
const woods = new Map();
export function wood(a, b) { const k = a * 4096 + b; let L = woods.get(k); if (L) return L; L = []; if (woods.size > 1200) woods.clear(); woods.set(k, L); for (let q = 0; q < 9; q++) { const x = (a + h2(a, b, 200 + q)) * 64, z = (b + h2(a, b, 220 + q)) * 64; if (!inside(x, z) || x < 1760) continue; const [gx, gz] = toGrid(x, z), e = ring(gx, gz); if (e < 26 || noise(x / 260, z / 260) + 0.25 * h2(a, b, 260 + q) < 0.46 || nearStreet(gx, gz).e < 12 || nearCanyon(x, z, 17)) continue; const y = height(x, z), sl = Math.hypot(height(x + 5, z) - y, height(x, z + 5) - y) / 5; if (sl > 0.95) continue; L.push(x, y - 0.4, z, 0.75 + 0.75 * h2(a, b, 240 + q)); } return L; }
export const lampsOf = (ax, line, k) => { const s = street(ax, line, k), o = []; if (!s || s === 4) return o; for (const u of s === 1 ? [30, 80] : [15, 40, 65, 90]) { const sd = (Math.round(u / 25) + k) % 2 ? 1 : -1, w = sd * (HALF[s] + 0.9), g = ax ? [k * B + u, line * B + w] : [line * B + w, k * B + u]; if (nearStreet(...g).e < 0.5) continue; const [x, z] = toWorld(...g), [x1, z1] = toWorld(ax ? g[0] : g[0] - sd * 3, ax ? g[1] - sd * 3 : g[1]); o.push({ x, z, y: height(x, z), a: Math.atan2(x1 - x, z1 - z) }); } return o; };
// for the physics: rails of the canyon roads and walls of the buildings
const _n = { x: 0, y: 0, z: 0 };
export function push(P, set, cb) {
  if (P.x > 5000) { const r = onCanyon(P.x, P.z, 7.4); if (r && r.q.r && Math.abs(r.s) > 6.2) { const e = P.y - r.y; if (e > -0.6 && e < 1.2) { const s = Math.sign(r.s); cb(set(-s * C(r.q.h), 0, s * S(r.q.h)), Math.abs(r.s) - 6.2, null); } } if (P.x > 5350) return; }
  void _n; for (const b of lotsAt(P.x, P.z).b) { const dx = P.x - b.x, dz = P.z - b.z; if (Math.abs(dx) + Math.abs(dz) > 34 || P.y > b.y + b.up + b.h) continue; const c = C(b.a), s = S(b.a), u = dx * c - dz * s, v = dx * s + dz * c, eu = b.w / 2 - Math.abs(u), ev = b.l / 2 - Math.abs(v); if (eu < 0 || ev < 0) continue; if (eu < ev) { const g = Math.sign(u); cb(set(c * g, 0, -s * g), eu, null); } else { const g = Math.sign(v); cb(set(s * g, 0, c * g), ev, null); } }
}
