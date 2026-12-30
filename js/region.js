// One piece of land outside the old city: the ground, the streets of its district, the highway round it and the canyon roads. Only numbers here, no
// pictures, so the physics, the map, the traffic and the drawing all read the same ground. Every region is written as if it lay west of the city:
// x runs outwards from the edge of the city, z along it. land.js turns the regions to where they belong and joins them. Metres.
// The height of the mountains comes from relief.js.
// Streets are laid out on a square grid of 100 m ("i" along x, "j" along z) which is then bent, and twisted round the whirls of cfg.swirl, so the roads wind.
import { relief, STEP as RS } from './relief.js';
import { STOPS, BOXES } from './fuelstops.js';
export const B = 100, X0 = 1700, CELL = 4, CHUNK = 320, NQ = CHUNK / CELL + 1, HALF = [0, 6, 8, 14, 10], LIFT = 0.14; // HALF: half the width of a street of each kind
export const S = Math.sin, C = Math.cos, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
export const h2 = (a, b, c) => { let n = Math.imul(a + 101, 374761393) ^ Math.imul(b + 211, 668265263) ^ Math.imul(c + 7, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// ---------- noise ----------
const TAB = new Float32Array(65536); for (let i = 0; i < 65536; i++) TAB[i] = h2(i & 255, i >> 8, 77);
export function noise(x, z) { const X = Math.floor(x), Z = Math.floor(z); let a = x - X, b = z - Z; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); const x0 = X & 255, x1 = (X + 1) & 255, z0 = (Z & 255) << 8, z1 = ((Z + 1) & 255) << 8; return (TAB[z0 + x0] * (1 - a) + TAB[z0 + x1] * a) * (1 - b) + (TAB[z1 + x0] * (1 - a) + TAB[z1 + x1] * a) * b; }
const ridge = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);
const cr = (p, n) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c; for (let k = 0; k < n; k++) { const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([f(0), f(1)]); } } o.push(p.at(-1)); return o; };
export const even = (p, step) => { const o = [p[0]]; let left = step; for (let i = 1; i < p.length; i++) { let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let l = Math.hypot(bx - ax, bz - az); while (l >= left) { const t = left / l; ax += (bx - ax) * t; az += (bz - az) * t; o.push([ax, az]); l -= left; left = step; } left -= l; } return o; };
export const smooth = (a, w) => { const n = a.length, o = new Float64Array(n), s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + a[i]; for (let i = 0; i < n; i++) { const r = Math.min(w, i, n - 1 - i); o[i] = (s[i + r + 1] - s[i - r]) / (2 * r + 1); } return o; };

// ---------- whirls: discs of the grid turned round their middle, most in the centre and not at all at the rim, so straight lines become long winding roads. In two
// layers, one after the other; within a layer the discs do not touch. Each entry: [i, j, radius in blocks, angle, layer]. Turning keeps the distance from the middle, so the way back is exact.
const turnBy = (r2, a) => { const f = 1 - r2; return a * f * f; };
export function whirls(list = []) {
  const D = [0, 1].map((l) => list.filter((d) => d[4] === l).map(([i, j, r, a]) => ({ x: i * B, z: j * B, r: r * B, a }))); for (const l of D) l.forEach((p, i) => { for (const q of l.slice(0, i)) p.r = Math.min(p.r, Math.hypot(p.x - q.x, p.z - q.z) - q.r); }); // a later one shrinks to the room there is
  for (const l of D) for (let i = l.length - 1; i >= 0; i--) if (l[i].r < 200) l.splice(i, 1);
  const go = (l, x, z, s) => { for (const d of l) { const u = x - d.x, v = z - d.z, q = (u * u + v * v) / (d.r * d.r); if (q >= 1) continue; const t = turnBy(q, d.a) * s, c = C(t), n = S(t); return [d.x + c * u - n * v, d.z + n * u + c * v]; } return [x, z]; };
  const G = [1, 0, 0, 1], slope = (l, x, z) => { for (const d of l) { const u = x - d.x, v = z - d.z, q = (u * u + v * v) / (d.r * d.r); if (q >= 1) continue; const t = -turnBy(q, d.a), k = 4 * d.a * (1 - q) / (d.r * d.r), c = C(t), n = S(t), a = c * u - n * v, b = n * u + c * v; return [c - k * b * u, -n - k * b * v, n + k * a * u, c + k * a * v]; } return G; }; // how the grid changes from place to place
  return { list: D, out: (x, z) => go(D[1], ...go(D[0], x, z, 1), 1), back: (x, z) => go(D[0], ...go(D[1], x, z, -1), -1),
    scale(gx, gz) { if (!list.length) return [1, 1]; const m = go(D[0], gx, gz, 1), p = go(D[1], ...m, 1), b = slope(D[1], ...p), a = slope(D[0], ...m); return [Math.hypot(a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3]), Math.hypot(a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3])]; } }; // metres of the grid across the lines of x and of z for a metre of the land
}

// cfg: id, REGION, RING (the highway: lines of the grid with round corners, r in blocks), DIST (the district), LAKE, LINKS, WEST, EAST, ENDS (lines with avenues
// from the city, to the canyons, into the district and to the ends), CANYONS, bend: { toWorld, toGrid, glsl }, soft, mountains, zone, street, plots
export function makeRegion(cfg) {
const { REGION, RING, DIST, LINKS, WEST, EAST, ENDS, CANYONS } = cfg, LAKE = cfg.LAKE || { i: -999, j: -999, a: 1, b: 1, y: 0 }, W = whirls(cfg.swirl), scale = W.scale, toWorld = (gx, gz) => cfg.bend.toWorld(...W.out(gx, gz)), toGrid = (x, z) => W.back(...cfg.bend.toGrid(x, z));
const inLake = (i, j, k = 1) => ((i - LAKE.i) / (LAKE.a * k)) ** 2 + ((j - LAKE.j) / (LAKE.b * k)) ** 2 < 1;
const mainI = (i) => (i - DIST.i0) % 5 === 0, mainJ = (j) => ((j % 5) + 5) % 5 === 0;
// ax 0: the street along z on line `line`, from junction k to k + 1; ax 1: along x. 0 none, 1 a side street, 2 an avenue, 3 the highway
function plain(ax, line, k) {
  const R = RING, D = DIST;
  const own = cfg.street?.(ax, line, k); if (own != null) return own;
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
// Where the roads wind (cfg.wind) the grid is thinned out: side streets run all the way between two avenues or not at all, some avenues are missing, and nothing
// ends blind. cfg.keep: what the races need, [ax, line, from, to]
const I0 = 16, J0 = RING.j0 - 4, NI = RING.i1 - I0 + 4, NJ = RING.j1 - J0 + 4, net = new Uint8Array(NI * NJ * 2), slot = (ax, line, k) => { const i = (ax ? k : line) - I0, j = (ax ? line : k) - J0; return i < 0 || j < 0 || i >= NI || j >= NJ ? -1 : (i * NJ + j) * 2 + ax; };
{
  const D = DIST, held = new Set(), each = (f) => { for (let i = I0; i < I0 + NI; i++) for (let j = J0; j < J0 + NJ; j++) { f(0, i, j, i, j); f(1, j, i, i, j); } }; for (const [ax, l, a, b] of cfg.keep || []) for (let k = a; k < b; k++) held.add(slot(ax, l, k));
  each((ax, l, k, i, j) => { const o = slot(ax, l, k); let s = plain(ax, l, k); if (s && s < 3 && cfg.wind && !held.has(o) && i >= D.i0 && i <= D.i1 && j >= D.j0 && j <= D.j1 && (ax ? k < D.i1 : k < D.j1) && cfg.wind(i, j)) { const run = Math.floor((ax ? k - D.i0 : k) / 5), main = ax ? mainJ(l) || WEST.includes(l) : mainI(l); s = main ? (h2(l, run, 41 + ax) > 0.27 ? 2 : 0) : !inLake(i + (ax ? 0.5 : 0), j + (ax ? 0 : 0.5), 1.08) && h2(l, run, 43 + ax) > 0.5 ? 1 : 0; } net[o] = s; });
  const at = (ax, l, k) => { const o = slot(ax, l, k); return o < 0 ? 0 : net[o]; }, deg = (i, j) => (at(0, i, j) > 0) + (at(0, i, j - 1) > 0) + (at(1, j, i) > 0) + (at(1, j, i - 1) > 0), ends = (ax, l, k) => (ax ? deg(k, l) : deg(l, k)) < 2;
  if (cfg.wind) each((ax, l, k) => { if (!held.has(slot(ax, l, k))) return; for (const d of [1, -1]) for (let q = k, n = d > 0 ? k + 1 : k; ends(ax, l, n); n += d) { q += d; const o = slot(ax, l, q); if (o < 0 || net[o] || !plain(ax, l, d > 0 ? n - 1 : n) || n < (ax ? D.i0 : D.j0) || n > (ax ? D.i1 : D.j1)) break; net[o] = 2; held.add(o); } }); // a race that starts in the middle of nowhere: its street goes on to the next one
  if (cfg.wind) for (let n = 1; n;) { n = 0; each((ax, l, k, i, j) => { const o = slot(ax, l, k), s = net[o]; if (!s || s > 2 || held.has(o) || i < RING.i0 || i > RING.i1 || j < RING.j0 || j > RING.j1) return; if (deg(i, j) < 2 || deg(ax ? i + 1 : i, ax ? j : j + 1) < 2) { net[o] = 0; n++; } }); }
}
function street(ax, line, k) { const o = slot(ax, line, k); return o < 0 ? 0 : net[o]; }
// signed distance to the middle of the highway, in metres on the grid (negative inside the ring)
function ring(gx, gz) { const R = RING, cx = (R.i0 + R.i1) * B / 2, cz = (R.j0 + R.j1) * B / 2, hx = (R.i1 - R.i0) * B / 2, hz = (R.j1 - R.j0) * B / 2, r = R.r * B, dx = Math.abs(gx - cx) - hx + r, dz = Math.abs(gz - cz) - hz + r; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r; }
// the nearest street to a point of the grid: { e: metres from its edge (negative: on it), kind, d: metres from its middle }
function nearStreet(gx, gz) {
  const i = Math.round(gx / B), j = Math.round(gz / B), kz = Math.floor(gz / B), kx = Math.floor(gx / B); let best = { e: 999, kind: 0, d: 999 }; const put = (d, kind) => { const e = d - HALF[kind]; if (kind && e < best.e) best = { e, kind, d }; };
  const [kx1, kz1] = scale(gx, gz), a = Math.abs(gx - i * B) / kx1, b = Math.abs(gz - j * B) / kz1, va = street(0, i, kz), hb = street(1, j, kx); if (va !== 3) put(a, va); if (hb !== 3) put(b, hb);
  let k = 0; for (const s of [street(0, i, j), street(0, i, j - 1), street(1, j, i), street(1, j, i - 1)]) if (s !== 3) k = Math.max(k, s); if (k) put(Math.hypot(a, b), k); { const R = RING, dx = Math.abs(gx - (R.i0 + R.i1) * B / 2) - (R.i1 - R.i0) * B / 2, dz = Math.abs(gz - (R.j0 + R.j1) * B / 2) - (R.j1 - R.j0) * B / 2; put(Math.abs(ring(gx, gz)) / (dx > dz ? kx1 : kz1), 3); } return best;
}
const isMain = (ax, line, k) => street(ax, line, k) >= 2;

// ---------- the ground before any canyon road is cut into it ----------
const edgeAt = (x, z) => sm(REGION.x1, REGION.x1 - 560, x) * sm(REGION.z0, REGION.z0 + 420, z) * sm(REGION.z1, REGION.z1 - 420, z);
const soft = (x, z) => edgeAt(x, z) * cfg.soft(x, z); // the gentle ground the district lies on, level again where the region ends
function wild(x, z) { // the mountains
  const [gx, gz] = toGrid(x, z), out = Math.max(0, ring(gx, gz) - 40), mask = cfg.mountains(x, z); let m = mask * sm(0, 260, out); if (m <= 0) return 0;
  m *= edgeAt(x, z); if (m <= 0) return 0;
  const wx = x + 120 * noise(z / 420, x / 420), wz = z + 120 * noise(x / 390 + 9, z / 390); let h = 0, a = 1, f = 1 / 1150, k = 1; for (let o = 0; o < 6; o++) { const r = ridge(wx * f + o * 17.3, wz * f + o * 5.1); h += a * r * k; k = clamp(r * 1.5, 0, 1); a *= 0.5; f *= 2.13; } return m * (10 + 330 * Math.pow(h / 1.6, 1.7)); }
const RL = relief(cfg.id), HR = RL.h, cub = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
function worn(x, z) { // the same mountains after wind and water
  const u = (x - RL.x0) / RS, v = (z - RL.z0) / RS, i = Math.floor(u), j = Math.floor(v); if (i < 1 || j < 1 || i > RL.nx - 3 || j > RL.nz - 3) return 0; const a = u - i, b = v - j, n = RL.nz, o = (i - 1) * n + j - 1, r = (k) => cub(HR[k], HR[k + 1], HR[k + 2], HR[k + 3], b); return Math.max(0, cub(r(o), r(o + n), r(o + 2 * n), r(o + 3 * n), a)) / 2; }
const desert = cfg.desert || (() => 0); // 0 mountains, 1 desert
const old = (x, z) => soft(x, z) + wild(x, z); // the four first canyon roads were laid out on this ground, and stay where they are
function natural(x, z) { let y = soft(x, z); const k = sm(cfg.high + 400, cfg.high - 100, x); if (k > 0) y += k * wild(x, z); if (x > RL.x0) { const h = worn(x, z); if (h > 0) { const [gx, gz] = toGrid(x, z); y += h * sm(20, 260, ring(gx, gz)); } } return y; }

const made = {}, at1 = (l, t) => { let i = 1; while (i < l.length - 1 && t > l[i][0]) i++; const [a, p] = l[i - 1], [b, q] = l[i]; return p + (q - p) * sm(a, b, t); };
const canyonIds = CANYONS.map((c) => c.id);
// the middle of the road, one point a metre: { x, z, y, h (heading), b (bank), k (curve), r (rail) }
function canyon(id) {
  if (made[id]) return made[id]; const c = CANYONS.find((q) => q.id === id), natural = c.run ? soft : old, a = toWorld(c.from[0] * B, c.from[1] * B), e = toWorld(c.to[0] * B, c.to[1] * B);
  const base = even(cr([a, [a[0] + 160, a[1]], ...c.via, [e[0] + 160, e[1]], e], 60), 4), n = base.length; let P = base.map(([x, z], i) => { const p = base[Math.max(0, i - 2)], q = base[Math.min(n - 1, i + 2)], h = Math.atan2(q[0] - p[0], q[1] - p[1]), t = i / (n - 1), w = sm(0.03, 0.13, t) * sm(0.97, 0.87, t) * c.amp * (S(t * c.n * 6.283 + c.s + 1.1 * S(t * 17 + c.s)) * (0.75 + 0.3 * S(t * 23 + c.s * 3)) + 0.22 * S(t * c.n * 2.6 * 6.283 + c.s * 2)); return [x + C(h) * w, z - S(h) * w]; });
  for (let q = 0; q < (c.run ? 2 : 3); q++) { P = even(P, 2); const X = smooth(smooth(P.map((v) => v[0]), 11), 11), Z = smooth(smooth(P.map((v) => v[1]), 11), 11); P = P.map((_, i) => [X[i], Z[i]]); } P = even(P, 1); // no bend tighter than a car can take
  const N = P.length, hd = P.map((_, i) => { const p = P[Math.max(0, i - 3)], q = P[Math.min(N - 1, i + 3)]; return Math.atan2(q[0] - p[0], q[1] - p[1]); }), kv = smooth(hd.map((_, i) => wrap(hd[Math.min(N - 1, i + 4)] - hd[Math.max(0, i - 4)]) / 8), 9);
  // the climb: it follows the mountain, but never steeper than 9 in 100. A run has its own, cfg.climb: [part of the way, metres up], and may be steeper
  let Y = P.map(([x, z], i) => { const t = i / N, u = Math.min(1, Math.min(i, N - i) / 420); if (c.run) return soft(x, z) + at1(c.climb, t); return natural(x, z) * (1 - u) + u * (soft(x, z) + c.top * S(Math.PI * t) ** 1.2 * 0.62 + 0.42 * wild(x, z)); }); Y = smooth(smooth(Y, 130), 90); const G = c.run ? 0.115 : 0.09; for (let i = 1; i < N; i++) Y[i] = Math.min(Y[i], Y[i - 1] + G); for (let i = N - 2; i >= 0; i--) Y[i] = Math.min(Y[i], Y[i + 1] + G); Y = smooth(Y, 45); { const y0 = natural(...P[0]) - 0.05 - Y[0], y1 = natural(...P[N - 1]) - 0.05 - Y[N - 1]; for (let i = 0; i < N; i++) Y[i] += y0 * sm(300, 0, i) + y1 * sm(300, 0, N - 1 - i); }
  const rise = (i) => -0.05 + 0.13 * sm(11, 16, i) + 0.32 * sm(16, 60, i); // how far the road lies above the ground: just under the ring road where they meet, so there is no ledge to bump over
  const L = P.map(([x, z], i) => ({ x, z, y: Y[i], g: rise(Math.min(i, N - 1 - i)), h: hd[i], k: kv[i], b: clamp(kv[i] * 5, c.run ? -0.1 : -0.12, c.run ? 0.1 : 0.12) * Math.min(1, Math.min(i, N - 1 - i) / 60), r: Math.min(i, N - i) > 40 && (h2(Math.floor(i / 70), 5, 9) < 0.52 || Math.abs(kv[i]) > 0.026 && h2(Math.floor(i / 70), 6, 9) < 0.5) }));
  { const V = smooth(smooth(L.map((p, i) => clamp(-p.k * 60, -1, 1) + 0.55 * S(i / 330 + c.s)), 40), 30); L.forEach((p, i) => (p.v = clamp(V[i] * 1.7, -1, 1) * Math.min(1, Math.min(i, N - i) / (c.run ? 160 : 500)))); if (c.run) L.forEach((p, i) => { p.r = Math.min(i, N - i) > 40 && (Math.abs(p.k) > 0.012 || h2(Math.floor(i / 90), 5, 9 + c.s) < 0.72); p.o = Math.min(i, N - i) > 90 && Math.abs(p.v) > 0.42 ? Math.sign(p.v) : 0; }); } // o: a run has its rail on this side only, with a wall of stones under the rock on the other // v: which side falls away, 1 left, -1 right
  const cells = new Map(); L.forEach((p, i) => { if (i % 4) return; const k = Math.floor(p.x / 64) * 4096 + Math.floor(p.z / 64); let q = cells.get(k); if (!q) cells.set(k, (q = [])); q.push(i); });
  return (made[id] = Object.assign(L, { id, run: !!c.run, name: c.name, from: c.from, to: c.to, cells, W: 12 }));
}
// the nearest point of a canyon road within `reach` metres: { L, i, d }
function nearCanyon(x, z, reach = 60) { let best = null; if (x < RING.i1 * B - 200) return best; for (const id of canyonIds) { const L = canyon(id), r = Math.ceil(reach / 64), a = Math.floor(x / 64), b = Math.floor(z / 64); for (let p = a - r; p <= a + r; p++) for (let q = b - r; q <= b + r; q++) for (const i of L.cells.get(p * 4096 + q) || []) { const d = Math.hypot(L[i].x - x, L[i].z - z); if (d < reach && (!best || d < best.d)) best = { L, i, d }; } } return best; }

// the points of all canyon roads that may lie within 190 m, by squares of 64 m
const about = new Map();
function around(x, z) { const a = Math.floor(x / 64), b = Math.floor(z / 64), k = a * 4096 + b; let r = about.get(k); if (r !== undefined) return r; r = null; for (const id of canyonIds) { const L = canyon(id), l = []; for (let p = a - 3; p <= a + 3; p++) for (let q = b - 3; q <= b + 3; q++) for (const i of L.cells.get(p * 4096 + q) || []) { const c = L[i], dx = Math.max(0, a * 64 - c.x, c.x - a * 64 - 64), dz = Math.max(0, b * 64 - c.z, c.z - b * 64 - 64); if (dx * dx + dz * dz < 36100) l.push(c); } if (l.length) (r ||= []).push({ run: L.run, l }); } about.set(k, r); return r; }
// beds of rock: steep ground stands in ledges, one bed over the other. They lie slanting in the mountains and level in the desert; the drawing knows the same tilt (rock.js)
const tilt = (x, z) => 0.16 * x + 0.09 * z;
function crag(x, z, y, sl, nd) {
  const w = sm(0.5, 1.05, sl) * sm(13, 21, nd); if (w <= 0) return 0; const d = desert(x, z), T = 6.5 + 7.5 * d, v = (y + tilt(x, z) * (1 - d) + 3.5 * noise(x / 60, z / 60)) / T, f = v - Math.floor(v), e = (sm(0.42, 0.95, f) - f) * T * (0.62 + 0.2 * d), r = Math.abs(2 * noise(x / 19 + 3, z / 19) - 1), q = Math.abs(2 * noise(x / 8.3, z / 8.3 + 11) - 1);
  return w * (e + (3.4 - 1.4 * d) * (0.45 - r) + 1.5 * (0.45 - q)); }

// gas stations: the ground under them is a level plane that runs out into the hills around it
const stops = STOPS[['heights', 'north', 'south'].indexOf(cfg.id)], pads = new Map(); for (const s of stops) for (let p = Math.floor((s[0] - 46) / 64); p <= Math.floor((s[0] + 46) / 64); p++) for (let q = Math.floor((s[1] - 46) / 64); q <= Math.floor((s[1] + 46) / 64); q++) { const k = p * 4096 + q; let l = pads.get(k); if (!l) pads.set(k, l = []); l.push(s); }
function pad(x, z, y) { const l = pads.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64)); if (l) for (const s of l) { const a = x - s[0], b = z - s[1], k = sm(46, 31, Math.hypot(a, b)); if (k > 0) y += (s[3] + s[4] * a + s[5] * b - y) * k; } return y; }
const paved = (x, z) => { const l = pads.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64)); return !!l && l.some((s) => { const a = x - s[0], b = z - s[1], c = C(s[2]), n = S(s[2]), u = Math.abs(a * c - b * n), v = a * n + b * c; return u < 16.2 && Math.abs(v) < 16.2 || u < 8.2 && v > 0 && v < 21; }); };
// ---------- the ground as it is ----------
function raw(x, z, out) { // out: takes { dirt } for the drawing
  let y = pad(x, z, natural(x, z)); const [gx, gz] = toGrid(x, z); if (out) { out.dirt = out.soft = 0; out.nd = 999; }
  { const i = gx / B, j = gz / B; if (Math.abs(i - LAKE.i) < 5 && Math.abs(j - LAKE.j) < 4) { const q = Math.sqrt(((i - LAKE.i) / LAKE.a) ** 2 + ((j - LAKE.j) / LAKE.b) ** 2); y += (LAKE.y - y) * sm(1.5, 1.0, q); } }
  if (x < RING.i1 * B - 80) return y;
  const near = around(x, z); if (!near) return y; const town = x < RING.i1 * B + 420 ? sm(150, 14, nearStreet(gx, gz).e) : 0; // a run leaves the streets it starts from as they are
  const ds = desert(x, z), wob = noise(x / 34 + 7, z / 34), wob2 = noise(x / 13, z / 13 + 3); // the rock beside a road is broken, not cut with a ruler
  for (const { run, l } of near) { const y0 = y; let lo = -1e9, hi = 1e9, nd = 1e9, ny = 0, np = null; const s0 = run ? 11.5 : 13, h0 = (run ? 12 : 16) + 9 * wob * wob, up = (run ? 2.3 : 1.5) + 1.5 * (wob2 - 0.4), dn = run ? 2.2 : 1.7;
    for (const c of l) { const dx = c.x - x, dz = c.z - z, q = dx * dx + dz * dz; if (q > 36100) continue; const d = Math.sqrt(q); if (d < nd) { nd = d; np = c; ny = c.y - Math.abs(c.b) * Math.min(d, 9); } const e = c.y - c.g - Math.abs(c.b) * Math.min(d, 9); lo = Math.max(lo, e - Math.max(0, d - s0) * dn); hi = Math.min(hi, e + Math.max(0, d - h0) * up); }
    if (nd < 1e8) { { const w = ((x - np.x) * C(np.h) - (z - np.z) * S(np.h)) / Math.max(nd, 0.01) * np.v, f = sm(12, run ? 30 : 40, nd) * sm(190, 110, nd) * Math.min(1, Math.abs(w) * 1.6); y += (w > 0 ? Math.min(0, np.y - (run ? 85 : 62) - y) : Math.max(0, np.y + (run ? 30 + 34 * wob : 34) - y)) * f; } // a drop on one side, a rock face on the other
      const k = sm(run ? 13 : 24, run ? 10.5 : 13, nd); y = lo > hi ? clamp(ny - np.g, hi, lo) : clamp(y, lo, hi); y += (ny - np.g - y) * k; if (run && town) y += (y0 - y) * town * sm(9, 13, nd); if (out) { out.dirt = Math.max(out.dirt, sm(26, 8, nd)); out.soft = Math.max(out.soft, sm(run ? 15 : 20, 36, nd) * sm(60, 120, x - RING.i1 * B)); out.nd = Math.min(out.nd, nd); } } }
  void ds;
  return y;
}
{ const [x, z] = toWorld(LAKE.i * B, LAKE.j * B); LAKE.y = soft(x, z) - 1.5; }
const NP = NQ + 2, NR = NQ + 6, chunks = new Map(), tmp = {};
const chunkKey = (a, b) => (a + 64) * 1024 + b + 64;
// a square of ground: heights on a lattice of 8 m with one row more on every side for the slopes. In slices, so it can be made while driving
function * makeChunk(a, b) {
  const k = chunkKey(a, b); if (chunks.has(k)) return chunks.get(k); const P = new Float32Array(NP * NP), c = { a, b, h: new Float32Array(NQ * NQ), d: new Float32Array(NQ * NQ), n: new Float32Array(NQ * NQ * 3), near: false }; let done = 0;
  let R = new Float32Array(NR * NR), any = false; const W = new Float32Array(NR * NR), D = new Float32Array(NR * NR), high = REGION.x0 + (a + 1) * CHUNK > cfg.high;
  for (let i = 0; i < NR; i++) { for (let j = 0; j < NR; j++) { const x = REGION.x0 + a * CHUNK + (i - 3) * CELL, z = REGION.z0 + b * CHUNK + (j - 3) * CELL, q = i * NR + j; tmp.dirt = tmp.soft = 0; tmp.nd = 999; R[q] = x < REGION.x0 ? 0 : raw(x, z, tmp); D[q] = tmp.nd; if ((W[q] = tmp.soft) > 0) any = true; if (i > 2 && j > 2 && i < NQ + 3 && j < NQ + 3) { c.d[(i - 3) * NQ + j - 3] = tmp.dirt; if (tmp.dirt > 0) c.near = true; } } if (++done % 2 === 0) yield; if (chunks.has(k)) return chunks.get(k); }
  if (any) for (let n = 1; n < 3; n++) { const T = R.slice(); for (let i = n; i < NR - n; i++) for (let j = n; j < NR - n; j++) { const o = i * NR + j; if (W[o] > 0) T[o] += ((R[o] * 4 + (R[o - 1] + R[o + 1] + R[o - NR] + R[o + NR]) * 2 + R[o - NR - 1] + R[o - NR + 1] + R[o + NR - 1] + R[o + NR + 1]) / 16 - R[o]) * W[o]; } R = T; } // thin ridges between two bends would show as teeth
  yield; for (let i = 0; i < NP; i++) for (let j = 0; j < NP; j++) { const o = (i + 2) * NR + j + 2; let y = R[o]; if (high) { const sl = Math.hypot(R[o + NR] - R[o - NR], R[o + 1] - R[o - 1]) / (2 * CELL); if (sl > 0.5) { const x = REGION.x0 + a * CHUNK + (i - 1) * CELL, z = REGION.z0 + b * CHUNK + (j - 1) * CELL; y += crag(x, z, y, sl, D[o]) * sm(cfg.high, cfg.high + 200, x); } } P[i * NP + j] = y; if (i && j && i <= NQ && j <= NQ) c.h[(i - 1) * NQ + j - 1] = P[i * NP + j]; }
  for (let i = 0; i < NQ; i++) for (let j = 0; j < NQ; j++) { const o = (i + 1) * NP + j + 1, dx = (P[o - NP] - P[o + NP]) / (2 * CELL), dz = (P[o - 1] - P[o + 1]) / (2 * CELL), l = 1 / Math.hypot(dx, 1, dz), q = (i * NQ + j) * 3; c.n[q] = dx * l; c.n[q + 1] = l; c.n[q + 2] = dz * l; }
  if (chunks.size > 260) { let n = 60; for (const q of chunks.keys()) { chunks.delete(q); if (--n < 0) break; } } chunks.set(k, c); return c;
}
const ready = (a, b) => chunks.get(chunkKey(a, b));
function chunk(a, b) { const c = chunks.get(chunkKey(a, b)); if (c) return c; const g = makeChunk(a, b); let r; do r = g.next(); while (!r.done); return r.value; }
const inside = (x, z) => x > REGION.x0 && x < REGION.x1 && z > REGION.z0 && z < REGION.z1;
// the surface of a canyon road at a point beside its middle: { y, s: metres to the left of the middle, q: the point of the road }
const ON = { y: 0, s: 0, q: null, L: null, i: 0 };
function onCanyon(x, z, reach = 8.5) { const b = nearCanyon(x, z, reach + 3); if (!b) return null; const L = b.L, q = L[b.i], fx = S(q.h), fz = C(q.h), al = (x - q.x) * fx + (z - q.z) * fz, s = (x - q.x) * fz - (z - q.z) * fx; if (Math.abs(s) > reach || Math.abs(al) > 8) return null; const i = clamp(b.i + Math.round(al), 0, L.length - 1), p = L[i], w = Math.abs(s); if (i !== b.i) { const gx = S(p.h), gz = C(p.h); ON.s = (x - p.x) * gz - (z - p.z) * gx; } else ON.s = s;
  ON.y = p.y - p.b * clamp(ON.s, -6, 6); if (w > 6) ON.y -= (ON.y - (p.y - 0.5 - Math.abs(p.b) * 8.5)) * (w - 6) / 2.5; ON.q = p; ON.L = L; ON.i = i; return ON; }
// height of the ground, and its slope in `n` if given: exactly the triangles that are drawn
function height(x, z, n) {
  if (!inside(x, z)) { n?.set(0, 1, 0); return 0; } const u = (x - REGION.x0) / CHUNK, v = (z - REGION.z0) / CHUNK, a = Math.floor(u), b = Math.floor(v), c = chunk(a, b), p = (u - a) * (NQ - 1), q = (v - b) * (NQ - 1), i = Math.min(NQ - 2, p | 0), j = Math.min(NQ - 2, q | 0), s = p - i, t = q - j, o = i * NQ + j, h0 = c.h[o], h1 = c.h[o + NQ], h2 = c.h[o + 1], h3 = c.h[o + NQ + 1]; let dx, dz, y;
  if (s + t < 1) { dx = h1 - h0; dz = h2 - h0; y = h0 + dx * s + dz * t; } else { dx = h3 - h2; dz = h3 - h1; y = h3 - dx * (1 - s) - dz * (1 - t); }
  if (c.near && c.d[o] + c.d[o + 1] + c.d[o + NQ] + c.d[o + NQ + 1] > 0) { const r = onCanyon(x, z); if (r && r.y > y) { if (n) { const p = r.q, g = (r.L[Math.min(r.L.length - 1, r.i + 2)].y - r.L[Math.max(0, r.i - 2)].y) / 4, fx = S(p.h), fz = C(p.h), k = Math.abs(r.s) > 6 ? 0 : p.b; n.set(k * fz - g * fx, 1, -k * fx - g * fz).normalize(); } return r.y; } }
  if (n) { n.set(-dx / CELL, 1, -dz / CELL).normalize(); } return y;
}
const water = (x, z) => { if (Math.abs(x - LAKE.i * B) > 600) return false; const [gx, gz] = toGrid(x, z); return inLake(gx / B, gz / B, 0.97); };

// ---------- the raised pavements. How much higher than the ground a spot is: LIFT on the 2.5 m beside a street, less where a drive, a gas station or a crossing opens ----------
const villas = (gx, gz) => cfg.id === 'heights' || cfg.villas && gx > 3300 && gz > -100, ramp = (d, w) => clamp((w + 0.8 - d) / 0.8, 0, 1);
// u: metres of the grid along the street from the middle of the block, x0: metres from the edge of the street across it, or a big number
const opens = (u, x0, kind, villa) => Math.max(villa && kind < 3 ? ramp(Math.abs(Math.abs(u) - 24), 1.7) : 0, kind === 2 ? 0.85 * ramp(Math.abs(x0 - 3.5), 1.3) : 0);
function lift(x, z) {
  if (x < X0 + 4 || !inside(x, z)) return 0; const [gx, gz] = toGrid(x, z); if (gx < 1690 || gx > RING.i1 * B + 260) return 0; const s = nearStreet(gx, gz); if (!s.kind || s.kind === 3 || s.e <= 0 || s.e >= 3.2) return 0; if (paved(x, z) || nearCanyon(x, z, 12)) return 0;
  const [k0, k1] = scale(gx, gz), i = Math.round(gx / B), j = Math.round(gz / B), a = Math.abs(gx - i * B) / k0, b = Math.abs(gz - j * B) / k1, ax = Math.abs(a - s.d) < 0.01 ? 0 : Math.abs(b - s.d) < 0.01 ? 1 : 2; let g = 0;
  if (ax < 2) { const A = Math.max(city(street(0, i, j)), city(street(0, i, j - 1))), D = Math.max(city(street(1, j, i)), city(street(1, j, i - 1))), J = Math.min(A, D) ? HALF[Math.max(A, D)] : -99, u = ax ? gx : gz; g = opens(u - Math.floor(u / B) * B - 50, J < 0 ? 1e3 : (ax ? a : b) - J, s.kind, villas(gx, gz)); }
  return LIFT * (1 - 0.9 * g) * Math.min(1, (3.2 - s.e) / 0.7);
}
const city = (k) => (k === 3 ? 0 : k);
// the same as strips for the drawing, for the stretch of street from junction k on: rows of points [x, y of the ground, z, lift at the kerb, lift behind], one list for each side
function strips(ax, line, k) {
  const kind = street(ax, line, k); if (!kind || kind === 3) return []; const out = [], U = new Set(); for (let u = 0; u <= 100; u += 4) U.add(u); for (const s of [-1, 1]) for (const d of [21.5, 22.3, 25.7, 26.5]) U.add(50 + s * d); for (const h of [6, 8, 10]) for (const d of [0.02, 1.4, 2.2, 4.8, 5.6]) { U.add(h + d); U.add(100 - h - d); } const L = [...U].sort((a, b) => a - b), at = (u, w) => (ax ? [k * B + u, line * B + w] : [line * B + w, k * B + u]);
  for (const sd of [-1, 1]) { let row = null; const pt = (u) => { const [g0, g1] = at(u, sd * HALF[kind]), w = sd * scale(g0, g1)[ax]; const P = [0.03, 2.5, 3.2].map((e) => toWorld(...at(u, w * (HALF[kind] + e)))), e = nearStreet(...toGrid(...P[0])); return { u, P, ok: e.kind !== 3 && e.e > 0 && e.e < 0.2, h: lift(...P[0]), h1: lift(...toWorld(...at(u, w * (HALF[kind] + 2.48)))) }; };
    const close = () => { if (row && row.length > 1) out.push({ sd: ax ? -sd : sd, row }); row = null; }; let last = null; for (const u of L) { let q = pt(u); if (last && last.ok !== q.ok) { let a = last, b = q; for (let n = 0; n < 9; n++) { const m = pt((a.u + b.u) / 2); if (m.ok === last.ok) a = m; else b = m; } const m = a.ok ? a : b; if (last.ok) { row.push(m); close(); } else row = [m]; } else if (last && q.ok && Math.abs(last.h - q.h) > 0.05 && q.u - last.u > 1) { let a = last, b = q; for (let n = 0; n < 6; n++) { const m = pt((a.u + b.u) / 2); if (Math.abs(m.h - last.h) < 0.05) a = m; else b = m; } row.push(a, b); } if (q.ok) (row ||= []).push(q); last = q; } close(); }
  return out;
}

const corners = () => { const R = RING, r = R.r; return [[[R.i0, R.j1 - r], 0, [R.i0 + r, R.j1], 1], [[R.i1 - r, R.j1], 1, [R.i1, R.j1 - r], 2], [[R.i1, R.j0 + r], 2, [R.i1 - r, R.j0], 3], [[R.i0 + r, R.j0], 3, [R.i0, R.j0 + r], 0]].flatMap(([a, da, b, db]) => [{ a, da, b, db, len: 471 }, { a: b, da: (db + 2) % 4, b: a, db: (da + 2) % 4, len: 471 }]); };
const LEAPS = [...corners(), ...canyonIds.flatMap((id) => { const c = CANYONS.find((q) => q.id === id); return [{ a: c.from, da: 1, b: c.to, db: 3, len: 9000, id, sg: 1 }, { a: c.to, da: 1, b: c.from, db: 3, len: 9000, id, sg: -1 }]; })];
const lotsOf = new Map();
// the way a house looks that stands at g and has its street in the direction a of the grid: at a right angle to that street
const facing = (gx, gz, a) => { const u = S(a), v = C(a), p = toWorld(gx + v * 4, gz - u * 4), q = toWorld(gx - v * 4, gz + u * 4), t = toWorld(gx, gz), f = toWorld(gx + u * 5, gz + v * 5), h = Math.atan2(p[0] - q[0], p[1] - q[1]) - Math.PI / 2; return (f[0] - t[0]) * S(h) + (f[1] - t[1]) * C(h) > 0 ? h : h + Math.PI; };
// where the streets wind, blocks are skewed: houses that reach into a street step back, those that find no room are left out
function settle(L) {
  if (!cfg.swirl) return; const gap = (b) => { let m = 99; for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) if (p || q) m = Math.min(m, nearStreet(...toGrid(b.x + p * b.w / 2 * C(b.a) + q * b.l / 2 * S(b.a), b.z - p * b.w / 2 * S(b.a) + q * b.l / 2 * C(b.a))).e); return m; };
  const apart = (a, b) => { const X = b.x - a.x, Z = b.z - a.z; for (const h of [a.a, a.a + Math.PI / 2, b.a, b.a + Math.PI / 2]) { const c = S(h), s = C(h), r = (o) => (o.l * Math.abs(C(h - o.a)) + o.w * Math.abs(S(h - o.a))) / 2; if (Math.abs(X * c + Z * s) > r(a) + r(b) + 0.3) return true; } return false; };
  const ok = []; for (const b of L.b) { let g = gap(b); if (g < 2) { const x0 = b.x, z0 = b.z; for (let n = 0; n < 4 && g < 2; n++) { b.x -= S(b.a) * (2.4 - Math.max(g, -6)); b.z -= C(b.a) * (2.4 - Math.max(g, -6)); g = gap(b); } if (g < 2) continue; if (b.x !== x0 || b.z !== z0) { let lo = 1e9, hi = -1e9; for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) { const y = height(b.x + p * b.w / 2 * C(b.a) + q * b.l / 2 * S(b.a), b.z - p * b.w / 2 * S(b.a) + q * b.l / 2 * C(b.a)); lo = Math.min(lo, y); hi = Math.max(hi, y); } b.y = lo; b.up = Math.max(0.2, hi - lo); } } if (ok.every((o) => b.base && o.k === 10 || apart(o, b))) ok.push(b); }
  L.b = ok; L.t = L.t.filter((t) => ok.every((b) => { const X = t.x - b.x, Z = t.z - b.z; return Math.abs(X * C(b.a) - Z * S(b.a)) > b.w / 2 + 1 || Math.abs(X * S(b.a) + Z * C(b.a)) > b.l / 2 + 1; }));
}
// the buildings and trees of a block: b: { x, z, a (heading of its front), w, l, h, y, k (kind), c (a number for its looks) }, t: { x, z, y, s, v }
function lots(i, j) { const had = lotsOf.get((i + 50) * 1000 + j + 100); if (had) return had; const L = homes(i, j), [cx, cz] = toWorld((i + 0.5) * B, (j + 0.5) * B);
  for (const [x, z, a, y, u, v, b] of stops) { if (Math.abs(x - cx) > 130 || Math.abs(z - cz) > 130) continue; const c = C(a), s = S(a), clear = (o, r) => { const p = o.x - x, q = o.z - z, m = p * c - q * s, n = p * s + q * c; return Math.abs(m) > 16.5 + r || n < -16.5 - r || n > 22 + r; };
    L.b = L.b.filter((o) => o.k > 16 || [-1, 0, 1].every((p) => [-1, 0, 1].every((q) => clear({ x: o.x + p * o.w / 2 * C(o.a) + q * o.l / 2 * S(o.a), z: o.z - p * o.w / 2 * S(o.a) + q * o.l / 2 * C(o.a) }, 1)))); L.t = L.t.filter((o) => clear(o, 1.5));
    const [gx, gz] = toGrid(x, z); if (Math.floor(gx / B) === i && Math.floor(gz / B) === j) { const l = 1 / Math.hypot(u, 1, v); L.b.push({ x, z, a, w: 40, l: 40, y, up: 0.05, h: 7, k: 17 + b, c: 0, n: [-u * l, l, -v * l] }); } }
  return L; }
function homes(i, j) {
  const k = (i + 50) * 1000 + j + 100; let L = lotsOf.get(k); if (L) return L; L = { b: [], t: [], i, j }; if (lotsOf.size > 900) lotsOf.clear(); lotsOf.set(k, L); if (i < 17 || i > RING.i1 + 1 || j < RING.j0 - 2 || j > RING.j1 + 2) return L; const D = DIST, inD = i >= D.i0 && i < D.i1 && j >= D.j0 && j < D.j1, z = inD ? cfg.zone(i, j) : '';
  const tree = (gx, gz, s, v = 0) => { const e = nearStreet(gx, gz).e; if (e < 2.2 || inLake(gx / B, gz / B, 1.04)) return; const [x, zz] = toWorld(gx, gz); if (x > REGION.x0 + 4 && !cfg.free?.(x, zz) && !nearCanyon(x, zz, 11)) L.t.push({ x, z: zz, y: height(x, zz) - 0.1, s, v }); };
  if (inD && cfg.wind?.(i, j) && !street(0, i, j) && !street(0, i + 1, j) && !street(1, j, i) && !street(1, j + 1, i)) { // no street on any side: a grove
    const v = cfg.grove?.(z) ?? -1, m = 10 + Math.floor(12 * h2(i, j, 29)); for (let q = 0; q < m; q++) tree((i + h2(i, j, 30 + q)) * B, (j + h2(i, j, 60 + q)) * B, 0.9 + 0.7 * h2(i, j, 90 + q), v < 0 ? Math.floor(3 * h2(i, j, 120 + q)) : v); return L; }
  if (inD && cfg.plots?.(L, i, j, z, { street, toWorld, height, nearStreet, tree, facing, REGION })) { settle(L); return L; }
  if (inD) {
    const V = [street(0, i, j), street(0, i + 1, j)], H = [street(1, j, i), street(1, j + 1, i)], flats = z === 'hill' ? 0.55 : z === 'orchard' ? 0.2 : 0.06, whole = h2(i, j, 11) < flats, park = h2(i, j, 12) < 0.05;
    if (!park && !inLake(i + 0.5, j + 0.5, 1.3)) for (const u of [0, 1]) for (const v of [0, 1]) { // four lots, each looking at the street it lies on
      const r = h2(i * 2 + u, j * 2 + v, 13), fx = V[u], fz = H[v], ax = fx && (!fz || h2(i * 2 + u, j * 2 + v, 14) < 0.5) ? 1 : fz ? 0 : -1; if (ax < 0 || r > 0.94) continue; const a = ax ? (u ? 1 : -1) * Math.PI / 2 : v ? 0 : Math.PI, big = whole ? 1 : 0; // a: the way the front looks
      const half = HALF[ax ? fx : fz], w = big ? 24 + 6 * h2(i * 2 + u, j, 15) : 15 + 5 * h2(i * 2 + u, j * 2 + v, 15), l = big ? 15 : 10.5 + 3 * h2(i, j * 2 + v, 16), out = 50 - half - (big ? 7 : 9.5) - l / 2, gx = i * B + 50 + (ax ? (u ? 1 : -1) * out : (u ? 1 : -1) * 24), gz = j * B + 50 + (ax ? (v ? 1 : -1) * 24 : (v ? 1 : -1) * out), [x, zz] = toWorld(gx, gz); const aw = facing(gx, gz, a); let y = 1e9; for (const p of [-1, 1]) for (const q of [-1, 1]) y = Math.min(y, height(x + p * 8, zz + q * 8)); const top = height(x, zz);
      L.b.push({ x, z: zz, a: aw, w, l, y, up: Math.max(0.2, top - y + 0.25), h: big ? 11 + Math.floor(3 * h2(i, j, 17)) * 3.3 : 6.4, k: big ? 9 : Math.floor(4 * h2(i * 2 + u, j * 2 + v, 18)), c: h2(i * 2 + u, j * 2 + v, 19) }); }
    const free = (x, zz) => L.b.every((q) => Math.hypot(q.x - x, q.z - zz) > Math.hypot(q.w, q.l) / 2 + 1.5), n = park ? 22 : 9; for (let q = 0; q < n; q++) { const gx = (i + h2(i, j, 30 + q)) * B, gz = (j + h2(i, j, 60 + q)) * B, [x, zz] = toWorld(gx, gz); if (free(x, zz)) tree(gx, gz, 0.75 + 0.6 * h2(i, j, 90 + q), Math.floor(3 * h2(i, j, 120 + q))); }
    V.forEach((s, u) => { if (s && s < 3) for (let q = 0; q < 5; q++) tree((i + u) * B + (u ? -1 : 1) * (HALF[s] + 3.6), (j + 0.18 + q * 0.16) * B, 0.7 + 0.2 * h2(i, j, 150 + q + u * 9), Math.floor(3 * h2(i + u, j, 160))); }); H.forEach((s, v) => { if (s && s < 3) for (let q = 0; q < 5; q++) tree((i + 0.18 + q * 0.16) * B, (j + v) * B + (v ? -1 : 1) * (HALF[s] + 3.6), 0.7 + 0.2 * h2(i, j, 180 + q + v * 9), Math.floor(3 * h2(i, j + v, 190))); });
  } else for (let q = 0; q < 12; q++) { const gx = (i + h2(i, j, 30 + q)) * B, gz = (j + h2(i, j, 60 + q)) * B; if (nearStreet(gx, gz).e > 9) tree(gx, gz, 0.9 + 0.7 * h2(i, j, 90 + q), Math.floor(3 * h2(i, j, 120 + q))); }
  settle(L); return L;
}
const lotsAt = (x, z) => { const [gx, gz] = toGrid(x, z); return lots(Math.floor(gx / B), Math.floor(gz / B)); };
// pines on the mountains, by squares of 64 m: [x, y, z, size] in a row
const woods = new Map();
function wood(a, b) { const k = a * 4096 + b; let L = woods.get(k); if (L) return L; L = []; if (woods.size > 1200) woods.clear(); woods.set(k, L); for (let q = 0; q < 9; q++) { const x = (a + h2(a, b, 200 + q)) * 64, z = (b + h2(a, b, 220 + q)) * 64; if (!inside(x, z) || x < 1760 || cfg.free?.(x, z) || desert(x, z) > 0.12 * h2(a, b, 280 + q)) continue; const [gx, gz] = toGrid(x, z), e = ring(gx, gz); if (e < 26 || noise(x / 260, z / 260) + 0.25 * h2(a, b, 260 + q) < 0.46 || nearStreet(gx, gz).e < 12 || nearCanyon(x, z, 17)) continue; const y = height(x, z), sl = Math.hypot(height(x + 5, z) - y, height(x, z + 5) - y) / 5; if (sl > 0.95) continue; L.push(x, y - 0.4, z, 0.75 + 0.75 * h2(a, b, 240 + q)); } return L; }
// loose rocks and ledges, by squares of 64 m: [x, y, z, size, height, turn] in a row; and what grows between them: [x, y, z, size, kind] (0 cactus, 1 bush, 2 grass)
const stones = new Map(), scrubs = new Map(), spot = (x, z, m) => { if (!inside(x, z) || x < cfg.high || cfg.free?.(x, z)) return false; const [gx, gz] = toGrid(x, z); return ring(gx, gz) > 24 + m && nearStreet(gx, gz).e > 8 + m; }, slopeAt = (x, z, y) => Math.hypot(height(x + 4, z) - y, height(x, z + 4) - y) / 4;
function rocks(a, b) { const k = a * 4096 + b; let L = stones.get(k); if (L) return L; L = []; if (stones.size > 1500) stones.clear(); stones.set(k, L); if (a * 64 + 64 < cfg.high) return L;
  for (let q = 0; q < 20; q++) { const x = (a + h2(a, b, 300 + q)) * 64, z = (b + h2(a, b, 330 + q)) * 64, t = h2(a, b, 360 + q); if (!spot(x, z, 6)) continue; const y = height(x, z), sl = slopeAt(x, z, y), c = nearCanyon(x, z, 34), d = c ? c.d : 99, foot = Math.max(height(x + 11, z), height(x - 11, z), height(x, z + 11), height(x, z - 11)) - y; let r = 0, up = 1; // a cliff above: here lies what fell down
    if (sl > 1.15) continue; if (sl > 0.85) { if (t > 0.35) continue; r = 2 + 4.5 * h2(a, b, 390 + q); up = 0.75 + 0.7 * h2(a, b, 420 + q); } else if (foot > 6) r = 0.5 + 2.3 * h2(a, b, 390 + q) ** 2.2; else if (sl > 0.35) { if (t > 0.6) continue; r = 0.5 + 1.9 * h2(a, b, 390 + q) ** 2; } else { if (t > 0.3) continue; r = 0.35 + 1.1 * h2(a, b, 390 + q) ** 3; }
    r = Math.min(r, (d - 9.2) / 1.25); if (r < 0.3) continue; L.push(x, y - r * (sl > 0.85 ? 0.35 : 0.22), z, r, r * up * (sl > 0.85 ? 1 : 0.62 + 0.3 * t), t * 40); } return L; }
function scrub(a, b) { const k = a * 4096 + b; let L = scrubs.get(k); if (L) return L; L = []; if (scrubs.size > 1500) scrubs.clear(); scrubs.set(k, L); if (a * 64 + 64 < cfg.high) return L;
  for (let q = 0; q < 30; q++) { const x = (a + h2(a, b, 500 + q)) * 64, z = (b + h2(a, b, 540 + q)) * 64, t = h2(a, b, 580 + q); if (noise(x / 90, z / 90) + 0.4 * t < 0.5 || !spot(x, z, 0) || nearCanyon(x, z, 10.5)) continue; const ds = desert(x, z), y = height(x, z), sl = slopeAt(x, z, y); if (sl > 0.62) continue; const v = ds > 0.5 ? (t < 0.13 && sl < 0.3 ? 0 : t < 0.62 ? 1 : 2) : t < 0.55 ? 1 : 2; L.push(x, y - 0.06, z, 0.7 + 0.7 * h2(a, b, 620 + q), v); } return L; }
const lampsOf = (ax, line, k) => { const s = street(ax, line, k), o = []; if (!s || s === 4) return o; for (const u of s === 1 ? [30, 80] : [15, 40, 65, 90]) { const sd = (Math.round(u / 25) + k) % 2 ? 1 : -1, w = sd * (HALF[s] + 0.9) * scale(...(ax ? [k * B + u, line * B] : [line * B, k * B + u]))[ax], g = ax ? [k * B + u, line * B + w] : [line * B + w, k * B + u]; if (nearStreet(...g).e < 0.5) continue; const [x, z] = toWorld(...g), [x1, z1] = toWorld(ax ? g[0] : g[0] - sd * 3, ax ? g[1] - sd * 3 : g[1]); o.push({ x, z, y: height(x, z), a: Math.atan2(x1 - x, z1 - z) }); } return o; };
// for the physics: rails of the canyon roads and walls of the buildings
const _n = { x: 0, y: 0, z: 0 };
function push(P, set, cb) {
  if (P.x > RING.i1 * B - 200) { const r = onCanyon(P.x, P.z, 8.4); if (r) { const side = Math.sign(r.s), w = Math.abs(r.s), o = r.q.o || 0, e = P.y - r.y, lim = o && side !== o ? 7.2 : r.q.r ? 6.2 : 99; if (w > lim && w < lim + 1.2 && e > -0.6 && e < 1.2) cb(set(-side * C(r.q.h), 0, side * S(r.q.h)), w - lim, null); }
    if (P.x > cfg.high) { const a = Math.floor(P.x / 64), b = Math.floor(P.z / 64); for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) { const u = P.x - p * 64, v = P.z - q * 64; if (u < -7 || v < -7 || u > 71 || v > 71) continue; const L = rocks(p, q); for (let i = 0; i < L.length; i += 6) { if (L[i + 3] < 0.75) continue; const R = L[i + 3] * 0.8, dx = P.x - L[i], dz = P.z - L[i + 2], d = Math.hypot(dx, dz); if (d < R && d > 1e-3 && P.y > L[i + 1] - 2 && P.y < L[i + 1] + L[i + 4] * 0.8) cb(set(dx / d, 0, dz / d), R - d, null); } } }
    if (P.x > RING.i1 * B + 150) return; }
  void _n; for (const b of lotsAt(P.x, P.z).b) { const dx = P.x - b.x, dz = P.z - b.z; if (Math.abs(dx) + Math.abs(dz) > (b.w + b.l) * 0.75 || P.y > b.y + b.up + b.h) continue; const c = C(b.a), s = S(b.a), u = dx * c - dz * s, v = dx * s + dz * c; if (b.k > 16) { const e = P.y - b.y + (b.n[0] * dx + b.n[2] * dz) / b.n[1]; for (const [x0, x1, z0, z1, top, low = -2] of BOXES) { if (u < x0 || u > x1 || v < z0 || v > z1 || e > top || e < low) continue; const q = Math.min(u - x0, x1 - u), r = Math.min(v - z0, z1 - v); if (q < r) { const g = u - x0 < x1 - u ? -1 : 1; cb(set(c * g, 0, -s * g), q, null); } else { const g = v - z0 < z1 - v ? -1 : 1; cb(set(s * g, 0, c * g), r, null); } } continue; } const eu = b.w / 2 - Math.abs(u), ev = b.l / 2 - Math.abs(v); if (eu < 0 || ev < 0) continue; if (eu < ev) { const g = Math.sign(u); cb(set(c * g, 0, -s * g), eu, null); } else { const g = Math.sign(v); cb(set(s * g, 0, c * g), ev, null); } }
}
return { id: cfg.id, cfg, B, CELL, CHUNK, NQ, HALF, REGION, RING, DIST, LAKE, toWorld, toGrid, scale, whirls: W.list, inLake, street, ring, nearStreet, isMain, canyonIds, canyon, nearCanyon, raw, paved, chunkKey, makeChunk, ready, chunk, desert, tilt, inside, onCanyon, height, lift, strips, water, LEAPS, lots, lotsAt, wood, rocks, scrub, lampsOf, push };
}
