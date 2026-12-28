// The way from one track to the next in free roam: off the end of the old road to the nearest street, along the streets of the city, and up to the start
// of the new one. Streets run every 100 m both ways. What lies on a street needs no road of its own ("open"): there you drive on the city itself.
const B = 100, LIM = 30, CITY = 15, // junctions counted from the middle; beyond the city's last street the road is built through the countryside
   DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // up, right, down, left as (x, z); heading 0 looks along +z, 90 along +x
const unit = (h) => [Math.sin(h), Math.cos(h)], wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), head = (d) => Math.atan2(d[0], d[1]);

// where a straight line from a point first meets streets: [{ x, z, ax (0: the street runs along z), line, t }]
function meets(x, z, [dx, dz], from, far) {
  const out = []; for (let k = -LIM; k <= LIM; k++) { if (Math.abs(dx) > 0.05) { const t = (k * B - x) / dx; if (t >= from && t <= far) out.push({ x: k * B, z: z + dz * t, ax: 0, line: k, t }); } if (Math.abs(dz) > 0.05) { const t = (k * B - z) / dz; if (t >= from && t <= far) out.push({ x: x + dx * t, z: k * B, ax: 1, line: k, t }); } }
  return out.filter((q) => Math.max(Math.abs(q.x), Math.abs(q.z)) <= 4000).sort((a, b) => a.t - b.t);
}
// a, b: { x, z, h (radians), y }. low: [[x, z, heading]] of the parts of the new track that lie on the ground
export function plan(a, b, low = []) {
  const bad = new Map(), key = (i, j, d) => (i + 50) * 1000 + (j + 50) * 4 + d;
  for (const [x, z, h] of low) { // streets the new track itself runs along cannot be used, streets it crosses are a little worse
    const i = Math.round(x / B), j = Math.round(z / B), along = Math.abs(Math.cos(h)); if (Math.abs(x - i * B) < 17) { const c = Math.floor(z / B), k = 'v' + i + ',' + c; bad.set(k, Math.max(bad.get(k) || 0, along > 0.8 ? 3000 : 70)); } if (Math.abs(z - j * B) < 17) { const c = Math.floor(x / B), k = 'h' + c + ',' + j; bad.set(k, Math.max(bad.get(k) || 0, along < 0.6 ? 3000 : 70)); }
  }
  const edge = (i, j, d) => { const [dx, dz] = DIR[d]; return (Math.max(Math.abs(i + dx / 2), Math.abs(j + dz / 2)) > CITY ? 45 : 0) + (bad.get(dx ? 'h' + (dx > 0 ? i : i - 1) + ',' + j : 'v' + i + ',' + (dz > 0 ? j : j - 1)) || 0); };
  // first junctions that can be reached from the end of the old road, and last ones before the start of the new road
  const first = [], last = new Map(), da = unit(a.h), db = b ? unit(b.h) : null; // without b: to the nearest street of the city
  const near = (q, d, room) => { const v = DIR[d][q.ax ? 0 : 1], p = q.ax ? q.x : q.z, k = v > 0 ? Math.ceil((p + room) / B) : Math.floor((p - room) / B); return q.ax ? [k, q.line, Math.abs(k * B - p)] : [q.line, k, Math.abs(k * B - p)]; };
  for (const q of meets(a.x, a.z, da, 34, 420)) for (let d = 0; d < 4; d++) if ((DIR[d][0] !== 0) === !!q.ax) { const turn = Math.abs(wrap(head(DIR[d]) - a.h)); if (turn > (q.t > 135 ? 2.7 : 1.75)) continue; const [i, j, l] = near(q, d, 40); if (Math.abs(i) <= LIM && Math.abs(j) <= LIM) first.push({ i, j, d, c: q.t * 1.3 + l + turn * 30, q }); }
  if (!b) { for (let i = 1 - CITY; i < CITY; i++) for (let j = 1 - CITY; j < CITY; j++) for (let d = 0; d < 4; d++) last.set(key(i, j, d), { c: 0, q: null }); } else for (const q of meets(b.x, b.z, [-db[0], -db[1]], 40, 420)) for (let d = 0; d < 4; d++) if ((DIR[d][0] !== 0) === !!q.ax) { const turn = Math.abs(wrap(b.h - head(DIR[d]))); if (turn > 1.75) continue; const [i, j, l] = near(q, (d + 2) % 4, 40); if (Math.abs(i) > LIM || Math.abs(j) > LIM) continue; const k = key(i, j, d), c = q.t * 1.3 + l + turn * 30 + edge(i, j, d); if (!last.has(k) || last.get(k).c > c) last.set(k, { c, q }); }
  // shortest way through the grid, with a price on every turn
  const D = new Map(), from = new Map(), open = first.map((f) => ({ ...f, k: key(f.i, f.j, f.d) })); for (const f of open) if (!(D.get(f.k) <= f.c)) { D.set(f.k, f.c); from.set(f.k, { q: f.q }); }
  let best = null; while (open.length) { let m = 0; for (let n = 1; n < open.length; n++) if (open[n].c < open[m].c) m = n; const s = open.splice(m, 1)[0]; if (s.c > D.get(s.k)) continue; if (best && s.c >= best.c) break; const e = last.get(s.k); if (e && (!best || s.c + e.c < best.c)) best = { c: s.c + e.c, k: s.k, q: e.q };
    for (const t of [0, 1, 3]) { const d = (s.d + t) % 4, i = s.i + DIR[d][0], j = s.j + DIR[d][1]; if (Math.abs(i) > LIM || Math.abs(j) > LIM) continue; const c = s.c + B + (t ? 55 : 0) + edge(s.i, s.j, d), k = key(i, j, d); if (!(D.get(k) <= c)) { D.set(k, c); from.set(k, { p: s.k, i: s.i, j: s.j, d: s.d, t }); open.push({ i, j, d, c, k }); } } }
  if (!best) return null;
  const pts = []; let k = best.k; for (;;) { const f = from.get(k); if (f.q) { pts.push([f.q.x, f.q.z]); break; } if (f.t) pts.push([f.i * B, f.j * B]); k = f.p; }
  if (!b) { const s = [Math.floor(best.k / 1000) - 50, Math.floor(best.k % 1000 / 4) - 50]; return { cost: best.c, pts: [[a.x, a.z], ...pts.reverse(), [s[0] * B, s[1] * B], [(s[0] + DIR[best.k % 4][0]) * B, (s[1] + DIR[best.k % 4][1]) * B]] }; }
  return { cost: best.c, pts: [[a.x, a.z], ...pts.reverse(), [best.q.x, best.q.z], [b.x, b.z]] };
}
// the corner points become a line with round corners, one sample a metre: [{ x, z, h, open }]. Corners between two streets are tight, those onto or off a built road wide
export function trace(pts, wide0 = 32) { // wide0: how wide the first corner may be
  const P = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.5), n = P.length, out = [], add = (x, z, h, open) => out.push({ x, z, h, open }); let [x, z] = P[0];
  const seg = (i) => { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz); return [dx / l, dz / l, l]; }; let used = 0;
  for (let i = 0; i < n - 1; i++) {
    const [dx, dz, l] = seg(i), h = Math.atan2(dx, dz), street = i > 0 && i < n - 2, city = (u, v) => Math.max(Math.abs(u), Math.abs(v)) < 1590; let t = 0, R = 0, a = 0; if (i < n - 2) { const [ex, ez, l2] = seg(i + 1); a = wrap(Math.atan2(ex, ez) - h); if (Math.abs(a) > 0.01) { R = i === 0 || i === n - 3 || !city(...P[i + 1]) ? (i === 0 ? wide0 : 32) : 15; const tn = Math.tan(Math.abs(a) / 2); R = Math.min(R, (l - used) * 0.92 / tn, l2 * 0.46 / tn); t = R * tn; } else a = 0; }
    const go = l - used - t, m = Math.max(1, Math.round(go)); for (let k = out.length ? 1 : 0; k <= m; k++) add(x + dx * go * k / m, z + dz * go * k / m, h, street && city(x + dx * go * k / m, z + dz * go * k / m)); x += dx * go; z += dz * go;
    if (a) { const L = Math.abs(a) * R, m2 = Math.max(2, Math.round(L)), s = Math.sign(a), cx = x + Math.cos(h) * R * s, cz = z - Math.sin(h) * R * s, wide = i === 0 || i === n - 3 || !city(...P[i + 1]); for (let k = 1; k <= m2; k++) { const q = h + a * k / m2; add(cx - Math.cos(q) * R * s, cz + Math.sin(q) * R * s, q, !wide && city(x, z)); } const e = out.at(-1); x = e.x; z = e.z; } used = t;
  }
  return out;
}
