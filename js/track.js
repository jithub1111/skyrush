// Track system: a track is a start pose plus a list of modular pieces.
// Pieces are "turtle" instructions (heading psi, pitch theta, roll phi) sampled every ~1 m.
// The sampled frames drive both the meshes and the physics surface queries.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noiseTex } from './citymats.js';

const V3 = THREE.Vector3;
const D2R = Math.PI / 180;
const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// [default, min, max, step]
export const PIECE_TYPES = {
  straight: { label: 'Straight', params: { len: [60, 5, 600, 5], bank: [0, -90, 90, 5] } },
  turn: { label: 'Turn', params: { angle: [90, -360, 360, 5], radius: [60, 12, 500, 2], bank: [15, 0, 85, 5] } },
  ramp: { label: 'Ramp (rise/fall)', params: { len: [120, 20, 800, 10], rise: [30, -250, 250, 1] } },
  incline: { label: 'Incline / kicker', params: { len: [30, 5, 200, 5], angle: [15, -70, 70, 1] } },
  loop: { label: 'Loop', params: { radius: [22, 10, 60, 1], side: [1, -1, 1, 2] } },
  spiral: { label: 'Spiral climb', params: { angle: [360, -1440, 1440, 15], radius: [55, 20, 250, 5], rise: [40, -300, 300, 5], bank: [20, 0, 70, 5] } },
  gap: { label: 'Jump gap', params: { len: [40, 5, 420, 1], rise: [-4, -140, 60, 1], pitch: [0, -30, 15, 1] } },
};
export const FLAG_LABELS = { pipe: 'Tube', walls: 'Side walls', boost: 'Boost pad' };

export function defaultPiece(type) {
  const p = { type };
  for (const [k, v] of Object.entries(PIECE_TYPES[type].params)) p[k] = v[0];
  return p;
}

function fwd(psi, th) { return new V3(Math.sin(psi) * Math.cos(th), Math.sin(th), Math.cos(psi) * Math.cos(th)); }
function baseRight(psi) { return new V3(-Math.cos(psi), 0, Math.sin(psi)); }
function upVec(psi, th, ph) {
  const u = new V3(-Math.sin(psi) * Math.sin(th), Math.cos(th), -Math.cos(psi) * Math.sin(th));
  return u.multiplyScalar(Math.cos(ph)).addScaledVector(baseRight(psi), Math.sin(ph));
}

// numeric rise of a pitch profile
function riseOf(L, thFn) {
  const n = Math.max(8, Math.ceil(L)); let r = 0;
  for (let j = 0; j < n; j++) r += Math.sin(thFn((j + 0.5) / n)) * (L / n);
  return r;
}
function solve(f, target, lo, hi) { // f monotonic increasing
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// Corners up in the air bank much harder than the number set (so the g-force pins you in);
// corners at street level keep their set banking so the road edge stays out of the ground.
const raisedBank = (bank, st) => (st.p.y > 3 && bank < 40 ? Math.min(40, (bank || 0) * 1.9) : (bank || 0));
// Build per-piece profile: returns {L, psi(u), th(u), ph(u), lat(u)}
function profile(pc, st, W) {
  const { psi: psi0, th: th0, ph: ph0 } = st;
  const easeRoll = (L, target, dist = 40) => (u) => lerp(ph0, target, sm(u * L / Math.min(dist, L * 0.5)));
  switch (pc.type) {
    case 'straight': {
      const L = pc.len;
      return { L, psi: () => psi0, th: () => th0, ph: easeRoll(L, (pc.bank || 0) * D2R) };
    }
    case 'turn': {
      const a = pc.angle * D2R, L = Math.max(4, Math.abs(a) * pc.radius);
      const b = -Math.sign(a) * raisedBank(pc.bank, st) * D2R, e = Math.min(0.4, 45 / L);
      return {
        L, psi: (u) => psi0 + a * (u - 0.4 * Math.sin(2 * Math.PI * u) / (2 * Math.PI)), th: () => th0, // curvature eases in and out (no sudden kink at the ends)
        ph: (u) => u < e ? lerp(ph0, b, sm(u / e)) : u > 1 - e ? lerp(b, 0, sm((u - 1 + e) / e)) : b,
      };
    }
    case 'ramp': {
      const L = pc.len;
      const thf = (pm) => (u) => th0 + pm * Math.sin(Math.PI * u);
      const pm = solve((m) => riseOf(L, thf(m)), pc.rise, -1.35, 1.35);
      return { L, psi: () => psi0, th: thf(pm), ph: easeRoll(L, 0) };
    }
    case 'incline': {
      const L = pc.len, A = pc.angle * D2R;
      return { L, psi: () => psi0, th: (u) => lerp(th0, A, sm(u)), ph: easeRoll(L, 0, 10) };
    }
    case 'loop': {
      const r = pc.radius, L = 2 * Math.PI * r, side = pc.side >= 0 ? 1 : -1;
      return { L, psi: () => psi0, th: (u) => th0 + 2 * Math.PI * u - 0.55 * Math.sin(2 * Math.PI * u), ph: easeRoll(L, 0, 8), lat: (u) => side * (W + 4) * sm(u) };
    }
    case 'spiral': {
      const a = pc.angle * D2R, Lh = Math.max(10, Math.abs(a) * pc.radius);
      const b = -Math.sign(a) * raisedBank(pc.bank, st) * D2R;
      const thf = (al) => (u) => u < 0.12 ? lerp(th0, al, sm(u / 0.12)) : u > 0.88 ? lerp(al, 0, sm((u - 0.88) / 0.12)) : al;
      const al = solve((x) => riseOf(Lh / Math.cos(x), thf(x)), pc.rise, -1.2, 1.2);
      const L = Lh / Math.cos(al);
      return {
        L, psi: (u) => psi0 + a * u, th: thf(al),
        ph: (u) => u < 0.15 ? lerp(ph0, b, sm(u / 0.15)) : u > 0.85 ? lerp(b, 0, sm((u - 0.85) / 0.15)) : b,
      };
    }
  }
  return null;
}

// The road leans over and comes up again gently: roll and height are spread over some 45 m to both sides of where a corner begins and ends, so nobody is
// thrown about there. What must stay exact (loops, tubes, jumps, roads on the hills) keeps its values, and the reach shrinks towards it.
const EASE = 45, soft = (pc) => !pc.pipe && (pc.type === 'turn' || pc.type === 'straight' || pc.type === 'spiral' || pc.type === 'ramp' || pc.type === 'incline');
function stretches(samples, track, closed) { // runs of samples that may be changed: [[index, ...], ...]; on a circuit the last one goes on into the first
  const out = []; let run = null; samples.forEach((s, i) => { if (!soft(track.pieces[s.piece])) { run = null; return; } if (!run || s.brk) out.push(run = []); run.push(i); });
  if (closed && out.length > 1 && out[0][0] === 0 && out.at(-1).at(-1) === samples.length - 1) out[0] = [...out.pop(), ...out[0]]; else if (closed && out.length === 1 && out[0].length === samples.length) out[0].ring = true; return out;
}
function spread(run, a, w, most) { // the mean over w samples to both sides, or with `most` the highest value there
  const n = run.length, v = run.map((i) => a[i]), at = (k) => v[run.ring ? ((k % n) + n) % n : k], sum = [0]; if (!most) for (let k = 0; k < (run.ring ? 3 * n : n); k++) sum.push(sum[k] + (run.ring ? v[k % n] : v[k]));
  run.forEach((i, k) => { const h = run.ring ? Math.min(w, n - 1 >> 1) : Math.min(w, k, n - 1 - k); if (most) { let m = -1e9; for (let j = k - h; j <= k + h; j += 3) m = Math.max(m, at(j)); a[i] = Math.max(m, at(k + h)); } else { const o = run.ring ? k + n : k; a[i] = (sum[o + h + 1] - sum[o - h]) / (2 * h + 1); } });
}
// runoff: a road that simply ends at the finish gets 220 m more to slow down on
// lead: pieces of road that bring you to the start line, own: where the road after the finish begins (free roam)
export function buildPath(track, { runoff = false, own = track.pieces.length, lead = 0 } = {}) {
  if (runoff && track.tail) return buildPath({ ...track, pieces: [...track.pieces, track.tail] }, { own: track.pieces.length });
  if (runoff) { const p = buildPath(track); return p.closed || p.samples.length < 20 ? p : buildPath({ ...track, pieces: [...track.pieces, { type: 'straight', len: 220, bank: 0, walls: true }] }, { own: track.pieces.length }); }
  const W = track.width || 14, PR = W * 0.55;
  const s0 = track.start || { pos: [0, 0.3, 0], heading: 0 };
  const st = { p: new V3(...s0.pos), psi: (s0.heading || 0) * D2R, th: 0, ph: 0 };
  const samples = [], pieceStart = [], pieceRange = [];
  let brk = true, dist = 0;
  const push = (p, psi, th, ph, pc, k, half) => {
    samples.push({ p: p.clone(), psi, th, ph, up0: upVec(psi, th, ph), pipe: !!pc?.pipe, walls: !!pc?.walls, boost: false, piece: k, dist, half, brk });
    brk = false;
  };
  track.pieces.forEach((pc, k) => {
    pieceStart[k] = { p: st.p.clone(), psi: st.psi, th: st.th, ph: st.ph, idx: samples.length };
    if (pc.type === 'gap') {
      const f = fwd(st.psi, 0);
      st.p.addScaledVector(f, pc.len).y += pc.rise; st.th = (pc.pitch || 0) * D2R; st.ph = 0; brk = true; // a landing can slope down with the flight of the car, like a ski jump
      dist += pc.len; pieceRange[k] = [samples.length, samples.length]; return;
    }
    if (pc.type === 'route') { // a road through given points: [{ x, z, h }], a metre or so apart, that ends y1 high
      const P = pc.pts, n = P.length, a = samples.length, D = [0]; for (let i = 1; i < n; i++) D[i] = D[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); const y0 = st.p.y, L = D[n - 1], dy = pc.y1 - y0, y = (d) => y0 + dy * sm(d / L); if (P[0].y != null) { if (brk) push(st.p, P[0].h, 0, -(P[0].b || 0), pc, k, 0.5); for (let i = 1; i < n; i++) { const q = P[i]; st.p.set(q.x, q.y, q.z); dist += D[i] - D[i - 1]; push(st.p, q.h, Math.atan((q.y - P[i - 1].y) / Math.max(0.1, D[i] - D[i - 1])), -(q.b || 0), pc, k, (D[i] - D[i - 1]) / 2 + 0.02); } st.psi = P[n - 1].h; st.th = st.ph = 0; pieceRange[k] = [a, samples.length - 1]; return; } /* lies on the hills, each point with its own height */ if (brk) push(st.p, st.psi, st.th, st.ph, pc, k, 0.5);
      for (let i = 1; i < n; i++) { st.p.set(P[i].x, y(D[i]), P[i].z); dist += D[i] - D[i - 1]; push(st.p, P[i].h, Math.atan((y(D[i] + 0.5) - y(D[i] - 0.5))), lerp(st.ph, 0, Math.min(1, D[i] / 30)), pc, k, (D[i] - D[i - 1]) / 2 + 0.02); }
      st.psi = P[n - 1].h; st.th = st.ph = 0; pieceRange[k] = [a, samples.length - 1]; return;
    }
    const pr = profile(pc, st, W); if (!pr) return;
    const n = Math.max(2, Math.ceil(pr.L / 1.0)), ds = pr.L / n;
    const startIdx = samples.length;
    if (brk) push(st.p, st.psi, st.th, st.ph, pc, k, ds / 2);
    const R0 = baseRight(st.psi);
    let prevLat = 0;
    for (let j = 1; j <= n; j++) {
      const um = (j - 0.5) / n, u = j / n;
      st.p.addScaledVector(fwd(pr.psi(um), pr.th(um)), ds);
      if (pr.lat) { const l = pr.lat(u); st.p.addScaledVector(R0, l - prevLat); prevLat = l; }
      dist += ds;
      push(st.p, pr.psi(u), pr.th(u), pr.ph(u), pc, k, ds / 2);
      if (pc.boost && j * ds < 14) samples[samples.length - 1].boost = true;
    }
    st.psi = pr.psi(1); st.th = pr.th(1); st.ph = pr.ph(1);
    if (pc.type === 'loop') st.th = Math.atan2(Math.sin(st.th), Math.cos(st.th));
    pieceRange[k] = [startIdx, samples.length - 1];
  });
  // guard rails: raised sharp corners get them automatically (unless the piece already has walls or is a tube)
  track.pieces.forEach((pc, k) => {
    const r = pieceRange[k];
    if (!r || pc.pipe || pc.walls || !(pc.type === 'turn' || pc.type === 'spiral') || Math.abs(pc.angle) < 30 || pc.radius > 160) return;
    for (let i = Math.max(0, r[0] - 15); i <= Math.min(samples.length - 1, r[1] + 15); i++) {
      const s = samples[i]; if (!s.pipe && !s.walls && s.p.y > 2.5) s.rail = true;
    }
  });
  // frames
  const frames = () => { for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const a = (i > 0 && !s.brk) ? samples[i - 1] : s;
    const b = (i + 1 < samples.length && !samples[i + 1].brk) ? samples[i + 1] : s;
    const T = b.p.clone().sub(a.p);
    if (T.lengthSq() < 1e-6) T.copy(fwd(s.psi, s.th)); T.normalize();
    const U = s.up0.clone().addScaledVector(T, -s.up0.dot(T)).normalize();
    s.T = T; s.U = U; s.R = new V3().crossVectors(T, U);
  } };
  const last0 = samples.length - 1, ring = own === track.pieces.length && last0 > 9 && samples[last0].p.distanceTo(samples[0].p) < 6, runs = stretches(samples, track, ring);
  { const ph = samples.map((s) => s.ph); for (const r of runs) { spread(r, ph, EASE >> 1); spread(r, ph, EASE >> 1); } samples.forEach((s, i) => { if (ph[i] !== s.ph) { s.ph = ph[i]; s.up0 = upVec(s.psi, s.th, s.ph); } }); }
  frames();
  { const up = samples.map((s) => (s.pipe || s.p.y > 8 ? 0 : Math.max(0, 0.12 - s.p.y + Math.abs(s.R.y) * (W / 2 + 0.2)))); if (up.some((u) => u > 0.01)) { for (const r of runs) { spread(r, up, EASE, true); spread(r, up, EASE >> 1); spread(r, up, EASE >> 1); } samples.forEach((s, i) => { if (soft(track.pieces[s.piece])) s.p.y += up[i]; }); frames(); } }
  // banked corners near street level: lift the road so its low edge stays above the city ground
  let lifted = false;
  for (const s of samples) {
    if (s.pipe || s.p.y > 8) continue;
    const low = s.p.y - Math.abs(s.R.y) * (W / 2 + 0.2);
    if (low < 0.12) { s.p.y += 0.12 - low; lifted = true; }
  }
  if (lifted) frames();
  // the way out of a track: a high curved wall on the outside of its bends leads round to the street, straight from the finish line on
  track.pieces.forEach((pc, k) => {
    if (!pc.sweep) return; const [r0, r1] = pieceRange[k], turn = (i) => { const a = samples[Math.max(r0, i - 3)], b = samples[Math.min(r1, i + 3)]; return wrap(b.psi - a.psi) / Math.max(0.5, b.dist - a.dist); }, free = (i) => pc.pts[Math.min(pc.pts.length - 1, i - r0 + 1)]?.open; let first = true;
    for (let i = r0; i <= r1; i++) { const c = turn(i); if (Math.abs(c) < 0.004 || free(i)) continue; let e = i; while (e < r1 && Math.sign(turn(e + 1)) === Math.sign(c) && Math.abs(turn(e + 1)) > 0.004 && !free(e + 1)) e++; if (samples[e].dist - samples[i].dist > 6) { const out = c > 0 ? 1 : 2, a = first ? r0 : Math.max(r0, i - 34); for (let j = a; j <= Math.min(r1, e + 3); j++) if (!free(j)) samples[j].sweep = out; for (let j = a; j < i - 8; j++) samples[j].rail = true; first = false; } i = e; }
  });
  // checkpoints: piece starts spaced >= 140 m, never in loops/gaps
  const cps = []; let lastD = lead ? samples[pieceRange[lead][0]].dist : 0;
  if (track.west) { const e = pieceRange[0][1], bend = (i) => samples[Math.max(0, i - 12)].T.dot(samples[Math.min(e, i + 12)].T); // a race over the streets is one long piece: a gate every 300 m or so, where the road is straightest
    for (let i = 300; i < e - 150; i = cps.at(-1) + 300) { let b = i; for (let j = i - 40; j <= i + 40; j += 5) if (bend(j) > bend(b) + 1e-4) b = j; cps.push(b); } }
  track.pieces.forEach((pc, k) => {
    const r = pieceRange[k]; if (!r || pc.type === 'gap' || pc.type === 'loop' || k <= lead || k >= own) return;
    const s = samples[r[0]]; if (!s) return;
    if (track.float) { let q = r[0] + 1; while (q < samples.length && !samples[q].brk) q++; let a = r[0]; while (a > 0 && !samples[a].brk) a--; // giant jumps: a run-up after a respawn, and no gate where cars come down, up to 300 m past the edge
      const fits = (i) => q >= samples.length || samples[q - 1].dist - samples[i].dist >= 150, far = a + 350; if (samples[a].brk && r[0] <= far && far < r[1] && fits(far)) { cps.push(far); lastD = samples[far].dist; return; } if (!fits(r[0]) || samples[a].brk && r[0] < far) return; }
    if (s.dist - lastD >= 140) { cps.push(r[0]); lastD = s.dist; }
    if (r[1] - r[0] > 320 && !s.pipe) for (let i = r[0] + 60; i < r[1] - 60; i++) if (samples[i].dist - lastD >= 260) { cps.push(i); lastD = samples[i].dist; } // long pieces get their own
  });
  const last = pieceRange[own - 1]?.[1] ?? samples.length - 1;
  const closed = own === track.pieces.length && samples.length > 10 && samples[last].p.distanceTo(samples[0].p) < 6 && samples[last].T.dot(samples[0].T) > 0.95;
  if (cps.length && (samples[last]?.dist || 0) - samples[cps[cps.length - 1]].dist < 60) cps.pop();
  const path = { track, two: !!track.two, W, PR, samples, pieceStart, pieceRange, cps, start: lead ? pieceRange[lead][0] + 2 : 0, finish: closed ? 0 : Math.max(0, last - 2), closed, length: dist };
  buildHash(path);
  return path;
}

// ---------- spatial hash ----------
const CELL = 16;
const key = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;
function buildHash(path) {
  const h = new Map();
  path.samples.forEach((s, i) => {
    const cx = Math.floor(s.p.x / CELL), cy = Math.floor(s.p.y / CELL), cz = Math.floor(s.p.z / CELL);
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const k = key(cx + x, cy + y, cz + z); let a = h.get(k); if (!a) h.set(k, a = []); a.push(i);
    }
  });
  path.hash = h;
}
const EMPTY = [];
export function nearby(path, p) {
  return path.hash.get(key(Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL))) || EMPTY;
}

const _d = new V3(), _h = new V3(), _c = new V3(), _q = new V3(), _r = new V3();
// Ray from A along unit dir. Returns {t, n, s} for closest hit within [ -0.3, maxT ].
export function raycastTrack(path, A, dir, maxT, out) {
  const list = nearby(path, A), W2 = path.W / 2 + 0.25, PR = path.PR;
  let best = maxT, hit = null;
  for (let k = 0; k < list.length; k++) {
    const s = path.samples[list[k]];
    _d.subVectors(A, s.p);
    if (!s.pipe) {
      const den = dir.dot(s.U); if (den > -0.25) continue;
      const t = -_d.dot(s.U) / den; if (t < -0.35 || t > best) continue;
      _h.copy(_d).addScaledVector(dir, t);
      if (Math.abs(_h.dot(s.T)) > s.half + 0.03 || Math.abs(_h.dot(s.R)) > W2) continue;
      best = t; hit = s; out.n.copy(s.U);
    } else {
      _c.copy(_d).addScaledVector(s.U, -PR); // A relative to axis
      _c.addScaledVector(s.T, -_c.dot(s.T));
      _q.copy(dir).addScaledVector(s.T, -dir.dot(s.T));
      const a = _q.lengthSq(); if (a < 1e-4) continue;
      const outside = _c.lengthSq() > PR * PR, R2 = outside ? PR + 0.25 : PR; // outside: drive on the tube's roof
      const b = 2 * _c.dot(_q), c = _c.lengthSq() - R2 * R2;
      const disc = b * b - 4 * a * c; if (disc < 0) continue;
      const t = (-b + (outside ? -1 : 1) * Math.sqrt(disc)) / (2 * a); if (t < -0.35 || t > best) continue;
      _h.copy(_d).addScaledVector(dir, t);
      if (Math.abs(_h.dot(s.T)) > s.half + 0.03) continue;
      _r.copy(_c).addScaledVector(_q, t).normalize(); if (!outside) _r.negate();
      if (_r.dot(dir) > -0.25) continue;
      best = t; hit = s; out.n.copy(_r);
    }
  }
  if (!hit) return false;
  out.t = best; out.s = hit; return true;
}

// Penetration contacts for a chassis point
export function trackContacts(path, P, cb, C = P) {
  const list = nearby(path, P), W2 = path.W / 2, PR = path.PR;
  for (let k = 0; k < list.length; k++) {
    const s = path.samples[list[k]];
    _d.subVectors(P, s.p);
    const a = _d.dot(s.T); if (Math.abs(a) > s.half + 0.03) continue;
    if (!s.pipe) {
      const lat = _d.dot(s.R), h = _d.dot(s.U);
      if (Math.abs(lat) <= W2 + 0.2 && h < 0.02 && h > -1.0) cb(s.U, 0.02 - h, s);
      if (s.sweep && (lat > 0 ? 1 : 2) === s.sweep && Math.abs(lat) > W2 - 0.45 && Math.abs(lat) < W2 + 1.6 && h > -0.3 && h < 3.6) { _r.copy(s.R).multiplyScalar(-Math.sign(lat)); cb(_r, Math.abs(lat) - (W2 - 0.45), s); }
      else if ((s.walls || s.rail) && Math.abs(lat) > W2 - 0.45 && Math.abs(lat) < W2 + 0.6 && h > -0.3 && h < 1.3) {
        _r.copy(s.R).multiplyScalar(-Math.sign(lat)); cb(_r, Math.abs(lat) - (W2 - 0.45), s);
      }
    } else {
      _c.copy(_d).addScaledVector(s.U, -PR); _c.addScaledVector(s.T, -_c.dot(s.T));
      const r = _c.length();
      _q.subVectors(C, s.p).addScaledVector(s.U, -PR); _q.addScaledVector(s.T, -_q.dot(s.T));
      if (_q.lengthSq() < PR * PR) { if (r > PR - 0.02 && r < PR + 1.5) { _r.copy(_c).multiplyScalar(-1 / r); cb(_r, r - PR + 0.02, s); } }
      else if (r < PR + 0.27 && r > PR - 1.2) { _r.copy(_c).multiplyScalar(1 / r); cb(_r, PR + 0.27 - r, s); }
    }
  }
}

// nearest sample index (for progress / respawn)
export function nearestSample(path, P) {
  const list = nearby(path, P); let bi = -1, bd = 1e9;
  for (const i of list) { const d = path.samples[i].p.distanceToSquared(P); if (d < bd) { bd = d; bi = i; } }
  return bi;
}

// ---------- meshes ----------
// Track surfaces are drawn in metres (u = metres across, v = metres along), so asphalt grain, paint, joints and wear
// keep their real size at any track width. The asphalt grain is a scan ("Asphalt Texture 3D scan" by grafi, CC BY 4.0).
export const HALF_W = { value: new Float32Array([7]) };
// painted lanes: two-way traffic or not, lanes each way, metres from the edge to the outer line, metres per lane
export const LANES = { value: new Float32Array([0, 3, 0.95, 4]) };
export function laneSet(path) {
  const h = path.W / 2, two = !!path.two, edge = h > 12 ? 2.1 : 0.95; if (!two) { const n = h >= 8.5 ? 4 : 3, w = h >= 8.5 ? 4.2 : 4.5; return { two, per: 3, edge, w: h / 1.5, at: Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * w) }; }
  const per = Math.max(1, Math.round((h - edge) / 3.9)), w = (h - edge) / per, at = []; for (let k = 0; k < per; k++) at.push((k + 0.5) * w, -(k + 0.5) * w); return { two, per, edge, w, at };
}
export const useLanes = (path) => { HALF_W.value[0] = path.W / 2; markLanes(path); };
export function markLanes(path) { const L = laneSet(path); LANES.value.set([L.two ? 1 : 0, L.per, L.edge, L.w]); return L; }
let ASPH = null, ASPHN = null;
export function asphaltTex() {
  if (!ASPH) { const L = new THREE.TextureLoader(), f = (u) => { const t = L.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }; ASPH = f('./textures/asphalt_tile.jpg'); ASPHN = f('./textures/asphalt2_n.jpg'); }
  return ASPH;
}
function surface(o, code, uniforms = {}) { // standard material whose colour, roughness, metalness, glow and bumps come from `code`
  const m = new THREE.MeshStandardMaterial(o); m.defines.USE_UV = 1; const nz = noiseTex(), as = asphaltTex();
  m.customProgramCacheKey = () => code.length + code.slice(0, 60);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNoise: { value: nz }, uAsph: { value: as }, uAsN: { value: ASPHN }, uHW: HALF_W, uLn: LANES }, uniforms);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNoise, uAsph, uAsN; uniform float uHW; uniform vec4 uLn; float sR, sM, sW, sA = 1.0; vec3 sE; vec2 sN; ${Object.entries(uniforms).map(([k, u]) => `uniform ${u.value.isTexture ? 'sampler2D' : 'vec3'} ${k};`).join('')}
      float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
      float bx(float x, float a, float b, float w) { return clamp((x - a) / w + 0.5, 0.0, 1.0) - clamp((x - b) / w + 0.5, 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `{ vec2 p = vUv; vec2 w = max(fwidth(p), vec2(0.0015)); vec3 c = vec3(0.5); sR = 0.6; sM = 0.0; sE = vec3(0.0); sN = vec2(0.0); sW = 0.0; float night = uFogP.z;
        vec4 n0 = texture2D(uNoise, p / 2.3), n1 = texture2D(uNoise, p / 19.0 + 0.3), n2 = texture2D(uNoise, p / vec2(41.0, 230.0) + 0.6);
        ${code}
        diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); vec2 ux = dFdx(vUv), uy = dFdy(vUv); float dt = ux.x * uy.y - ux.y * uy.x; if (abs(dt) > 1e-9) { vec3 tu = normalize((dx * uy.y - dy * ux.y) * sign(dt)), tv = normalize((dy * ux.x - dx * uy.x) * sign(dt)); normal = normalize(normal + tu * sN.x + tv * sN.y); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += sE;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= sA; reflectedLight.indirectSpecular *= sA;') // the pores between the stones see little sky
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 1.0 - 0.95 * sW;'); // alpha carries "how wet" to the reflection pass
  };
  return m;
}
const ROAD = `
  float x = p.x, ax = abs(x), d = uHW - ax; vec3 g = texture2D(uAsph, p / 1.25).rgb, gb = texture2D(uAsph, p / 5.3 + 0.21).rgb; float gl = dot(g, vec3(0.333)), px = max(w.x, w.y * 0.35);
  c = vec3(0.108, 0.108, 0.110) * mix(gl * gl * 10.5 + 0.12, 1.0, clamp(w.y * 3.0, 0.0, 0.75)) * (0.78 + 0.44 * n1.g) * (0.85 + 0.6 * (dot(gb, vec3(0.333)) - 0.32));
  c *= mix(1.0, 1.28, (1.0 - uFx.x) * (1.0 - night)) * mix(1.0, 0.72 + 0.9 * gl, clamp(0.03 / px, 0.0, 1.0)); // sun-bleached when dry, every stone in the surface picked out up close
  float wob = (n2.b - 0.5) * 3.4; // rubbered-in line that wanders across the lanes
  float rx = uLn.x > 0.5 ? ax - uLn.w * 0.5 - wob * 0.3 : x - wob; float r1 = exp(-pow((rx - 0.85) / 0.36, 2.0)) + exp(-pow((rx + 0.85) / 0.36, 2.0)); float rub = r1 * (0.35 + 0.65 * n2.g); c *= 1.0 - 0.52 * clamp(rub, 0.0, 1.0);
  float pid = floor(p.y / 37.0), ph = h11(pid * 3.1); float patchy = step(0.55, ph) * bx(fract(p.y / 37.0) * 37.0, 6.0, 9.0 + 14.0 * h11(pid * 7.7), w.y) * bx(x, -uHW + 14.0 * h11(pid * 5.3) - 2.0, -uHW + 14.0 * h11(pid * 5.3) + 2.6, w.x); c *= 1.0 - 0.28 * patchy; // repairs
  float seam = 1.0 - clamp((abs(fract(p.y / 48.0) - 0.5) * 48.0 - 0.02) / w.y, 0.0, 1.0); c *= 1.0 - 0.5 * seam;
  c *= 1.0 - 0.5 * (1.0 - n1.a) * step(0.5, n2.r) * clamp(0.12 / px, 0.0, 1.0);
  float wear = smoothstep(0.18, 0.55, n1.g * 0.55 + n0.g * 0.45 + 0.05) * (0.72 + 0.28 * gl * 2.6) * (1.0 - 0.55 * clamp(rub, 0.0, 1.0));
  float dash = bx(fract(p.y / 9.0) * 9.0, 0.0, 3.4, w.y), ln = bx(d, uLn.z, uLn.z + 0.14, w.x), yl = 0.0;
  if (uLn.x > 0.5) { float k = floor(ax / uLn.w + 0.5); ln += bx(abs(ax - k * uLn.w), -1.0, 0.065, w.x) * step(0.5, k) * step(k, uLn.y - 0.5) * dash; yl = bx(ax, 0.10, 0.26, w.x); } // two-way: a double yellow line down the middle
  else ln += bx(ax, uHW / 3.0 - 0.06, uHW / 3.0 + 0.06, w.x) * dash;
  c = mix(c, vec3(0.60, 0.60, 0.58), clamp(ln, 0.0, 1.0) * wear * 0.92); c = mix(c, vec3(0.86, 0.47, 0.012), clamp(yl, 0.0, 1.0) * (0.35 + 0.65 * wear));
  c *= 1.0 - 0.35 * smoothstep(1.1, 0.0, d) * (0.5 + n1.b); // dust and marbles off line
  c = mix(c, vec3(0.13, 0.12, 0.105), smoothstep(1.6, 0.4, d) * 0.35 * n0.g);
  sR = 0.80 - 0.26 * clamp(rub, 0.0, 1.0) - 0.10 * patchy + 0.12 * (gl - 0.32); sN = (n0.rg - 0.5) * 0.10 * clamp(0.03 / px, 0.0, 1.0) + (texture2D(uAsN, p / 1.9).rg * 2.0 - 1.0) * 1.5 * clamp(0.022 / px, 0.0, 1.0); // the scan's own normal map, grain by grain
  sN += (vec2(n1.g, n1.b) - 0.5) * 0.07; // long, shallow waves in the surface
  sR += 0.16 * (n0.g - 0.5) + 0.14 * (n1.b - 0.5); // polished and dusty patches
  sN.y += 0.5 * seam * sign(fract(p.y / 48.0) - 0.5) * clamp(0.04 / w.y, 0.0, 1.0);
  { float slope = r1 > 0.02 ? (exp(-pow((rx - 0.85) / 0.36, 2.0)) * (rx - 0.85) + exp(-pow((rx + 0.85) / 0.36, 2.0)) * (rx + 0.85)) : 0.0; sN.x += slope * 0.34 * (uLn.x > 0.5 ? sign(x) : 1.0); // the lines where everybody drives are worn a little deeper, so low light rolls through them
    float pore = smoothstep(0.34, 0.12, gl) * clamp(0.03 / px, 0.0, 1.0); sA = 1.0 - 0.55 * pore - 0.18 * clamp(seam, 0.0, 1.0); }
  if (uFx.x > 0.01) { float lie = n1.b * 0.55 + n2.g * 0.45 + 0.045 * r1, pud = smoothstep(0.48, 0.60, lie), rim = smoothstep(0.40, 0.48, lie) * (1.0 - pud); float W = uFx.x; c *= 1.0 - 0.14 * rim * W; sR -= 0.10 * rim * W; c *= 1.0 - W * (0.42 + 0.22 * pud);
    sR = mix(sR, mix(0.30, 0.05, pud), W); sN *= 1.0 - 0.9 * pud * W; sW = W * mix(0.42, 1.0, pud); }
  if (night > 0.05) { float pool = 0.35 + 0.65 * exp(-pow((fract(p.y / 24.0) - 0.5) * 24.0 / 7.5, 2.0)); sE = c * night * (vec3(1.0, 0.86, 0.72) * (1.5 - 0.7 * uFx.x) * pool * (0.45 + 0.55 * exp(-d * 0.22)) + uB * 2.2 * exp(-d * 1.1)); } // rail lights`;
const KERB = `
  float k = step(0.5, fract(p.y / 2.0)); vec3 a = mix(uA, vec3(0.78), k); c = a * (0.62 + 0.5 * n1.g) * (0.82 + 0.3 * n0.r); float e = min(fract(p.y), 1.0 - fract(p.y)); c *= 1.0 - 0.55 * (1.0 - clamp(e / max(w.y, 0.015), 0.0, 1.0));
  float ty = smoothstep(0.45, 0.75, n1.b * 0.5 + texture2D(uNoise, p / vec2(1.3, 9.0)).g * 0.5); c = mix(c, vec3(0.035), ty * 0.62); sR = 0.44 + 0.30 * n0.g + 0.2 * (n1.g - 0.5); sN = vec2(0.0, sin(p.y * 12.566) * 0.12 * clamp(0.1 / w.y, 0.0, 1.0)) + (n0.rg - 0.5) * 0.22 * clamp(0.03 / max(w.x, w.y), 0.0, 1.0);`;
const WALL = `
  float left = step(5.0, p.x), u = p.x - left * 10.0; vec2 q; float hw = max(fwidth(u) * 3.6, 0.004);
  if (u < 0.3) { float h = u / 0.3 * 1.1; float seg = floor(p.y / 8.0), sy = fract(p.y / 8.0) * 8.0; float id = h11(seg * 1.7 + left * 41.0);
    float jy = min(fract(p.y / 4.0), 1.0 - fract(p.y / 4.0)) * 4.0;
    vec3 base = mix(vec3(0.66, 0.67, 0.68), uA * 0.9, step(0.62, id)); c = base;
    float ad = step(id, 0.5) * bx(h, 0.17, 0.83, hw) * bx(sy, 0.12, 7.88, w.y); float t = sy / 8.0; if (left < 0.5) t = 1.0 - t; vec2 auv = vec2(t, (floor(id * 16.0) + clamp((h - 0.17) / 0.66, 0.02, 0.98)) / 8.0);
    c = mix(c, textureGrad(uAds, auv, vec2(dFdx(p.y) / 8.0, dFdx(h) / 5.3), vec2(dFdy(p.y) / 8.0, dFdy(h) / 5.3)).rgb, ad);
    c *= 0.78 + 0.36 * n1.g; c = mix(c, vec3(0.05), bx(h, -1.0, 0.13, hw) * 0.9);
    c *= 1.0 - 0.75 * (1.0 - clamp((jy - 0.012) / max(w.y, 0.004), 0.0, 1.0)); // panel joints
    float sc = smoothstep(0.62, 0.8, texture2D(uNoise, vec2(p.y / 13.0, h / 0.9 + seg * 0.13)).g) * bx(h, 0.2, 0.72, 0.2); c = mix(c, vec3(0.045), sc * 0.55); // tyre scuffs
    c = mix(c, vec3(0.42, 0.40, 0.36), smoothstep(0.35, 0.1, h) * 0.35 * n0.g);
    float led = bx(h, 0.925, 0.985, hw); c = mix(c, uB, led); sE = uB * led * mix(0.55, 4.0, smoothstep(0.0, 0.8, night)); float cap = bx(h, 1.0, 2.0, hw); c = mix(c, vec3(0.5), cap); sM = cap * 0.9; sR = mix(0.34 + 0.24 * n1.g + 0.3 * sc, 0.32, cap); float nk = clamp(0.03 / max(w.y, hw * 0.3), 0.0, 1.0); sN = (texture2D(uNoise, vec2(p.y, h * 1.1) / 1.7).rg - 0.5) * 0.18 * nk * (1.0 - led); sN.y += 0.45 * nk * sign(fract(p.y / 4.0 + 0.5) - 0.5) * (1.0 - clamp((jy - 0.03) / max(w.y, 0.01), 0.0, 1.0)); // cast concrete with bevelled joints
  } else if (u < 0.6) { c = vec3(0.46, 0.47, 0.48) * (0.75 + 0.4 * n1.g); sM = 0.9; sR = 0.36 + 0.2 * n0.g; float bolt = length(vec2((u - 0.45) * 1.33, (fract(p.y / 2.0) - 0.5) * 2.0)); c *= 1.0 - 0.6 * bx(bolt, 0.012, 0.03, 0.006 + w.y); }
  else { float h = 1.0 - (u - 0.6) / 0.4; c = vec3(0.17, 0.18, 0.19) * (0.7 + 0.5 * n1.g); float rib = smoothstep(0.12, 0.0, abs(fract(p.y / 2.0) - 0.5) * 2.0 - 0.06); c *= 1.0 + 0.5 * rib; c = mix(c, uA * 0.7, bx(h, 0.72, 0.9, 0.02)); sM = 0.5; sR = 0.5; }`;
const SIDE = `
  float led = bx(p.x, 0.42, 0.54, 0.02); float fl = 1.0 - bx(p.x, 0.1, 0.9, 0.03); c = mix(vec3(0.15, 0.155, 0.165), vec3(0.26, 0.27, 0.28), fl) * (0.68 + 0.55 * n1.g); float rib = 1.0 - smoothstep(0.05, 0.09, abs(fract(p.y / 2.5) - 0.5) * 2.5); c *= 1.0 + 0.6 * rib;
  float rust = smoothstep(0.66, 0.85, n1.b * 0.5 + n0.g * 0.5); c = mix(c, vec3(0.16, 0.07, 0.03), rust * 0.5); c = mix(c, uB, led); sE = uB * led * mix(0.3, 3.0, smoothstep(0.0, 0.8, night)); sM = 0.55 * (1.0 - led) * (1.0 - rust); sR = 0.45 + 0.25 * n1.g;`;
const UNDER = `
  c = vec3(0.19, 0.195, 0.2) * (0.62 + 0.6 * n1.g); float r1 = abs(fract(p.y / 1.25) - 0.5) * 1.25; c *= 0.72 + 0.4 * smoothstep(0.0, 0.12, r1); float rust = smoothstep(0.6, 0.85, n1.b * 0.6 + n0.b * 0.4); c = mix(c, vec3(0.13, 0.06, 0.03), rust * 0.6); sM = 0.4; sR = 0.6;`;
function adsTex() { // invented sponsors
  const A = [['VOLTA', '#101820', '#e8ff3a', 'ENERGY'], ['APEX', '#c4161c', '#ffffff', 'TYRES'], ['NORDLYS', '#f2f4f5', '#0b3a66', 'WATCHES'], ['SKYRUSH', '#ff6a1f', '#120a05', 'RACE SERIES'], ['Torque & Co', '#0c3b2e', '#f4e9cf', 'MOTOR OIL'], ['HELIX', '#1c1f8a', '#ffffff', 'BRAKES'], ['PIXELFORGE', '#0b0b0d', '#5ce1ff', 'STUDIOS'], ['REDLINE', '#ffffff', '#c4161c', 'FUELS']];
  return canvasTex(2048, 1376, (g, w, h) => { const H = h / 8; A.forEach(([t, bg, fg, s], i) => { const y = h - (i + 1) * H; g.fillStyle = bg; g.fillRect(0, y, w, H + 1); g.fillStyle = fg; g.fillRect(0, y + H * 0.86, w, H * 0.035);
    for (const x0 of [w * 0.03, w * 0.53]) { g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `italic 900 ${H * 0.6}px "Arial Black", Arial, sans-serif`; const k = Math.min(1, w * 0.29 / g.measureText(t).width); g.save(); g.translate(x0, y + H * 0.45); g.scale(k, 1); g.fillText(t, 0, 0); g.restore(); g.font = `700 ${H * 0.2}px Arial, sans-serif`; g.fillText(s, x0 + w * 0.31, y + H * 0.45); } }); });
}
function canvasTex(w, h, draw, repeat = true, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
}
function ledPanel(text, color) { // dot-matrix race sign
  const t = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#050607'; g.fillRect(0, 0, w, h); g.fillStyle = color; g.font = '800 92px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 5, w * 0.92); g.fillStyle = 'rgba(0,0,0,.55)'; for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); }, false);
  return new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 2.4, roughness: 0.3 });
}
let MATS = null; const MCACHE = {}, SHARED = {};
export function trackMaterials(theme = {}) {
  const a = theme.a || '#ff4d2e', b = theme.b || '#1fb6ff';
  if (MCACHE[a + b]) return (MATS = MCACHE[a + b]);
  const CA = new THREE.Color(a), CB = new THREE.Color(b); { const h = {}; CA.getHSL(h); CA.setHSL(h.h, h.s * 0.82, Math.min(h.l, 0.4)); }
  for (const [k, dir] of [['signL', 1], ['signR', -1]]) if (!SHARED[k]) SHARED[k] = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#111317'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb000';
    for (let i = 0; i < 3; i++) { const cx = w * (0.22 + i * 0.28); g.beginPath(); g.moveTo(cx + dir * 30, 18); g.lineTo(cx - dir * 22, h / 2); g.lineTo(cx + dir * 30, h - 18); g.lineTo(cx + dir * 12, h - 18); g.lineTo(cx - dir * 40, h / 2); g.lineTo(cx + dir * 12, 18); g.fill(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  }, false);
  const tube = canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(30,44,70,0.5)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190,220,255,.42)'; g.lineWidth = 2;
    for (let y = 0; y < h + 30; y += 26) for (let x = ((y / 26) % 2) * 22; x < w + 44; x += 44) { g.beginPath(); for (let k = 0; k < 7; k++) { const t = (k / 6) * Math.PI * 2; g.lineTo(x + Math.cos(t) * 14, y + Math.sin(t) * 14); } g.stroke(); }
    g.fillStyle = 'rgba(20,24,32,.95)'; g.fillRect(0, h / 4 - 5, w, 10); g.fillRect(0, h * 0.75 - 5, w, 10); g.fillRect(w / 2 - 7, 0, 14, h); /* dark window frames */
    g.fillStyle = b; g.fillRect(0, 0, w, 14); g.fillRect(0, h / 2 - 3, w, 6); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
  });
  const tubeGlow = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, 14); g.fillRect(0, h / 2 - 3, w, 6); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h); });
  const chev = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#7ff9ff'; g.lineWidth = 14; g.lineCap = 'round';
    for (const y of [40, 88]) { g.beginPath(); g.moveTo(20, y + 20); g.lineTo(64, y - 18); g.lineTo(108, y + 20); g.stroke(); }
  });
  const railT = canvasTex(128, 128, (g, w, h) => { // x = height (0 bottom .. 1.15 m top), y = along the road (one post per 2.5 m)
    g.clearRect(0, 0, w, h);
    const X = (m) => (m / 1.15) * w;
    g.fillStyle = '#8d949b'; g.fillRect(0, 0, X(1.02), 12); // post
    g.fillStyle = '#c3c9cf'; g.fillRect(X(0.5), 0, X(0.24), h); // W-beam
    g.fillStyle = '#7b828a'; g.fillRect(X(0.6), 0, X(0.04), h);
    g.fillStyle = a; g.fillRect(X(0.9), 0, X(0.14), h); // top rail in the track colour
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X(1.0), 0, X(0.02), h);
    g.fillStyle = '#ffb000'; g.fillRect(X(0.66), 3, X(0.05), 6); // reflector
  });
  MATS = {
    rail: new THREE.MeshStandardMaterial({ map: railT, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.7, envMapIntensity: 1 }),
    road: surface({ envMapIntensity: 0.9 }, ROAD, { uB: { value: CB } }),
    kerb: surface({}, KERB, { uA: { value: CA } }),
    side: surface({}, SIDE, { uB: { value: CB } }),
    under: surface({}, UNDER),
    beam: new THREE.MeshStandardMaterial({ color: '#4b5056', roughness: 0.55, metalness: 0.5 }),
    wall: surface({}, WALL, { uA: { value: CA }, uB: { value: CB }, uAds: { value: SHARED.ads || (SHARED.ads = adsTex()) } }),
    glow: new THREE.MeshStandardMaterial({ color: '#000', emissive: b, emissiveIntensity: 2.2 }),
    tube: new THREE.MeshPhysicalMaterial({ map: tube, emissive: b, emissiveMap: tubeGlow, emissiveIntensity: 1.6, transparent: true, opacity: 0.6, side: THREE.DoubleSide, roughness: 0.06, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false, onBeforeCompile: glassEdge }),
    ring: new THREE.MeshStandardMaterial({ color: '#111', emissive: b, emissiveIntensity: 2.2 }),
    boost: new THREE.MeshBasicMaterial({ map: chev, transparent: true, color: '#ffffff', depthWrite: false, toneMapped: false }),
    cp: new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffb81c', emissiveIntensity: 1.4 }),
    cpNext: new THREE.MeshStandardMaterial({ color: '#111', emissive: '#19e07a', emissiveIntensity: 2 }),
    finish: new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { g.fillStyle = ((x + y) / 16) % 2 ? '#111' : '#fff'; g.fillRect(x, y, 16, 16); } }, false), side: THREE.DoubleSide, emissive: '#222' }),
    pCheck: ledPanel('CHECKPOINT', '#ffffff'), pFinish: ledPanel('SKYRUSH  FINISH', '#ff7a2a'),
    line: new THREE.MeshStandardMaterial({ map: canvasTex(512, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) { const v = 1 - Math.random() * 0.25; g.fillStyle = ((x + y) / 16) % 2 ? '#1a1a1b' : `rgb(${215 * v | 0},${215 * v | 0},${212 * v | 0})`; g.fillRect(x, y, 16, 16); } }, false), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    hi: new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }),
    lbeam: new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0.3 } }, // a shaft of light: bright core, soft edges, thinning out upwards
      vertexShader: 'varying float h; varying vec3 n, v; void main(){ h = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float k; varying float h; varying vec3 n, v; void main(){ float e = abs(dot(normalize(n), normalize(v))); float f = 1.0 - h; gl_FragColor = vec4(vec3(0.12, 1.0, 0.5) * k * e * e * e * f * f, 1.0); }' }),
    base: new THREE.MeshStandardMaterial({ color: '#1a1c20', emissive: b, emissiveIntensity: 1.6, roughness: 0.4 }),
    signL: new THREE.MeshStandardMaterial({ map: SHARED.signL, emissive: '#ffffff', emissiveMap: SHARED.signL, emissiveIntensity: 1.3, roughness: 0.5 }),
    signR: new THREE.MeshStandardMaterial({ map: SHARED.signR, emissive: '#ffffff', emissiveMap: SHARED.signR, emissiveIntensity: 1.3, roughness: 0.5 }),
  };
  return (MCACHE[a + b] = MATS);
}

// glass is clear when you look straight through it and mirror-like at a shallow angle
function glassEdge(sh) { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{ float gf = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); diffuseColor.a = min(1.0, diffuseColor.a * 0.8 + gf * 0.45); }\n#include <opaque_fragment>'); }

class GeoBuilder {
  constructor() { this.pos = []; this.uv = []; this.idx = []; }
  // strip between two polylines lists (rows of points), rows[i] = array of {p, u}
  grid(rows, vs, closeLoop = false) {
    const base = this.pos.length / 3, cols = rows[0].length;
    rows.forEach((row, i) => row.forEach((pt) => { this.pos.push(pt.p.x, pt.p.y, pt.p.z); this.uv.push(pt.u, vs[i]); }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < cols - 1; j++) {
      const a = base + i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      this.idx.push(a, b, c, b, d, c);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx); g.computeVertexNormals(); return g;
  }
}

function runsOf(path) { // consecutive sample index lists of the same kind
  const runs = []; let cur = null; const S = path.samples;
  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    if (s.brk || !cur || cur.pipe !== s.pipe || cur.walls !== s.walls || cur.rail !== !!s.rail || cur.sweep !== s.sweep) {
      cur = { pipe: s.pipe, walls: s.walls, rail: !!s.rail, sweep: s.sweep, idx: (!s.brk && i > 0) ? [i - 1, i] : [i] }; runs.push(cur);
    } else cur.idx.push(i);
  }
  return runs.filter((r) => r.idx.length > 1);
}

// Straight road needs few cross-sections: of the samples (one a metre) keeps those without which the road, its edges and its walls would be more than SLACK off.
const SLACK = 0.012;
function sparse(ss, W2, up) {
  const n = ss.length; if (n < 4) return ss; const L = [[-W2, 0], [W2, 0], [0, up]], P = L.map(([a, h]) => { const q = new Float64Array(n * 3); ss.forEach((s, i) => { q[i * 3] = s.p.x + s.R.x * a + s.U.x * h; q[i * 3 + 1] = s.p.y + s.R.y * a + s.U.y * h; q[i * 3 + 2] = s.p.z + s.R.z * a + s.U.z * h; }); return q; });
  const fits = (i, j) => { const U = ss[i].U, V = ss[j].U; if (U.dot(V) < 0.9998) return false; for (let k = i + 1; k < j; k++) { const t = (k - i) / (j - i); for (const q of P) { const x = q[i * 3] + (q[j * 3] - q[i * 3]) * t - q[k * 3], y = q[i * 3 + 1] + (q[j * 3 + 1] - q[i * 3 + 1]) * t - q[k * 3 + 1], z = q[i * 3 + 2] + (q[j * 3 + 2] - q[i * 3 + 2]) * t - q[k * 3 + 2]; if (x * x + y * y + z * z > SLACK * SLACK) return false; } } return true; };
  const out = [ss[0]]; let i = 0; while (i < n - 1) { let j = i + 1; for (const d of [2, 3, 4, 6, 8, 12, 16, 24, 32]) { if (i + d > n - 1 || !fits(i, i + d)) break; j = i + d; } out.push(ss[j]); i = j; } return out;
}
// A long mesh in pieces of about 250 m, so that only those in the picture are drawn. They share their corners
const PIECE = 250;
function pieces(g) {
  const I = g.index.array, P = g.attributes.position.array, M = new Map(); if (I.length < 2400) return [g]; for (let i = 0; i < I.length; i += 3) { const v = I[i] * 3, k = Math.floor(P[v] / PIECE) * 10007 + Math.floor(P[v + 2] / PIECE); let a = M.get(k); if (!a) M.set(k, a = []); a.push(I[i], I[i + 1], I[i + 2]); }
  return [...M.values()].map((l) => { const o = new THREE.BufferGeometry(), b = new THREE.Box3(), v = new THREE.Vector3(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(l.some((i) => i > 65535) ? new THREE.BufferAttribute(new Uint32Array(l), 1) : new THREE.BufferAttribute(new Uint16Array(l), 1)); for (const i of l) b.expandByPoint(v.fromArray(P, i * 3)); o.boundingBox = b; o.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return o; });
}

export function buildTrackMeshes(...a) { const g = trackSteps(...a); let r; do r = g.next(); while (!r.done); return r.value; }
// the same in small steps, so a road can be built while the player drives
export function* trackSteps(path, mats = MATS || trackMaterials(), opts = {}) {
  const grp = new THREE.Group(), S = path.samples, W = path.W, W2 = W / 2, PR = path.PR; if (!opts.later) useLanes(path);
  const road = new GeoBuilder(), kerb = new GeoBuilder(), side = new GeoBuilder(), under = new GeoBuilder(), glow = new GeoBuilder(), wall = new GeoBuilder(), rail = new GeoBuilder(), tube = new GeoBuilder(), ring = new GeoBuilder();
  const P = (s, lat, h) => s.p.clone().addScaledVector(s.R, lat).addScaledVector(s.U, h);
  for (const run of runsOf(path)) {
    const all = run.idx.map((i) => S[i]), ss = sparse(all, run.pipe ? PR : W2, run.pipe ? PR * 2 : 3.4), vs = ss.map((s) => s.dist);
    if (!run.pipe) {
      road.grid(ss.map((s) => [{ p: P(s, -W2, 0), u: -W2 }, { p: P(s, 0, 0), u: 0 }, { p: P(s, W2, 0), u: W2 }]), vs);
      const kv = vs;
      kerb.grid(ss.map((s) => [{ p: P(s, W2 - 0.85, 0.008), u: 0 }, { p: P(s, W2 - 0.5, 0.05), u: 0.5 }, { p: P(s, W2 + 0.02, 0.07), u: 1 }]), kv);
      kerb.grid(ss.map((s) => [{ p: P(s, -W2 - 0.02, 0.07), u: 0 }, { p: P(s, -W2 + 0.5, 0.05), u: 0.5 }, { p: P(s, -W2 + 0.85, 0.008), u: 1 }]), kv);
      const TH = 0.9;
      side.grid(ss.map((s) => [{ p: P(s, W2, 0), u: 0 }, { p: P(s, W2 + 0.15, -TH * 0.5), u: 0.5 }, { p: P(s, W2, -TH), u: 1 }]), vs);
      side.grid(ss.map((s) => [{ p: P(s, -W2, -TH), u: 0 }, { p: P(s, -W2 - 0.15, -TH * 0.5), u: 0.5 }, { p: P(s, -W2, 0), u: 1 }]), vs);
      under.grid(ss.map((s) => [{ p: P(s, W2, -TH), u: 0 }, { p: P(s, -W2, -TH), u: 1 }]), vs);
      if (run.walls) for (const sg of [1, -1]) {
        const o = sg * W2, i = sg * (W2 - 0.4);
        const rows = ss.map((s) => [{ p: P(s, i, 0), u: 0 }, { p: P(s, i, 1.1), u: 0.3 }, { p: P(s, o, 1.1), u: 0.6 }, { p: P(s, o, 0), u: 1 }]);
        if (sg < 0) rows.forEach((r) => { r.reverse(); r.forEach((q) => (q.u += 10)); });
        wall.grid(rows, vs);
      }
      if (run.sweep) { const sg = run.sweep === 1 ? 1 : -1, X = (d) => sg * (W2 - 0.4 + d), F = [[0, 0, 0], [0.06, 0.9, 0.2], [0.02, 2.2, 0.35], [-0.18, 3.3, 0.5], [0.12, 3.42, 0.55], [0.5, 2.6, 0.75], [0.62, 0, 1]], flip = (r) => (sg < 0 ? r.reverse() : r); // leans over the road at the top, like a wave
        wall.grid(ss.map((s) => flip(F.map(([d, h, u]) => ({ p: P(s, X(d), h), u: u + (sg < 0 ? 10 : 0) })))), vs); for (const h of [0.62, 3.05]) glow.grid(ss.map((s) => flip([[-0.05, -0.07], [-0.07, 0], [-0.05, 0.07]].map(([d, q], u) => ({ p: P(s, X(d - (h > 2 ? 0.14 : 0)), h + q), u })))), vs); }
      if (!run.walls) { // a neon line along both open edges, and light bars across the outside of loops and steep banks
        for (const sg of [1, -1]) { const e = [[-0.03, 0.085], [0.05, 0.15], [0.17, 0.13], [0.19, 0.02]]; glow.grid(ss.map((s) => { const r = e.map(([x, h], u) => ({ p: P(s, sg * (W2 + x), h), u })); return sg > 0 ? r : r.reverse(); }), vs); }
        for (let k = 2; k < all.length - 2; k += 4) if (all[k].U.y < 0.8) glow.grid([-0.12, 0.12].map((d) => [{ p: P(all[k], W2 - 0.6, -TH - 0.04).addScaledVector(all[k].T, d), u: 0 }, { p: P(all[k], -W2 + 0.6, -TH - 0.04).addScaledVector(all[k].T, d), u: 1 }]), [0, 1]);
      }
      if (run.rail && !run.walls) for (const sg of [1, -1]) { if (run.sweep === (sg > 0 ? 1 : 2)) continue; // steel guard rail: cut-out texture on a thin double-sided panel
        const x = sg * (W2 - 0.12), rv = ss.map((s) => s.dist / 2.5);
        rail.grid(ss.map((s) => [{ p: P(s, x, 0), u: 0 }, { p: P(s, x, 1.15), u: 1 }]), rv);
      }
    } else {
      const N = 64;
      const rows = ss.map((s) => {
        const c = s.p.clone().addScaledVector(s.U, PR), row = [];
        for (let j = 0; j <= N; j++) {
          const a = (j / N) * Math.PI * 2;
          row.push({ p: c.clone().addScaledVector(s.U, -Math.cos(a) * PR).addScaledVector(s.R, Math.sin(a) * PR), u: j / N * 4 });
        }
        return row;
      });
      tube.grid(rows, vs.map((v) => v / W));
      // glowing rings every ~12 m
      for (let k = 0; k < all.length; k += 12) {
        const s = all[k], c = s.p.clone().addScaledVector(s.U, PR), r2 = [];
        for (const rr of [PR + 0.05, PR + 0.35]) {
          const row = [];
          for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2; row.push({ p: c.clone().addScaledVector(s.U, -Math.cos(a) * rr).addScaledVector(s.R, Math.sin(a) * rr), u: 0 }); }
          r2.push(row);
        }
        ring.grid(r2, [0, 1]);
      }
    }
    yield;
  }
  const add = (b, m, shadow = true, order = 0) => { if (b.idx.length) for (const g of pieces(b.build())) { const me = new THREE.Mesh(g, m); me.castShadow = shadow; me.receiveShadow = true; me.renderOrder = order; me.name = 'track'; grp.add(me); } };
  for (const [b, m, sh] of [[road, mats.road, !path.track.west], [kerb, mats.kerb, !path.track.west], ...(path.track.west ? [] : [[side, mats.side], [under, mats.under]]), [glow, mats.glow, false], [wall, mats.wall], [rail, mats.rail], [ring, mats.ring, false]]) { add(b, m, sh); yield; }
  add(tube, mats.tube, false, 2);
  // steel structure under the deck: cross-beams and two girders
  if (!path.track.west) { const bm = []; for (let i = 2; i < S.length; i += 5) { const s = S[i]; if (!s.pipe && !s.brk && s.p.y > 1.6) bm.push(s); }
    if (bm.length) { const g = mergeGeometries([new THREE.BoxGeometry(W * 0.98, 0.42, 0.22).translate(0, -1.08, 0), new THREE.BoxGeometry(0.34, 0.5, 5.1).translate(W * 0.27, -1.2, 0), new THREE.BoxGeometry(0.34, 0.5, 5.1).translate(-W * 0.27, -1.2, 0)]);
      const m = new THREE.Matrix4(), G = new Map(); for (const s of bm) { const k = Math.floor(s.p.x / PIECE) * 10007 + Math.floor(s.p.z / PIECE); let a = G.get(k); if (!a) G.set(k, a = []); a.push(s); }
      for (const l of G.values()) { const im = new THREE.InstancedMesh(g, mats.beam, l.length); l.forEach((s, j) => im.setMatrixAt(j, m.makeBasis(s.R.clone().negate(), s.U, s.T).setPosition(s.p))); im.castShadow = im.receiveShadow = true; im.name = 'track beams'; grp.add(im); } } }
  yield;
  // chevron boards on the outside of corners
  const turnSigns = [[], []];
  for (let i = 6; i < S.length; i += 10) {
    const s = S[i], pc = path.track.pieces[s.piece]; if (s.sweep && i + 1 < S.length && Math.abs(S[i + 1].psi - s.psi) > 0.004) { const sg = s.sweep === 1 ? 1 : -1; turnSigns[sg > 0 ? 0 : 1].push({ p: P(s, sg * (W2 - 0.62), 1.75), s, side: sg }); continue; } if (s.pipe || s.brk || !pc || !(pc.type === 'turn' || pc.type === 'spiral') || Math.abs(pc.angle) < 30) continue;
    const left = pc.angle > 0, out = left ? 1 : -1; // outer side: right of a left turn
    turnSigns[left ? 0 : 1].push({ p: P(s, out * (W2 + 0.9), 1.4), s });
  }
  turnSigns.forEach((list, k) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 1.6, 0.12), k === 0 ? mats.signL : mats.signR, list.length);
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(({ p, s, side }, j) => { q.setFromRotationMatrix(side ? new THREE.Matrix4().makeBasis(s.T.clone().multiplyScalar(side), s.U, s.R.clone().multiplyScalar(-side)) : new THREE.Matrix4().makeBasis(s.R, s.U, s.T.clone().negate())); mm.compose(p, q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(j, mm); });
    im.castShadow = true; grp.add(im);
  });
  // boost pads
  const bst = new GeoBuilder(); let bi = 0;
  for (let i = 1; i < S.length; i++) if (S[i].boost && !S[i].brk) {
    const a = S[i - 1], b = S[i], h = 0.04, w = W * 0.22;
    bst.grid([[{ p: P(a, -w, h), u: 0 }, { p: P(a, w, h), u: 1 }], [{ p: P(b, -w, h), u: 0 }, { p: P(b, w, h), u: 1 }]], [bi * 0.25, (bi + 1) * 0.25]); bi++;
  }
  add(bst, mats.boost, false, 3);
  // checkpoints and finish
  if (!opts.noGates) {
    path.cpMeshes = path.cps.map((i) => { const g = gate(S[i], path, mats.cp); grp.add(g); return g; });
    const f = gate(S[path.finish], path, mats.cp, true); grp.add(f); path.finishMesh = f;
    if (!path.closed) { const st = gate(S[path.start], path, mats.cp, true); grp.add(st); path.startMesh = st; }
  }
  return grp;
}

const GATE = {};
function gantry(W) { // steel truss arch over the road
  if (GATE[W]) return GATE[W]; const p = [], b = (w, h, l, x, y, z, r = 0) => { const g = new THREE.BoxGeometry(w, h, l); if (r) g.rotateZ(r); p.push(g.translate(x, y, z)); }, X = W / 2 + 1.25, H = 7.2;
  for (const sx of [1, -1]) { for (const dx of [-0.4, 0.4]) for (const dz of [-0.4, 0.4]) b(0.1, H + 0.9, 0.1, sx * X + dx, (H + 0.9) / 2, dz); for (let y = 0; y < H; y += 0.8) { for (const dz of [-0.4, 0.4]) b(1.13, 0.05, 0.05, sx * X, y + 0.4, dz, (y / 0.8) % 2 ? 0.785 : -0.785); b(0.8, 0.06, 0.8, sx * X, y, 0); } b(1.5, 0.35, 1.5, sx * X, 0.12, 0); }
  for (const dy of [0, 0.8]) for (const dz of [-0.4, 0.4]) b(2 * X, 0.1, 0.1, 0, H + dy, dz); for (let x = -X; x < X; x += 0.8) for (const dz of [-0.4, 0.4]) b(1.13, 0.05, 0.05, x + 0.4, H + 0.4, dz, Math.round((x + X) / 0.8) % 2 ? 0.785 : -0.785);
  const led = []; for (const sx of [1, -1]) led.push(new THREE.BoxGeometry(0.12, H - 1, 0.1).translate(sx * (X - 0.5), H / 2 + 0.2, -0.48)); led.push(new THREE.BoxGeometry(2 * X - 1, 0.12, 0.1).translate(0, H - 0.12, -0.48));
  return (GATE[W] = { truss: mergeGeometries(p), led: mergeGeometries(led), panel: new THREE.PlaneGeometry(W * 0.62, 1.5).rotateY(Math.PI).translate(0, H + 0.45, -0.62), back: new THREE.BoxGeometry(W * 0.64, 1.62, 0.12).translate(0, H + 0.45, -0.54) });
}
function gate(s, path, mat, finish = false) {
  const g = new THREE.Group(); const W2 = path.W / 2;
  const m = new THREE.Matrix4().makeBasis(s.R.clone().negate(), s.U, s.T); /* right-handed: left, up, forward */ g.quaternion.setFromRotationMatrix(m); g.position.copy(s.p);
  let topY; const led = (o) => { o.userData.led = true; g.add(o); return o; };
  if (s.pipe) { led(new THREE.Mesh(new THREE.TorusGeometry(path.PR + 0.45, 0.2, 10, 56), mat)).position.y = path.PR; topY = path.PR * 2 + 1; }
  else {
    const G = gantry(path.W); topY = 8; const t = new THREE.Mesh(G.truss, MATS.beam); t.castShadow = true; g.add(t, new THREE.Mesh(G.back, MATS.beam)); led(new THREE.Mesh(G.led, mat));
    const pn = new THREE.Mesh(G.panel, finish ? MATS.pFinish : MATS.pCheck); g.add(pn);
    if (finish) { const ban = new THREE.Mesh(new THREE.PlaneGeometry(path.W, 0.7), MATS.finish); ban.position.set(0, 6.7, -0.3); g.add(ban);
      const n = path.W, line = new THREE.Mesh(new THREE.PlaneGeometry(path.W - 1.7, 1.6).rotateX(-Math.PI / 2).translate(0, 0.02, 0), MATS.line); line.receiveShadow = true; g.add(line); }
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.7, 90, 20, 1, true).translate(0, 45 + topY, 0), MATS.lbeam); // light beam over the next checkpoint
  beam.visible = false; beam.renderOrder = 5; g.add(beam); g.userData.beam = beam; g.userData.mat = mat;
  return g;
}
export function setGateMat(g, mat) { g.traverse((o) => { if (o.userData.led) o.material = mat; }); }

// highlight mesh for editor
export function pieceHighlight(path, k) {
  const r = path.pieceRange[k]; if (!r || r[1] <= r[0]) return null;
  const S = path.samples, W2 = path.W / 2 + 0.6, b = new GeoBuilder(); const rows = [], vs = [];
  for (let i = r[0]; i <= r[1]; i++) { const s = S[i]; const h = s.pipe ? 0.3 : 0.15; rows.push([{ p: s.p.clone().addScaledVector(s.R, -W2).addScaledVector(s.U, h), u: 0 }, { p: s.p.clone().addScaledVector(s.R, W2).addScaledVector(s.U, h), u: 1 }]); vs.push(0); }
  b.grid(rows, vs); const me = new THREE.Mesh(b.build(), MATS.hi); me.renderOrder = 4; return me;
}
