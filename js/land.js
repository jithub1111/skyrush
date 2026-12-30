// The land outside the old city, as one: The Heights in the west, Goldcoast in the north, Ironside and the Old Quarter in the south. Each region is made by
// region.js as if it lay in the west; here they are turned to their place, and streets, heights and ways are asked for in the metres of the world.
import { makeRegion, B, X0, CELL, CHUNK, NQ, HALF, S, C, clamp, wrap, even, smooth } from './region.js';
import { HEIGHTS, NORTH, SOUTH } from './regions.js';
import { bridge, nearBridge, onBridge, pushBridge, EDGE } from './bay.js';
export { B, X0, CELL, CHUNK, NQ, HALF };

// t: quarter turns. out: from the world to the region, back: the other way; both also turn a direction. dir: a direction of the grid (0 +z, 1 +x, 2 -z, 3 -x) of the region in the world
const TURN = [{ out: (x, z) => [x, z], back: (x, z) => [x, z], h: 0, dir: 0 }, { out: (x, z) => [z, -x], back: (x, z) => [-z, x], h: Math.PI / 2, dir: 3 }, { out: (x, z) => [-z, x], back: (x, z) => [z, -x], h: -Math.PI / 2, dir: 1 }];
const settle = (cfg, t) => Object.assign(makeRegion(cfg), { turn: TURN[t], t });
export const regions = [settle(HEIGHTS, 0), settle(NORTH, 1), settle(SOUTH, 2)], [heights, north, south] = regions;
const Zn = [NORTH.REGION.z0, NORTH.REGION.z1], Zs = [SOUTH.REGION.z0, SOUTH.REGION.z1], Zh = [HEIGHTS.REGION.z0, HEIGHTS.REGION.z1];
// the sea with the bridge, as far as the rest of the game asks about regions
const same = (x, z) => [x, z], bay = { id: 'bay', t: 0, turn: TURN[0], toWorld: same, toGrid: same, street: () => 0, inside: () => true, height: (x, z, n) => { n?.set(0, 1, 0); return 0; }, water: (x) => x < -1800, nearCanyon: () => null, onCanyon: () => null, push() {} }, sea = (x, z) => x < -1500 && x > -2900 && Math.abs(z) < 3800 && (x < -1700 || Math.abs(z) > X0);
// the region a point of the world lies in, or null in the old city. The outer edge is not looked at
export function at(x, z) { if (sea(x, z)) return bay; if (x > X0) return z > Zh[0] && z < Zh[1] ? heights : null; if (z > X0) return -x > Zn[0] && -x < Zn[1] ? north : null; if (z < -X0) return x > Zs[0] && x < Zs[1] ? south : null; return null; }
const onGrid = (x, z) => at(x, z);
export function toWorld(gx, gz) { const r = onGrid(gx, gz); return r ? r.turn.back(...r.toWorld(...r.turn.out(gx, gz))) : [gx, gz]; }
// the same for something that keeps to its lane: near a street line the distance from it stays in true metres, also where the streets wind and the grid is stretched
export function toLane(gx, gz) { const r = onGrid(gx, gz); if (!r?.whirls?.[0]?.length) return toWorld(gx, gz); const p = r.turn.out(gx, gz), s = r.scale(...p), f = (v, k) => { const l = Math.round(v / B) * B, o = v - l, a = Math.abs(o); return l + o * (1 + (k - 1) * (a < 8 ? 1 : a > 40 ? 0 : (40 - a) / 32)); }; return r.turn.back(...r.toWorld(f(p[0], s[0]), f(p[1], s[1]))); }
export function toGrid(x, z) { const r = at(x, z); return r ? r.turn.back(...r.toGrid(...r.turn.out(x, z))) : [x, z]; }
// ax 0: the street along z on line `line`, from junction k to k + 1; ax 1: along x. 0 none, 1 a side street, 2 an avenue, 3 the highway, 4 the edge of the old city
export function street(ax, line, k) {
  const x = ax ? k + 0.5 : line, z = ax ? line : k + 0.5, r = x > 16 && x > Math.abs(z) || x > 17 ? heights : z > 16 ? north : z < -16 ? south : null; if (!r) return 0; if (!r.t) return heights.street(ax, line, k);
  return r.t === 1 ? (ax ? north.street(0, line, -k - 1) : north.street(1, -line, k)) : ax ? south.street(0, -line, k) : south.street(1, line, -k - 1);
}
export const isMain = (ax, line, k) => street(ax, line, k) >= 2;
// ---------- the kerbs of the old city. The pavements lie at nought, the streets KERB lower. Round corners, dropped where people cross and where alleys and lots open ----------
export const KERB = 0.14, ROUND = 3, SLOPE = 1.2, APRON = 0.7; // SLOPE: how far a dropped kerb reaches into the pavement, APRON: a wedge of concrete before the kerb
export const kerbs = { kind: new Map(), ramps: new Map() }; // by block: 1 alleys to the z sides, 2 to all four, 3 a safe house; ramps: [side, from, to] with the sides +x, +z, -x, -z
export const kerbOut = (u, v, R = ROUND) => { const a = Math.abs(u) - 40 + R, b = Math.abs(v) - 40 + R; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - R; }; // metres from the kerb of a block, negative on the pavement
export const dropped = (al, alley) => { al = Math.abs(al); return Math.max(clamp((1.9 - Math.abs(al - 35.1)) / 0.8, 0, 1), alley ? clamp((5 - al) / 0.8, 0, 1) : 0); };
export function curb(x, z) {
  const m = Math.max(Math.abs(x), Math.abs(z)); if (m >= 1610) return m > 1650 ? 0 : -KERB * (1650 - m) / 40; // where the old city ends the streets come up
  const i = Math.floor(x / B), j = Math.floor(z / B), u = x - i * B - 50, v = z - j * B - 50, id = i * 100 + j, k = kerbs.kind.get(id) || 0, o = kerbOut(u, v, k === 3 ? 0.8 : ROUND); if (o < -SLOPE) return 0; if (o > APRON) return -KERB;
  const X = Math.abs(u) > Math.abs(v), al = X ? v : u; if (o > 0) { const s = X ? (u > 0 ? 0 : 2) : v > 0 ? 1 : 3, l = kerbs.ramps.get(id); if (l) for (const r of l) if (r[0] === s && al > r[1] && al < r[2]) return -KERB * o / APRON; }
  if (o >= 0.3) return -KERB; const g = k === 3 ? 0 : dropped(al, k === 2 || k === 1 && !X), top = -0.9 * KERB * g * (1 + Math.min(0, o) / SLOPE); return o > 0 ? top + (-KERB - top) * o / 0.3 : top;
}
const ground = (x, z, n) => { const r = at(x, z); if (!r) { n?.set(0, 1, 0); return curb(x, z); } const p = r.turn.out(x, z), y = r.height(p[0], p[1], n); if (n && r.t) { const q = r.turn.back(n.x, n.z); n.x = q[0]; n.z = q[1]; } return y; };
// the ground with the raised pavements of the districts, for all that drives, walks or rolls on it
const raised = (x, z, n) => { const y = ground(x, z, n), r = at(x, z); return r?.lift ? y + r.lift(...r.turn.out(x, z)) : y; };
export const theBridge = () => bridge({ toWorld, height: ground }); theBridge();
export const inside = (x, z) => { const r = at(x, z); return !!r && r.inside(...r.turn.out(x, z)); };
// height of the ground, and its slope in `n` if given. py: how high the one who asks is; under the bridge the ground counts, not the deck
export const level = (x, z) => height(x, z, null, 1e9, ground); // the same without the pavements
export function height(x, z, n, py = 1e9, ground = raised) { const b = onBridge(x, z); if (!b || py < b.y - 2.5) return ground(x, z, n); const y = ground(x, z, n); if (y > b.y) return y; n?.set(-b.g * S(b.q.h), 1, -b.g * C(b.q.h)).normalize(); return b.y; }
export const water = (x, z, py = 1e9) => { const r = at(x, z); if (!r || !r.water(...r.turn.out(x, z))) return false; const b = r === bay && onBridge(x, z); return !b || py < b.y - 2.5; };
const homes = new Map(regions.flatMap((r) => r.canyonIds.map((id) => [id, r]))), roads = {}, node = (r, [i, j]) => (r.t === 1 ? [-j, i] : r.t ? [j, -i] : [i, j]);
export const junction = (id, p) => node(regions.find((r) => r.id === id), p); // a junction of a region as a junction of the world
export const canyonIds = [...homes.keys()];
// the middle of a canyon road, one point a metre: { x, z, y, h (heading), b (bank), k (curve), r (rail) }. out: the direction in which it leaves the highway
export function canyon(id) { if (id === 'bay') return theBridge(); if (roads[id]) return roads[id]; const r = homes.get(id), L = r.canyon(id); if (!r.t) return (roads[id] = Object.assign(L, { out: 1 })); return (roads[id] = Object.assign(L.map((p) => { const q = r.turn.back(p.x, p.z); return { ...p, x: q[0], z: q[1], h: wrap(p.h - r.turn.h) }; }), { id, name: L.name, W: L.W, from: node(r, L.from), to: node(r, L.to), out: (1 + r.turn.dir) % 4 })); }
export function nearCanyon(x, z, reach) { const o = nearBridge(x, z, reach); if (o) return o; const r = at(x, z), b = r && r.nearCanyon(...r.turn.out(x, z), reach); return b ? { L: canyon(b.L.id), i: b.i, d: b.d } : null; }
export function onCanyon(x, z, reach) { const o = onBridge(x, z, reach === undefined ? undefined : Math.max(reach, EDGE)); if (o) return { y: o.y, s: o.s, L: o.L, i: o.i, q: o.q }; const r = at(x, z), b = r && r.onCanyon(...r.turn.out(x, z), reach); return b ? { y: b.y, s: b.s, L: canyon(b.L.id), i: b.i, q: canyon(b.L.id)[b.i] } : null; }
const _p = { x: 0, y: 0, z: 0 };
export function push(P, set, cb) { if (pushBridge(P, set, cb)) return; const r = at(P.x, P.z); if (!r) return; if (!r.t) { r.push(P, set, cb); return; } const p = r.turn.out(P.x, P.z); _p.x = p[0]; _p.y = P.y; _p.z = p[1]; r.push(_p, (x, y, z) => { const q = r.turn.back(x, z); return set(q[0], y, q[1]); }, cb); }
const LEAPS = regions.flatMap((r) => r.LEAPS.map((l) => ({ ...l, a: node(r, l.a), b: node(r, l.b), da: (l.da + r.turn.dir) % 4, db: (l.db + r.turn.dir) % 4 })));
{ const L = theBridge(), len = L.length * 0.62; for (const sg of [1, -1]) LEAPS.push({ a: sg > 0 ? L.from : L.to, da: 3, b: sg > 0 ? L.to : L.from, db: 1, len, id: 'bay', sg }); }

// ---------- the way there, over all streets old and new ----------
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]], old = (ax, line, k) => Math.abs(line) <= 15 && k >= -16 && k < 16;
const on = (x, z) => at(x, z) !== null;
export const exists = (ax, line, k) => old(ax, line, k) || street(ax, line, k) > 0; const go = (i, j, d) => (d % 2 ? exists(1, j, Math.min(i, i + DIR[d][0])) : exists(0, i, Math.min(j, j + DIR[d][1])));
const key = (i, j, d) => (i + 50) * 4000 + (j + 200) * 4 + d;
// the street a point is on: { ax, line, k, u (metres along), d }
export function snap(x, z, h = null) {
  const [gx, gz] = toGrid(x, z); let best = null; for (let r = 0; r < 5 && !best; r++) for (const ax of [0, 1]) { const u = ax ? gx : gz, w = ax ? gz : gx, l0 = Math.round(w / B), k0 = Math.floor(u / B); for (let l = l0 - r; l <= l0 + r; l++) for (let k = k0 - r; k <= k0 + r; k++) { if (!exists(ax, l, k)) continue; const U = clamp(u, k * B + 1, k * B + 99), d = Math.hypot(w - l * B, u - U) + (h == null ? 0 : (Math.abs(ax ? C(h) : S(h)) > 0.72 ? 22 : 0)); if (!best || d < best.d) best = { ax, line: l, k, u: U, d }; } } return best;
}
const segKey = (ax, line, k) => (ax ? 1e6 : 0) + (line + 50) * 1000 + k + 50;
// from { x, z, h }, to { x, z, h or null }: [{ x, y, z, h, d }] every two metres or so. shut: stretches of the old city that a race track lies across. plain: no lane, for laying out races
export function wayTo(from, to, shut = null, { R = 11, plain = false, main = false } = {}) {
  const tc = plain ? null : nearCanyon(to.x, to.z, 12); if (tc && tc.i > 60 && tc.i < tc.L.length - 60) { // to a place on a canyon road or the bridge: up to one of its ends, then along it
    const L = tc.L, f = nearCanyon(from.x, from.z, 30); let best = null; const add = (w, i0) => { if (!w) return; const sg = Math.sign(tc.i - i0) || 1; for (let i = i0; sg * (tc.i - i) >= 0; i += sg * 2) { const q = L[i], e = w.at(-1); if (!e || Math.hypot(q.x - e.x, q.z - e.z) > 0.4) w.push({ x: q.x, y: q.y, z: q.z, h: sg > 0 ? q.h : wrap(q.h + Math.PI), d: e ? e.d + Math.hypot(q.x - e.x, q.z - e.z) : 0 }); } if (w.length > 1 && (!best || w.at(-1).d < best.at(-1).d)) best = w; };
    if (f?.L === L) add([], f.i); else for (const i of [0, L.length - 1]) add(wayTo(from, { x: L[i].x, z: L[i].z, h: null }, shut, { R, main }), i); if (best) return best; }
  let nc = plain ? null : nearCanyon(from.x, from.z, 30), runs = []; let start; // runs: pieces of the way, on the grid or as they are
  const a = nc ? null : snap(from.x, from.z, from.h); if (!a && !nc) nc = nearCanyon(from.x, from.z, 1500); const b = snap(to.x, to.z, to.h); if (!b || !a && !nc) return null; const D = new Map(), F = new Map(), Q = [];
  const push = (i, j, d, c, f) => { const k = key(i, j, d); if (D.get(k) <= c) return; D.set(k, c); F.set(k, f); let n = Q.length; Q.push(null); while (n > 0) { const p = (n - 1) >> 1; if (Q[p].c <= c) break; Q[n] = Q[p]; n = p; } Q[n] = { i, j, d, c, k }; };
  const pop = () => { const r = Q[0], e = Q.pop(); if (Q.length) { let n = 0; for (;;) { let m = 2 * n + 1; if (m >= Q.length) break; if (m + 1 < Q.length && Q[m + 1].c < Q[m].c) m++; if (Q[m].c >= e.c) break; Q[n] = Q[m]; n = m; } Q[n] = e; } return r; };
  const dirOf = (ax, sg) => (ax ? (sg > 0 ? 1 : 3) : sg > 0 ? 0 : 2), pt = (s, u) => (s.ax ? [u, s.line * B] : [s.line * B, u]), bar = (ax, line, k) => (shut?.has(segKey(ax, line, k)) ? 2600 : 0);
  const want = to.h == null ? 0 : Math.sign(b.ax ? S(to.h) : C(to.h)) || 1, head = a ? Math.sign(a.ax ? S(from.h || 0) : C(from.h || 0)) || 1 : 0;
  if (a && a.ax === b.ax && a.line === b.line && a.k === b.k && (b.u - a.u) * head > 0 && (!want || want === head)) { start = [pt(a, a.u), pt(b, b.u)]; runs.push({ g: start }); }
  else {
    if (nc) { const L = nc.L, f = Math.cos(L[nc.i].h - from.h) >= 0; for (const sg of [1, -1]) { const n = sg > 0 ? L.to : L.from, c = (sg > 0 ? L.length - nc.i : nc.i) + ((sg > 0) === f ? 0 : 400); push(n[0], n[1], (L.out + 2) % 4, c, { road: L, i: nc.i, sg }); } }
    else for (const sg of [head, -head]) { const k = sg > 0 ? a.k + 1 : a.k; push(a.ax ? k : a.line, a.ax ? a.line : k, dirOf(a.ax, sg), Math.abs(k * B - a.u) + (sg === head ? 0 : 160), null); }
    const ends = new Map(); for (const sg of want ? [want] : [1, -1]) { const k = sg > 0 ? b.k : b.k + 1; ends.set(key(b.ax ? k : b.line, b.ax ? b.line : k, dirOf(b.ax, sg)), Math.abs(k * B - b.u)); }
    let best = null; while (Q.length) { const s = pop(); if (s.c > D.get(s.k)) continue; if (best && s.c >= best.c) break;
      for (const t of [0, 1, 3]) { const d = (s.d + t) % 4, turn = t ? 34 : 0, e = ends.get(key(s.i, s.j, d)); if (e != null && (!best || s.c + turn + e < best.c)) best = { c: s.c + turn + e, k: s.k }; if (!go(s.i, s.j, d)) continue; const ax = d % 2, i = s.i + DIR[d][0], j = s.j + DIR[d][1], line = ax ? s.j : s.i, k = ax ? Math.min(s.i, i) : Math.min(s.j, j), kind = street(ax, line, k); push(i, j, d, s.c + B * (kind === 3 ? 0.62 : kind === 1 && main ? 1.3 : 1) + turn + bar(ax, line, k), s.k); }
      for (const l of LEAPS) if (l.a[0] === s.i && l.a[1] === s.j && (l.da - s.d + 4) % 4 !== 2) push(l.b[0], l.b[1], l.db, s.c + l.len, { leap: l, k: s.k }); }
    if (!best) return to.h == null ? null : wayTo(from, { x: to.x, z: to.z, h: null }, shut, { R, plain, main }); let g = [pt(b, b.u)], k = best.k; for (;;) { const f = F.get(k), n = [(Math.floor(k / 4000) - 50) * B, (Math.floor(k % 4000 / 4) - 200) * B]; g.push(n); if (f == null) { g.push(pt(a, a.u)); break; } if (typeof f === 'object') { runs.unshift({ g: g.reverse() }); if (f.road) { runs.unshift({ L: f.road, i: f.i, sg: f.sg }); g = null; break; } runs.unshift({ leap: f.leap }); g = [n]; g = [[f.leap.a[0] * B, f.leap.a[1] * B]]; const p = f.k, q = F.get(p); if (q == null) { g.push(pt(a, a.u)); break; } if (typeof q === 'object') { k = p; g.pop(); continue; } k = q; continue; } k = f; } if (g?.length) runs.unshift({ g: g.reverse() });
  }
  return lay(runs, R);
}
// the pieces of a way become one line with round corners, bent like the streets and lying on the ground
// its height is worked out when somebody asks for it: far away the ground has not been made yet, and making it takes long
class Step { constructor(x, z, y, d) { this.x = x; this.z = z; this.h = 0; this.d = d; this.top = y; } get y() { return (this.top ??= level(this.x, this.z) + (on(this.x, this.z) ? 0.03 : 0)); } }
function lay(runs, R) {
  const out = [], put = (x, z, y) => { const e = out.at(-1); if (e && Math.hypot(x - e.x, z - e.z) < 0.4) return; out.push(new Step(x, z, y ?? null, e ? e.d + Math.hypot(x - e.x, z - e.z) : 0)); }, world = (gx, gz) => put(...toWorld(gx, gz));
  for (const r of runs) {
    if (r.L || r.leap?.id) { const L = r.L || canyon(r.leap.id), sg = r.sg ?? r.leap.sg; let i = r.i ?? (sg > 0 ? 0 : L.length - 1); for (; i >= 0 && i < L.length; i += sg * 2) put(L[i].x, L[i].z, L[i].y); continue; }
    if (r.leap) { const { a, b, da } = r.leap, c = da % 2 ? [a[0], b[1]] : [b[0], a[1]]; for (let q = 0; q <= 160; q++) { const t = q / 160 * Math.PI / 2, u = C(t), v = S(t); world((c[0] + (a[0] - c[0]) * u + (b[0] - c[0]) * v) * B, (c[1] + (a[1] - c[1]) * u + (b[1] - c[1]) * v) * B); } continue; }
    const P = r.g.filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.5); let used = 0;
    for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), h = Math.atan2(dx, dz), q = P[i + 2]; let t = 0, a = 0, r2 = 0; if (q) { const ex = q[0] - P[i + 1][0], ez = q[1] - P[i + 1][1]; a = wrap(Math.atan2(ex, ez) - h); if (Math.abs(a) > 0.02 && Math.abs(a) < 3) { const tn = Math.tan(Math.abs(a) / 2); r2 = Math.min(R, (l - used) * 0.95 / tn, Math.hypot(ex, ez) * 0.48 / tn); t = r2 * tn; } else a = 0; }
      const u0 = used, u1 = l - t, n = Math.max(1, Math.round((u1 - u0) / 2)); for (let k = 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; world(P[i][0] + dx / l * u, P[i][1] + dz / l * u); }
      if (a) { const s = Math.sign(a), ex = P[i][0] + dx / l * u1, ez = P[i][1] + dz / l * u1, cx = ex + C(h) * r2 * s, cz = ez - S(h) * r2 * s, m = Math.max(3, Math.round(Math.abs(a) * r2 / 1.5)); for (let k = 1; k <= m; k++) { const g = h + a * k / m; world(cx - C(g) * r2 * s, cz + S(g) * r2 * s); } } used = t; }
  }
  const n = out.length; if (n < 2) return null; for (let i = 0; i < n; i++) { const p = out[Math.max(0, i - 1)], q = out[Math.min(n - 1, i + 1)], o = out[i]; o.h = Math.atan2(q.x - p.x, q.z - p.z); } return out;
}
// where the streets wind, corners can come out tight: the line is evened there, the more the tighter
function round(P, loop) {
  const n = P.length, at = (i) => P[loop ? (i + n) % n : clamp(i, 0, n - 1)]; for (let q = 0; q < 14; q++) { const w = new Float64Array(n); let any = false; for (let i = loop ? 0 : 8; i < (loop ? n : n - 8); i++) { const a = at(i - 4), b = at(i), c = at(i + 4), t = Math.abs(wrap(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]))); if (t > 4 / 17) { any = true; for (let k = -10; k <= 10; k++) { const j = loop ? (i + k + n) % n : i + k; if (j >= 0 && j < n) w[j] = Math.max(w[j], 1 - Math.abs(k) / 11); } } } if (!any) break;
    P = P.map((p, i) => { if (!w[i]) return p; let x = 0, z = 0; for (let k = -6; k <= 6; k++) { const o = at(i + k); x += o[0]; z += o[1]; } return [p[0] + (x / 13 - p[0]) * w[i], p[1] + (z / 13 - p[1]) * w[i]]; }); }
  return loop ? even([...P, P[0]], 1).slice(0, -1) : even(P, 1);
}
// a course for a race over the streets through the given junctions, one point a metre, with an evened height
const lined = (marks, { loop = false, R = 27 } = {}) => {
  const runs = [], M = marks.map(([i, j]) => [i * B, j * B]), g = [M[0]]; void runs; for (let n = 1; n < M.length + (loop ? 1 : 0); n++) { const a = M[(n - 1) % M.length], b = M[n % M.length]; if (a[0] !== b[0] && a[1] !== b[1]) throw new Error('course ' + marks[n - 1] + ' > ' + marks[n]); g.push(b); }
  if (loop) { const mid = [(M[0][0] + M[1][0]) / 2, (M[0][1] + M[1][1]) / 2]; g[0] = mid; g.push(mid); } const l = lay([{ g }], R); return round(even(l.map((p) => [p.x, p.z]), 1), loop);
};
const turnOf = (P, i) => { const p = P[Math.max(0, i - 2)], q = P[Math.min(P.length - 1, i + 2)]; return Math.atan2(q[0] - p[0], q[1] - p[1]); };
// the same course seen from above, without the heights: that takes a hundredth of the time
export const plan = (marks, o) => { const P = lined(marks, o); return P.map(([x, z], i) => ({ x, z, h: turnOf(P, i) })); };
export function course(marks, { loop = false, R = 27 } = {}) {
  const P = lined(marks, { loop, R }), n = P.length, Y = smooth(P.map(([x, z]) => level(x, z)), 14); if (loop) for (let i = 0; i < 40; i++) { const m = (Y[i] + Y[n - 1 - i]) / 2, w = 1 - i / 40; Y[i] += (m - Y[i]) * w; Y[n - 1 - i] += (m - Y[n - 1 - i]) * w; }
  return P.map(([x, z], i) => { const p = P[Math.max(0, i - 2)], q = P[Math.min(n - 1, i + 2)]; let y = Y[i]; for (const s of [-6, 0, 6]) y = Math.max(y, level(x + C(Math.atan2(q[0] - p[0], q[1] - p[1])) * s, z - S(Math.atan2(q[0] - p[0], q[1] - p[1])) * s)); return { x, z, y: y + 0.07, h: Math.atan2(q[0] - p[0], q[1] - p[1]) }; });
}
