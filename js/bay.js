// The bridge over the bay: from the highway of Goldcoast out over the sea, past the city and back to the highway of Ironside. Laid out like a canyon road, one
// point a metre, so ways, races and the rescue know it. The heights come from land.js, which also asks here first whether a spot lies on the deck.
import { S, C, clamp, sm, even, smooth } from './region.js';
export const WIDE = 9, EDGE = 10.4, TOWER = 560, SPAN = 420, X = -2500; // half the carriageway, half the deck, the towers and the cables beyond them (metres from the middle), the long side
const A = [-12, 33], Z = [-12, -33]; // the junctions it hangs on, counted in the old city's blocks
let made = null; const cells = new Map(), KEY = (a, b) => a * 4096 + b;
export function bridge(land) { // land: { toWorld, height } of the ground without the bridge
  if (made) return made; const a = land.toWorld(A[0] * 100, A[1] * 100), z = land.toWorld(Z[0] * 100, Z[1] * 100), R = 780, P = [a], arc = (cx, cz, t0, t1) => { for (let i = 0; i <= 30; i++) { const t = t0 + (t1 - t0) * i / 30; P.push([cx + R * C(t), cz + R * S(t)]); } };
  arc(X + R, a[1] - R, Math.PI / 2, Math.PI); for (let q = a[1] - R - 60; q > z[1] + R + 50; q -= 60) P.push([X + 170 * S(q / 520) * sm(800, 1200, Math.abs(q)) * sm(z[1] + R, z[1] + R + 500, q) * sm(a[1] - R, a[1] - R - 500, q), q]); arc(X + R, z[1] + R, Math.PI, Math.PI * 1.5); P.push(z);
  let Q = even(P, 4); { const u = smooth(smooth(Q.map((p) => p[0]), 14), 14), v = smooth(smooth(Q.map((p) => p[1]), 14), 14); Q = even(Q.map((_, i) => [u[i], v[i]]), 1); } const n = Q.length, h = Q.map((_, i) => { const p = Q[Math.max(0, i - 3)], q = Q[Math.min(n - 1, i + 3)]; return Math.atan2(q[0] - p[0], q[1] - p[1]); });
  const g = Q.map(([x, y], i) => { if (i > 420 && i < n - 420) return 0; let t = -1e9; for (const s of [-10, 0, 10]) t = Math.max(t, land.height(x + C(h[i]) * s, y - S(h[i]) * s)); return t; }), y0 = land.height(...a), y1 = land.height(...z), mid = n / 2;
  const Y = smooth(smooth(Q.map((_, i) => { const s = Math.min(i, n - 1 - i), b = i < mid ? y0 : y1; return Math.max(b + sm(25, 700, s) * 13 + sm(650, mid - TOWER * 0.6, s) * 30, g[i]) + 0.12; }), 12), 8);
  const dir = (i) => { const p = h[Math.max(0, i - 6)], q = h[Math.min(n - 1, i + 6)], d = q - p; return (d - 6.28319 * Math.round(d / 6.28319)) / 12; };
  made = Object.assign(Q.map(([x, y], i) => ({ x, z: y, y: Y[i], h: h[i], b: 0, k: dir(i), r: i > 34 && i < n - 34, g: g[i] })), { id: 'bay', name: 'Bay Bridge', from: A, to: Z, out: 3, W: 18 });
  made.forEach((p, i) => { if (i % 4) return; const k = KEY(Math.floor(p.x / 64), Math.floor(p.z / 64)); let q = cells.get(k); if (!q) cells.set(k, (q = [])); q.push(i); }); return made;
}
const near = (x, z) => x < -1165 && x > -2760 && Math.abs(z) < 3420;
export function nearBridge(x, z, reach = 60) { if (!made || !near(x + (x > -1300 ? -Math.min(reach, 200) : 0), z)) return null; let best = null; const r = Math.ceil(reach / 64), a = Math.floor(x / 64), b = Math.floor(z / 64); for (let p = a - r; p <= a + r; p++) for (let q = b - r; q <= b + r; q++) for (const i of cells.get(KEY(p, q)) || []) { const d = Math.hypot(made[i].x - x, made[i].z - z); if (d < reach && (!best || d < best.d)) best = { L: made, i, d }; } return best; }
// the deck at a point: { y, s: metres to the left of the middle, i, q: the point of the road }
const ON = { y: 0, s: 0, i: 0, q: null, L: null };
export function onBridge(x, z, reach = EDGE) {
  if (!made || !near(x, z)) return null; let i = -1, bd = 1e9; const a = Math.floor(x / 64), b = Math.floor(z / 64); for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) { const l = cells.get(KEY(p, q)); if (l) for (const k of l) { const d = (made[k].x - x) ** 2 + (made[k].z - z) ** 2; if (d < bd) { bd = d; i = k; } } }
  if (i < 0 || bd > (reach + 3) ** 2) return null; let p = made[i]; const al = (x - p.x) * S(p.h) + (z - p.z) * C(p.h); if (Math.abs(al) > 6) return null; i = clamp(i + Math.round(al), 0, made.length - 1); p = made[i]; const s = (x - p.x) * C(p.h) - (z - p.z) * S(p.h); if (Math.abs(s) > reach) return null;
  const e = (x - p.x) * S(p.h) + (z - p.z) * C(p.h), q = made[Math.min(made.length - 1, i + 1)], o = made[Math.max(0, i - 1)]; ON.g = (q.y - o.y) / 2; ON.y = p.y + ON.g * e; ON.s = s; ON.i = i; ON.q = p; ON.L = made; return ON;
}
// the rails, and near the shore, where the deck lies low, the walls under it
export function pushBridge(P, set, cb) { const r = onBridge(P.x, P.z, EDGE + 0.4); if (!r || !r.q.r) return false; const e = P.y - r.y, s = Math.sign(r.s), w = Math.abs(r.s); if (e > -0.7 && e < 1.5 && w > WIDE - 0.1 && w < EDGE) { cb(set(-s * C(r.q.h), 0, s * S(r.q.h)), w - WIDE + 0.1, null); return true; } if (e <= -0.7 && r.y - r.q.g < 5) cb(set(s * C(r.q.h), 0, -s * S(r.q.h)), EDGE + 0.4 - w, null); return e > -2.5; }
