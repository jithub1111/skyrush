// Aftermarket parts for every car: splitters, skirts, diffusers, wide arches, wings, rims and tailpipes.
// Nothing here is a fixed model. Each car's bodywork is measured once, and the parts are laid along what was found, so they fit all of them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const STEP = 0.02, NX = 64, NY = 110, NZ = 330, Z0 = -3.3; // cells of the measured maps, metres
const WINGED = /^(comet|brute|vortex|ridge|monarch|toro)$/, FUSED = /^ridge$/, ELECTRIC = /^aurora$/, FLOOR = /^(comet|vortex|toro|tormenta|monarch)$/, // came with a racing floor of their own
  MID = /^(aurora|comet|wasp|vortex|fiamma|tormenta|monarch|toro|notte|brio|argent|hammer)$/; // no engine under the bonnet, or one that already sticks out of it
export const canKit = (c) => !c.bike && !FUSED.test(c.id), canWing = (c) => canKit(c) && !WINGED.test(c.id), canRim = canKit, canPipe = (c) => canKit(c) && !ELECTRIC.test(c.id);

// ---------- the measured body ----------
const MAPS = {};
function measure(id, body) {
  if (MAPS[id]) return MAPS[id]; const t0 = performance.now();
  const front = new Float32Array(NX * NY).fill(-9), rear = new Float32Array(NX * NY).fill(9), side = new Float32Array(NZ * NY), top = new Float32Array(NX * NZ).fill(-1), low = [];
  const v = [0, 1, 2].map(() => new THREE.Vector3()), inv = new THREE.Matrix4(), M = new THREE.Matrix4(); body.updateWorldMatrix(true, true); inv.copy(body.matrixWorld).invert();
  const dot = (x, y, z) => { x = Math.abs(x); const i = Math.round(x / STEP), j = Math.round(y / STEP), k = Math.round((z - Z0) / STEP); if (i >= NX || j < 0 || j >= NY || k < 0 || k >= NZ) return; const a = i * NY + j, b = k * NY + j, c = i * NZ + k; if (z > front[a]) front[a] = z; if (z < rear[a]) rear[a] = z; if (x > side[b]) side[b] = x; if (y > top[c]) top[c] = y; };
  body.traverse((o) => {
    if (!o.isMesh || !o.visible || o.geometry.userData.lod >= 1 || o.material.visible === false || o.name === 'Cast' || o.userData.kit) return; const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; M.multiplyMatrices(inv, o.matrixWorld);
    for (let t = 0; t + 2 < n; t += 3) { for (let q = 0; q < 3; q++) v[q].fromBufferAttribute(P, I ? I.getX(t + q) : t + q).applyMatrix4(M); const [a, b, c] = v, m = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (STEP * 0.8)) || 1);
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const p = i / m, q = j / m, r = 1 - p - q; dot(a.x * r + b.x * p + c.x * q, a.y * r + b.y * p + c.y * q, a.z * r + b.z * p + c.z * q); } }
  });
  const at = {
    front: (x, y) => front[Math.min(NX - 1, Math.round(Math.abs(x) / STEP)) * NY + Math.max(0, Math.round(y / STEP))], rear: (x, y) => rear[Math.min(NX - 1, Math.round(Math.abs(x) / STEP)) * NY + Math.max(0, Math.round(y / STEP))],
    side: (y, z) => { const k = Math.round((z - Z0) / STEP), j = Math.round(y / STEP); return k < 0 || k >= NZ || j < 0 || j >= NY ? 0 : side[k * NY + j]; }, top: (x, z) => { const k = Math.round((z - Z0) / STEP), i = Math.round(Math.abs(x) / STEP); return k < 0 || k >= NZ || i >= NX ? -1 : top[i * NZ + k]; },
  };
  if (globalThis.KITLOG) console.log('measure', id, (performance.now() - t0) | 0); return (MAPS[id] = at);
}
const smooth = (a, n = 2, times = 2) => { for (let t = 0; t < times; t++) a = a.map((_, i) => { let s = 0, w = 0; for (let k = -n; k <= n; k++) { const j = Math.max(0, Math.min(a.length - 1, i + k)), q = n + 1 - Math.abs(k); s += a[j] * q; w += q; } return s / w; }); return a; };
// The outline of one end of the car seen from above, between two heights: from the middle round to the wheel arch, x from 0 up. end: 1 front, -1 rear
function outline(B, end, y0, y1, stop) {
  const pts = []; for (let i = 0; i < NX; i++) { let z = -9; for (let y = y0; y <= y1; y += STEP) { const f = end > 0 ? B.front(i * STEP, y) : -B.rear(i * STEP, y); if (f > z) z = f; } if (z > stop) pts.push([i * STEP, z]); } if (pts.length < 6) return null;
  for (let z = stop; z < pts[0][1]; z += STEP) { let x = 0; for (let y = y0; y <= y1; y += STEP) x = Math.max(x, B.side(y, z * end)); if (x > 0.3) pts.push([x, z]); }
  // what a tape laid round it would touch
  pts.push([0, stop]); pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const up = []; for (const p of [...pts].reverse()) { while (up.length > 1) { const [a, b] = up.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) up.pop(); else break; } up.push(p); }
  const h = up.reverse().filter((p) => p[1] >= stop - 1e-6 && (p[0] > 0 || p[1] > stop + 0.1)); const len = [0]; for (let i = 1; i < h.length; i++) len.push(len[i - 1] + Math.hypot(h[i][0] - h[i - 1][0], h[i][1] - h[i - 1][1]));
  const N = 34, L = len.at(-1), out = []; for (let i = 0, j = 0; i <= N; i++) { const s = L * i / N; while (j < h.length - 2 && len[j + 1] < s) j++; const f = (s - len[j]) / Math.max(1e-6, len[j + 1] - len[j]); out.push([h[j][0] + (h[j + 1][0] - h[j][0]) * f, h[j][1] + (h[j + 1][1] - h[j][1]) * f]); }
  const X = smooth(out.map((p) => p[0]), 2, 1), Z = smooth(out.map((p) => p[1]), 2, 1); X[0] = 0; return out.map((_, i) => [X[i], Z[i] * end]);
}
const mirror = (p) => [...p.slice(1).reverse().map(([x, z]) => [-x, z]), ...p];

// ---------- shapes ----------
const BLACK = [0.055, 0.057, 0.062], STEEL = [0.62, 0.64, 0.68], DARK = [0.016, 0.016, 0.017];
function geo(pos, idx, col) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const n = pos.length / 3, c = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { c.set(col, i * 3); uv[i * 2] = (pos[i * 3] + pos[i * 3 + 1] * 0.6) * 12; uv[i * 2 + 1] = (pos[i * 3 + 2] + pos[i * 3 + 1] * 0.8) * 12; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// rows: rings of points along a path. Every side of the section keeps its own corners, so edges stay sharp and runs stay smooth
function loft(rows, col, closed = true, ends = true) {
  const pos = [], idx = [], n = rows[0].length, m = closed ? n : n - 1;
  for (let e = 0; e < m; e++) { const base = pos.length / 3; for (const r of rows) pos.push(...r[e], ...r[(e + 1) % n]); for (let i = 0; i + 1 < rows.length; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  if (ends && closed) for (const [r, f] of [[rows[0], 0], [rows.at(-1), 1]]) { const b = pos.length / 3; for (const p of r) pos.push(...p); for (let i = 1; i + 1 < n; i++) f ? idx.push(b, b + i, b + i + 1) : idx.push(b, b + i + 1, b + i); }
  const g = geo(pos, idx, col); return facing(g, rows);
}
// turns a closed shape right side out, whichever way round it was given
function facing(g) { const P = g.attributes.position, I = g.index; let vol = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)); c.fromBufferAttribute(P, I.getX(i + 2)); vol += a.dot(b.cross(c)); } if (vol < 0) { const A = I.array; for (let i = 0; i < A.length; i += 3) { const t = A[i]; A[i] = A[i + 1]; A[i + 1] = t; } g.computeVertexNormals(); } return g; }
// a section [out, up] pushed along a line [x, z] on the car. shape(t) may change it on the way
function sweep(path, y, sec, col, shape) {
  const n = path.length, rows = path.map(([x, z], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, t = i / (n - 1), S = shape ? shape(t, sec) : sec, yy = typeof y === 'function' ? y(t) : y; return S.map(([o, u]) => [x + nx * o, yy + u, z + nz * o]); });
  return loft(rows, col);
}
const box = (w, h, d, x, y, z, col) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), p = g.attributes.position; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, i) => col[i % 3]), 3)); return g; };
const plain = (g, col) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => col[i % 3]), 3)); if (!g.index) g.setIndex([...Array(n).keys()]); return g; };
const plate2 = (poly, x, w, col) => loft([poly.map(([z, y]) => [x - w / 2, y, z]), poly.map(([z, y]) => [x + w / 2, y, z])], col); // a flat plate standing along the car, outline as [z, y]

function lowest(B, end, stop) { // underside of the bumper, near the middle
  let m = 9; for (let x = 0; x < 0.5; x += STEP) for (let y = 0.04; y < 0.6; y += STEP) { const z = end > 0 ? B.front(x, y) : -B.rear(x, y); if (z > stop + 0.12) { m = Math.min(m, y); break; } } return m > 0.55 ? 0.2 : m;
}
// ---------- the parts of a kit; each is given in the car's own metres, road at 0 ----------
function kitParts(car, kit, B) {
  const body = [], trim = [], M = car.model, R = car.wheelR, zf = M.midZ + car.wheelbase / 2, zr = M.midZ - car.wheelbase / 2, race = kit !== 'street', wide = kit === 'wide';
  const stopF = zf + R + 0.09, stopR = -zr + R + 0.09, yF = lowest(B, 1, stopF), yR = lowest(B, -1, stopR);
  // front: a lip, or a flat blade with struts and small fins on the corners
  const F = outline(B, 1, yF, yF + 0.14, stopF), blade = race ? 0.075 : 0.035;
  if (F) { const P = mirror(F); trim.push(sweep(P, yF - 0.012, [[-0.22, 0], [blade, 0], [blade + 0.006, 0.006], [blade - 0.004, 0.015], [-0.03, 0.018], [-0.22, 0.018]], BLACK));
    if (!race) body.push(sweep(P, yF + 0.006, [[-0.05, 0], [blade - 0.012, 0], [blade - 0.008, 0.012], [0.004, 0.055], [-0.05, 0.055]], BLACK, (t, s) => { const k = 0.35 + 0.65 * Math.abs(2 * t - 1) ** 1.5; return s.map(([o, u]) => [o, u * k]); }));
    if (race) { for (const s of [-1, 1]) { const i = Math.round(F.length * 0.42), [x, z] = F[i]; const top = new THREE.Vector3(s * x * 0.94, yF + 0.17, 0), y1 = yF + 0.16; let z1 = B.front(x * 0.94, y1); if (z1 < -5) z1 = z - 0.05; top.z = z1 - 0.01; const a = new THREE.Vector3(s * x, yF + 0.005, z + blade * 0.65), d = top.clone().sub(a), g = new THREE.CylinderGeometry(0.005, 0.005, d.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...a.addScaledVector(d, 0.5).toArray()); trim.push(plain(g, STEEL)); }
      for (const [dy, long] of [[0.2, 0.34], [0.31, 0.26]]) { const y = yF + dy, C = outline(B, 1, y - 0.02, y + 0.02, stopF); if (!C) continue; const c = C.slice(Math.round(C.length * (0.9 - long)), Math.round(C.length * 0.93)); if (c.length < 4) continue; for (const s of [1, -1]) trim.push(sweep(c.map(([x, z]) => [x * s, z]), (t) => y + 0.075 * t, [[-0.02, 0], [0.055, 0.004], [0.06, 0.018], [0.055, 0.009], [-0.02, 0.006]], BLACK, (t, q) => q.map(([o, u]) => [(o > 0 ? o * Math.min(1, 0.25 + 1.6 * t) : o) * s, u]))); } } }
  // sides: a blade along the sill, with a small upright fin before the rear wheel
  { const a = zf - R - 0.07, b = zr + R + 0.07, n = 26, sill = [], ys = []; for (let i = 0; i <= n; i++) { const z = a + (b - a) * i / n; let x = 0, y0 = 9; for (let y = 0.06; y < 0.55; y += STEP) if (B.side(y, z) > car.dims[0] * 0.36) { y0 = y; break; } if (y0 > 5) y0 = 0.22; for (let y = y0; y < y0 + 0.14; y += STEP) x = Math.max(x, B.side(y, z)); sill.push(x); ys.push(y0); }
    const X = smooth(sill, 3, 2), y0 = [...ys].sort((p, q) => p - q)[n >> 1], o = race ? 0.07 : 0.03; for (const s of [1, -1]) { const path = X.map((x, i) => [s * x, a + (b - a) * i / n]);
      trim.push(sweep(path, y0 - 0.012, [[-0.12, 0], [o, 0], [o + 0.004, 0.012], [-0.12, 0.018]].map(([p, q]) => [-s * p * -1, q]), BLACK, (t, q) => q.map(([p, u]) => [p * -1 * (Math.abs(p) > 0.1 ? 1 : 0.55 + 0.45 * t), u])));
      if (!race) body.push(sweep(path, y0 + 0.004, [[-0.05, 0], [0.018, 0], [0.004, 0.05], [-0.05, 0.05]].map(([p, q]) => [-s * p, q]), BLACK));
      else { const x = s * (X[n - 1] + 0.045), z = b + 0.02; trim.push(plate2([[z, y0], [z + 0.30, y0], [z + 0.10, y0 + 0.13], [z, y0 + 0.15]], x, 0.008, BLACK)); } } }
  // rear: corner blades, or a floor that rises between upright fins
  const K = outline(B, -1, yR, yR + 0.14, stopR);
  if (K && !FLOOR.test(car.id)) { const P = mirror(K).reverse(), n = P.length; if (!race) for (const s of [0, 1]) { const c = s ? P.slice(0, Math.round(n * 0.3)) : P.slice(Math.round(n * 0.7)); trim.push(sweep(c, yR - 0.01, [[-0.1, 0], [0.03, 0], [0.034, 0.012], [-0.1, 0.018]], BLACK)); }
    else { const zb = P[n >> 1][1], w = Math.min(0.62, car.dims[0] * 0.3), y = yR; trim.push(loft([-w, w].map((x) => [[x, y - 0.045, zb + 0.55], [x, y + 0.012, zb - 0.035], [x, y + 0.026, zb - 0.035], [x, y - 0.03, zb + 0.55]]), BLACK)); for (let i = -2; i <= 2; i++) trim.push(plate2([[zb + 0.42, y - 0.045], [zb + 0.03, y - 0.075], [zb - 0.045, y + 0.0], [zb - 0.05, y + 0.02], [zb + 0.42, y - 0.02]], i * w * 0.46, 0.007, BLACK));
      trim.push(sweep(P, yR - 0.008, [[-0.1, 0], [0.028, 0], [0.032, 0.012], [-0.1, 0.018]], BLACK)); } }
  // vents in the bonnet, where it is smooth enough
  if (race && !MID.test(car.id)) { const z0 = zf - 0.12, x0 = 0.31, W = 0.22, y = (x, z) => B.top(x, z); let ok = true; for (const x of [x0 - 0.1, x0, x0 + 0.1]) for (let z = z0 - 0.18; z < z0 + 0.18; z += 0.04) if (!(Math.abs(y(x, z) - y(x, z + 0.04)) < 0.03) || y(x, z) > 1.25) ok = false;
    if (ok) for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const z = z0 + 0.15 - i * 0.072, xs = [-1, -0.5, 0, 0.5, 1].map((q) => s * (x0 + q * W / 2)), Y = (x, d) => (y(x, z + d) + y(x + 0.02, z + d) + y(x - 0.02, z + d)) / 3; trim.push(loft(xs.map((x) => [[x, Y(x, 0.03) - 0.004, z + 0.034], [x, Y(x, 0.03) + 0.004, z + 0.034], [x, Y(x, -0.02) + 0.019, z - 0.024], [x, Y(x, -0.02) + 0.012, z - 0.028]]), BLACK)); trim.push(loft(xs.map((x) => [[x, Y(x, -0.02) - 0.01, z - 0.018], [x, Y(x, -0.02) + 0.0135, z - 0.0245], [x, Y(x, -0.02) + 0.0135, z - 0.0255], [x, Y(x, -0.02) - 0.01, z - 0.037]]), DARK)); } }
  // wide arches, bolted on in body colour
  if (wide) for (const zc of [zf, zr]) arch(car, B, zc, body, trim);
  return { body: join(body), trim: join(trim) };
}
function arch(car, B, zc, body, trim) {
  const R = car.wheelR, yc = car.model.wheelY, need = car.dims[0] * 0.40, N = 40, A0 = -14, A1 = 194, r = []; // needs bodywork this far out, so that the liner inside is not taken for the edge
  for (let i = 0; i <= N; i++) { const a = (A0 + (A1 - A0) * i / N) * Math.PI / 180; let q = R * 0.8, hit = 0; for (; q < R * 1.6; q += 0.01) { const y = yc + Math.sin(a) * q, z = zc + Math.cos(a) * q; if (y < 0.1) break; if (B.side(y, z) > need) { hit = q; break; } } r.push(hit || 0); }
  const good = r.filter(Boolean).sort((a, b) => a - b); if (good.length < N * 0.5) return; const mid = good[good.length >> 1]; const L = smooth(r.map((q) => (q && Math.abs(q - mid) < 0.09 ? q : mid)), 3, 2);
  const X = (i, d) => { const a = (A0 + (A1 - A0) * i / N) * Math.PI / 180, y = yc + Math.sin(a) * (L[i] + d), z = zc + Math.cos(a) * (L[i] + d); let m = 0; for (const p of [-0.02, 0, 0.02]) for (const q of [-0.02, 0, 0.02]) m = Math.max(m, B.side(y + p, z + q)); return m; };
  const at = (d) => { const a = r.map((_, i) => X(i, d)); let k = a.map((x) => (x > need ? x : 0)); const f = k.find(Boolean) || need, l = [...k].reverse().find(Boolean) || f; let was = f; k = k.map((x, i) => (x ? (was = x) : i > N / 2 ? l : was)); return smooth(k, 2, 2); };
  const X1 = at(0.09), X2 = at(0.05), X3 = at(0.02), rows = [], keep = []; for (let i = 0; i <= N; i++) { const a = (A0 + (A1 - A0) * i / N) * Math.PI / 180, y0 = yc + Math.sin(a) * L[i]; if (y0 < 0.13) continue; const end = Math.min(1, Math.min(i, N - i) / 5 + 0.25), base = Math.max(X3[i], X2[i] - 0.02), P = (d, x) => [x, yc + Math.sin(a) * (L[i] + d), zc + Math.cos(a) * (L[i] + d)]; keep.push([a, i]);
    rows.push([P(0.092, X1[i] - 0.012), P(0.086, X1[i] + 0.006), P(0.058, X2[i] + 0.020 * end), P(0.016, base + 0.052 * end), P(-0.004, base + 0.055 * end), P(-0.012, base + 0.046 * end), P(-0.012, base - 0.05)]); }
  if (rows.length < 8) return; const flip = (q) => q.map((ring) => ring.map(([x, y, z]) => [-x, y, z])); body.push(loft(rows, BLACK), loft(flip(rows), BLACK));
  for (let k = 3; k < keep.length - 2; k += 5) { const [a, i] = keep[k], d = 0.072; for (const s of [1, -1]) { const g = new THREE.CylinderGeometry(0.0085, 0.0095, 0.012, 6).rotateZ(Math.PI / 2).translate(s * ((X1[i] + X2[i]) / 2 + 0.019), yc + Math.sin(a) * (L[i] + d), zc + Math.cos(a) * (L[i] + d)); trim.push(plain(g, STEEL)); } }
}
function join(l) { if (!l.length) return null; for (const g of l) for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv|color)$/.test(k)) g.deleteAttribute(k); return mergeGeometries(l); }

// ---------- wings ----------
function wingParts(car, wing, B) {
  const body = [], trim = [], hatch = /^hopper$/.test(car.id), z0 = (() => { if (hatch) { let h = 0; for (let z = -1.5; z < 0; z += STEP) h = Math.max(h, B.top(0, z)); for (let z = -2.5; z < 0; z += STEP) if (B.top(0, z) > h - 0.09) return z; } /* its wing goes on the end of the roof */ let z = 9; for (let y = 0.5; y < 1.9; y += STEP) z = Math.min(z, B.rear(car.id === 'bastion' ? 0.6 : 0, y)); return z; })(), H = Math.max(...Array.from({ length: 200 }, (_, i) => B.top(0, -2 + i * STEP))), tall = hatch || B.top(0, z0 + 0.3) > H - 0.35 && H > 1.6, half = Math.min(0.86, car.dims[0] / 2 * 0.88);
  const edge = (x) => { const y = B.top(x, z0 + 0.36) - 0.13; for (let z = z0 - 0.04; z < z0 + 0.4; z += STEP) { const t = B.top(x, z + STEP); if (B.top(x, z) >= y) return [z, t]; } return [z0 + 0.1, B.top(x, z0 + 0.12)]; };
  if (wing === 'duck') { const xs = [], e = [], n = 24; for (let i = 0; i <= n; i++) { const x = half * (tall ? 0.66 : 0.9) * i / n; xs.push(x); e.push(edge(x)); } for (const q of e) if (q[1] < e[0][1] - 0.13 || q[0] > e[0][0] + 0.25) { q[1] = Math.max(q[1], e[0][1] - 0.13); q[0] = Math.min(q[0], e[0][0] + 0.25); } const Z = smooth(e.map((q) => q[0]), 3, 3), Y = smooth(e.map((q) => q[1]), 3, 3), ring = (i, s) => { const k = Math.min(1, (n - i) / 6), h = tall ? 0.02 : 0.062 * k + 0.004, b = tall ? 0.16 * (0.5 + 0.5 * k) : 0.028 * k, x = s * xs[i], y = Y[i], z = Z[i]; return [[x, y - 0.02, z + 0.12], [x, y + 0.004, z + 0.13], [x, y + h * 0.35, z + 0.05], [x, y + h, z - b], [x, y + h - 0.007, z - b - 0.006], [x, y - 0.02, z + 0.015]]; };
    const rows = []; for (let i = n; i > 0; i--) rows.push(ring(i, -1)); for (let i = 0; i <= n; i++) rows.push(ring(i, 1)); body.push(loft(rows, BLACK)); return { body: join(body), trim: null }; }
  // a real wing: blade with a curved section, end plates, and two arms down to the boot lid
  const twin = wing === 'twin', zw = z0 + (tall ? 0.2 : 0.24), deck = B.top(0.45, zw + 0.12), y = Math.min(deck + (tall ? 0.13 : twin ? 0.36 : 0.27), Math.max(H + (tall ? 0.16 : 0.03), deck + 0.2)), span = car.dims[0] / 2 * (twin ? 0.94 : 0.9);
  const foil = (c, yy, zz, tilt, w) => { const S = []; for (let i = 0; i <= 10; i++) { const u = i / 10; S.push([u, 0.018 * Math.sin(Math.PI * Math.sqrt(u)) + 0.002]); } for (let i = 9; i > 0; i--) { const u = i / 10; S.push([u, -0.042 * Math.sin(Math.PI * Math.sqrt(u)) * (1 - 0.3 * u)]); } const n = 12, rows = []; for (let i = 0; i <= n; i++) { const x = -w + 2 * w * i / n, dip = 0.022 * (1 - (x / w) ** 2); rows.push(S.map(([u, h]) => { const q = (u - 0.3) * c, k = h * c / 0.28; return [x, yy - dip + k * Math.cos(tilt) + q * Math.sin(tilt), zz - q * Math.cos(tilt) + k * Math.sin(tilt)]; })); } return loft(rows, BLACK); };
  trim.push(foil(0.27, y, zw, 0.13, span)); if (twin) trim.push(foil(0.11, y + 0.055, zw - 0.2, 0.5, span)); for (const s of [1, -1]) { body.push(plate2(twin ? [[zw + 0.15, y - 0.10], [zw - 0.24, y - 0.16], [zw - 0.32, y - 0.10], [zw - 0.32, y + 0.12], [zw - 0.16, y + 0.10], [zw + 0.13, y + 0.035]] : [[zw + 0.10, y - 0.05], [zw - 0.16, y - 0.085], [zw - 0.215, y - 0.05], [zw - 0.215, y + 0.055], [zw + 0.10, y + 0.025]], s * (span + 0.004), 0.009, BLACK));
    const x = s * Math.min(0.46, span * 0.55), f = B.top(x, zw + 0.2), b = B.top(x, zw + 0.06); trim.push(twin ? plate2([[zw + 0.30, f - 0.02], [zw + 0.06, Math.min(f, b) - 0.02], [zw + 0.13, y - 0.02], [zw + 0.06, y + 0.035], [zw - 0.05, y + 0.02], [zw - 0.05, y + 0.045], [zw + 0.08, y + 0.075], [zw + 0.20, y + 0.03]], x, 0.012, BLACK) : plate2([[zw + 0.24, f - 0.02], [zw + 0.02, Math.min(f, b) - 0.02], [zw - 0.05, y - 0.02], [zw + 0.06, y - 0.02]], x, 0.012, BLACK)); }
  return { body: join(body), trim: join(trim) };
}

// ---------- rims ----------
// All for a wheel of radius 1 that is 1 wide outwards; +x points away from the car.
function spoke(a, o, col = STEEL) { // o: r0 r1 (from hub to rim), w0 w1 (half width there), x0 x1 (how far out), d (thick), turn (how far it leans round), bow
  const n = 8, rows = []; for (let i = 0; i <= n; i++) { const t = i / n, r = o.r0 + (o.r1 - o.r0) * t, q = a + (o.turn || 0) * t, w = o.w0 + (o.w1 - o.w0) * (o.ease ? t ** o.ease : t), x = o.x0 + (o.x1 - o.x0) * t - (o.bow || 0) * Math.sin(Math.PI * t), c = Math.cos(q), s = Math.sin(q), P = (dx, side) => [x + dx, r * c - side * s, r * s + side * c], b = Math.min(w * 0.45, 0.02);
    rows.push([P(0, w - b), P(0, b - w), P(-0.03, -w), P(-o.d, -w * 0.72), P(-o.d, w * 0.72), P(-0.03, w)]); } return loft(rows, col);
}
const lathe = (pts, col, seg = 64) => { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2); g.computeVertexNormals(); return plain(g, col); };
const ringBand = (list, col) => list.slice(1).map((p, i) => lathe([list[i], p], col)); // every step of the profile with its own sharp edge
const TWO = Math.PI * 2, fan = (n, f) => Array.from({ length: n }, (_, i) => f(i * TWO / n, i)).flat();
const DEEP = [0.2, 0.205, 0.215];
export const RIMS = {
  five: { name: 'Fang 5', price: 700, make: () => fan(5, (a) => [spoke(a, { r0: 0.12, r1: 0.93, w0: 0.115, w1: 0.075, x0: 0.62, x1: 0.86, d: 0.24, bow: 0.05 })]) },
  split: { name: 'Twin 10', price: 1200, make: () => fan(5, (a) => [-1, 1].map((s) => spoke(a + s * 0.10, { r0: 0.13, r1: 0.93, w0: 0.05, w1: 0.036, x0: 0.60, x1: 0.88, d: 0.20, turn: s * 0.09, bow: 0.06 }))) },
  mesh: { name: 'Lattice', price: 1800, lip: 0.84, make: () => fan(12, (a) => [spoke(a, { r0: 0.14, r1: 0.54, w0: 0.034, w1: 0.03, x0: 0.60, x1: 0.68, d: 0.16 }), ...[-1, 1].map((s) => spoke(a, { r0: 0.52, r1: 0.88, w0: 0.026, w1: 0.024, x0: 0.68, x1: 0.70, d: 0.14, turn: s * TWO / 24 }))]) },
  turbine: { name: 'Turbine', price: 2400, make: () => fan(15, (a) => [spoke(a, { r0: 0.15, r1: 0.94, w0: 0.026, w1: 0.05, x0: 0.66, x1: 0.88, d: 0.18, turn: 0.42, bow: 0.05 })]) },
  dish: { name: 'Deep dish', price: 3200, lip: 0.70, make: () => fan(6, (a) => [spoke(a, { r0: 0.1, r1: 0.74, w0: 0.10, w1: 0.15, x0: 0.26, x1: 0.20, d: 0.22, bow: -0.06 })]) },
  aero: { name: 'Aero disc', price: 4200, make: () => [...ringBand([[0.12, 0.80], [0.5, 0.84], [0.60, 0.835]], STEEL), ...ringBand([[0.60, 0.835], [0.605, 0.7]], DEEP), ...fan(10, (a) => [spoke(a, { r0: 0.58, r1: 0.945, w0: 0.135, w1: 0.215, x0: 0.835, x1: 0.90, d: 0.1, turn: 0.10 })])] },
};
const RIMGEO = {}, CUT = new WeakMap();
function rimGeo(style, Ri, half, brake) { // Ri: where the tyre begins, half: from the middle of the wheel to its outer face
  const key = [style, Ri.toFixed(3), half.toFixed(3), brake].join(); if (RIMGEO[key]) return RIMGEO[key]; const S = RIMS[style], lip = S.lip || 0.93, parts = S.make();
  parts.push(...ringBand([[1.03, 0.90], [1.03, 1.02], [0.985, 1.02], [0.965, 0.98]], STEEL), ...ringBand([[0.965, 0.98], [lip, S.lip ? (style === 'dish' ? 0.12 : 0.66) : 0.84]], style === 'dish' || style === 'mesh' ? [0.8, 0.81, 0.84] : STEEL), ...ringBand([[lip, S.lip ? (style === 'dish' ? 0.12 : 0.66) : 0.84], [0.9 < lip ? 0.9 : lip, 0.1], [0.86, -0.9], [1.0, -1.0]], DEEP));
  if (brake) parts.push(...ringBand([[0.36, -0.06], [0.37, 0.0], [0.70, 0.0], [0.70, -0.12]], [0.3, 0.3, 0.31]), ...ringBand([[0, 0.12], [0.34, 0.1], [0.36, 0.0]], DEEP), ...ringBand([[0.68, -0.14], [0, -0.16]], DARK)); // this car's own disc went with its rims
  const hub = style === 'dish' ? 0.30 : style === 'aero' ? 0.80 : 0.62; parts.push(...ringBand([[0.17, hub - 0.2], [0.165, hub + 0.02], [0.10, hub + 0.05]], STEEL), ...ringBand([[0.10, hub + 0.05], [0.094, hub + 0.085], [0.0, hub + 0.09]], DARK)); if (style !== 'aero') for (let i = 0; i < 5; i++) { const a = (i + 0.5) * TWO / 5; parts.push(plain(new THREE.CylinderGeometry(0.02, 0.022, 0.07, 6).rotateZ(-Math.PI / 2).translate(hub + 0.045, Math.cos(a) * 0.132, Math.sin(a) * 0.132), DEEP)); }
  const g = join(parts).scale(half, Ri, Ri); g.computeVertexNormals(); g.fine = [g, g]; return (RIMGEO[key] = g);
}
const TYRE = /tyre|tire|tread|^Wheel_001$|^Material\.00[17]|phong2$|^surfaceShader9SG$/i, KEEP = /dis[ck]|caliper|pad|brake|susp/i, INRIM = { coaster: 0.62, baron: 0.79, tormenta: 0.80, vortex: 0.80, kitsune: 0.735 };
// some of this car's spokes were modelled as part of its body: they go when its rims go
function strip(car, body) { const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(); body.traverse((o) => { if (!o.isMesh || o.material.name !== 'Matte' || o.geometry.userData.lod >= 2) return; M.multiplyMatrices(inv, o.matrixWorld); const of = o.geometry, was = CUT.get(of);
  const cut = (g) => { const P = g.attributes.position, I = g.index, out = []; for (let t = 0; t < I.count; t += 3) { v.fromBufferAttribute(P, I.getX(t)).applyMatrix4(M); const y = v.y - car.model.wheelY, z = Math.abs(v.z - car.model.midZ) - car.wheelbase / 2; if (Math.abs(v.x) > 0.66 && Math.hypot(y, z) < car.wheelR * 0.8) continue; out.push(I.getX(t), I.getX(t + 1), I.getX(t + 2)); } const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(out); n.userData = { ...g.userData }; return n; };
  if (was) { o.geometry = was; return; } const n = cut(of); if (of.fine) n.fine = [n, of.fine[1] === of ? n : cut(of.fine[1])]; CUT.set(of, n); o.geometry = n; }); }
// Some models have their wheels leaning in the file. A leaning wheel wobbles as it turns and a new rim sits crooked in it, so it is
// set straight first: a tyre is narrowest along its own axle, and that direction is turned to the car's x axis.
const LEAN = /^(kitsune|toro|tormenta)$/, AWAY = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
function straighten(car, root) {
  if (!LEAN.test(car.id)) return; const inv = new THREE.Matrix4(), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(); root.updateMatrixWorld(true);
  for (const { spin } of root.userData.wheels) {
    const pts = []; inv.copy(spin.matrixWorld).invert();
    spin.traverse((o) => { if (!o.isMesh || o.geometry.userData.lod >= 2 || !TYRE.test([o.material].flat()[0].name || '')) return; M.multiplyMatrices(inv, o.matrixWorld); const P = o.geometry.attributes.position, n = Math.ceil(P.count / 4000); for (let k = 0; k < P.count; k += n) { p.fromBufferAttribute(P, k).applyMatrix4(M); pts.push(p.x, p.y, p.z); } });
    if (pts.length < 300) continue;
    const width = (a, b) => { const c = Math.sqrt(1 - a * a - b * b); let lo = 9, hi = -9; for (let k = 0; k < pts.length; k += 3) { const d = pts[k] * c + pts[k + 1] * a + pts[k + 2] * b; if (d < lo) lo = d; if (d > hi) hi = d; } return hi - lo; };
    let a = 0, b = 0, w = width(0, 0); for (let h = 0.06; h > 0.0015; h /= 2) for (let go = true; go;) { go = false; for (const [i, j] of AWAY) { const v = width(a + i * h, b + j * h); if (v < w - 1e-5) { w = v; a += i * h; b += j * h; go = true; break; } } }
    if (Math.hypot(a, b) < 0.012 || Math.hypot(a, b) > 0.15) continue;
    q.setFromUnitVectors(p.set(Math.sqrt(1 - a * a - b * b), a, b), new THREE.Vector3(1, 0, 0)); for (const o of spin.children) { o.position.applyQuaternion(q); o.quaternion.premultiply(q); o.updateMatrix(); }
  }
}
function fitRims(car, root, custom, mat) {
  const L = root.userData.levels, bx = new THREE.Box3(), M = new THREE.Matrix4(), inv = new THREE.Matrix4(), p = new THREE.Vector3(); root.updateMatrixWorld(true);
  if (car.id === 'baron') strip(car, root.children[0]);
  root.userData.wheels.forEach(({ spin, piv }, i) => {
    const sx = piv.position.x > 0 ? 1 : -1, old = []; let disc = false; let R = 0, X = 0; const tyres = []; inv.copy(spin.matrixWorld).invert();
    spin.traverse((o) => { if (!o.isMesh || o.geometry.userData.lod >= 2 || o.name === 'Cast' || o.material.visible === false) return; const n = [o.material].flat()[0].name || ''; M.multiplyMatrices(inv, o.matrixWorld); if (TYRE.test(n)) { tyres.push([o, M.clone()]); return; } if (KEEP.test(n)) { if (/dis[ck]/i.test(n)) disc = true; return; } o.geometry.boundingBox || o.geometry.computeBoundingBox(); bx.copy(o.geometry.boundingBox).applyMatrix4(M); if ((sx > 0 ? bx.max.x : -bx.min.x) > 0.03) old.push(o); });
    if (!tyres.length) return; const pts = []; for (const [o, m] of tyres) { const P = o.geometry.attributes.position; for (let k = 0; k < P.count; k++) { p.fromBufferAttribute(P, k).applyMatrix4(m); const r = Math.hypot(p.y, p.z), x = p.x * sx; pts.push(r, x); R = Math.max(R, r); X = Math.max(X, x); } }
    let Ri = R; for (let k = 0; k < pts.length; k += 2) if (pts[k + 1] > X * 0.72) Ri = Math.min(Ri, pts[k]); Ri = INRIM[car.id] ? INRIM[car.id] * R : Math.max(R * 0.66, Math.min(R * 0.86, Ri));
    for (const o of old) { o.visible = false; if (L) L.near = L.near.filter((q) => q !== o); } if (car.id === 'coaster' || car.id === 'baron') for (const [o] of tyres) o.geometry = only(o.geometry, Ri * 0.985);
    const m = new THREE.Mesh(rimGeo(custom.wheel, Ri, X * 0.97, !disc), mat); m.name = 'L0'; m.userData.kit = true; m.castShadow = false; if (sx < 0) m.rotation.y = Math.PI; m.rotation.x = i * 0.7; spin.add(m); L?.near.push(m);
  });
}
function only(g, r) { // the wheel is one piece here: keep the rubber
  if (CUT.has(g)) return CUT.get(g); const cut = (q) => { const P = q.attributes.position, I = q.index, out = []; for (let t = 0; t < I.count; t += 3) { let far = 0; for (let k = 0; k < 3; k++) { const i = I.getX(t + k); far = Math.max(far, Math.hypot(P.getY(i), P.getZ(i))); } if (far > r) out.push(I.getX(t), I.getX(t + 1), I.getX(t + 2)); } const c = new THREE.BufferGeometry(); for (const k in q.attributes) c.setAttribute(k, q.attributes[k]); c.setIndex(out); c.userData = { ...q.userData }; return c; };
  const c = cut(g); c.fine = g.fine ? [c, g.fine[1] === g ? c : cut(g.fine[1])] : undefined; CUT.set(g, c); return c;
}

// ---------- tailpipes ----------
// Where each car blows out: [x, height, radius of a tip that covers its own, half the gap of a pair], or for a car with three in the middle -1; a last 1: a single pipe on that side only
const PIPES = { comet: [0.054, 0.30, 0.05], brute: [0.385, 0.245, 0.055], wasp: [0.275, 0.205, 0.034, 0.036], vortex: [0, 0.38, 0.08], fiamma: [0.115, 0.416, 0.052, -1], tormenta: [0.155, 0.805, 0.08], monarch: [0, 0.36, 0.105], toro: [0.295, 0.616, 0.066], notte: [0.084, 0.355, 0.068], brio: [0.625, 0.334, 0.06, 0.062], outlaw: [0.65, 0.355, 0.06, 0.062], lynx: [0.07, 0.272, 0.052],
  regent: [0.58, 0.41, 0.06, 0.066], coaster: [0.45, 0.42, 0.058], hammer: [0.415, 0.37, 0.055], summit: [0.5, 0.434, 0.066, 0.068], bastion: [0.55, 0.33, 0.052], argent: [0.64, 0.316, 0.055, 0.06], kurier: [0.347, 0.31, 0.047, 0.05], baron: [0.588, 0.323, 0.05, 0.054], kanzler: [0.567, 0.323, 0.05, 0.054], falke: [0.58, 0.345, 0.055, 0.062], hopper: [0.498, 0.315, 0.046, 0, 1], kitsune: [0.43, 0.265, 0.066, 0, 1] };
export const PIPESETS = ['', 'steel', 'blue', 'cannon']; // one for every stage of the exhaust
function pipeParts(car, kind, B) {
  const [x0, y, r0, two, one] = PIPES[car.id] || [car.dims[0] * 0.28, 0.32, 0.05], big = kind === 'cannon', r = big ? (two > 0 ? r0 + two * 0.62 : two < 0 ? r0 * 1.12 : r0 * 1.28) : r0, xs = two < 0 ? [-x0, 0, x0] : (one ? [x0] : x0 ? [-x0, x0] : [0]).flatMap((x) => (two > 0 && !big ? [x - two, x + two] : [x])), trim = [], at = [];
  let zz = 9; for (const x of xs) for (let a = -0.03; a <= 0.03; a += STEP) for (let b = -0.03; b <= (car.id === 'bastion' ? 0.17 : 0.03); b += STEP) zz = Math.min(zz, B.rear(x + a, y + b)); if (zz > 5) zz = -car.dims[2] / 2 + 0.05;
  const heat = [[0.62, 0.63, 0.66], [0.66, 0.55, 0.36], [0.52, 0.26, 0.42], [0.20, 0.22, 0.62], [0.12, 0.38, 0.72]], hue = (t) => { if (kind === 'steel') return [0.85, 0.86, 0.88]; if (big) return t > 0.86 ? [0.8, 0.81, 0.84] : [0.05, 0.05, 0.055]; const q = Math.min(3.999, t * 4), i = q | 0, f = q - i; return heat[i].map((c, k) => c + (heat[i + 1][k] - c) * f); };
  for (const x of xs) { const L = 0.2, out = big ? 0.055 : 0.035, prof = []; for (let i = 0; i <= 10; i++) prof.push([r * (0.9 + 0.1 * Math.min(1, i / 3)), zz + L - (L + out) * i / 10, hue(i / 10)]); const e = zz - out; prof.push([r * 1.0, e - 0.005, hue(1)], [r * 0.965, e - 0.009, hue(1)], [r * 0.91, e - 0.004, hue(1)], [r * 0.89, e + 0.012, [0.12, 0.12, 0.125]], [r * 0.87, e + out - 0.004, [0.03, 0.03, 0.032]], [0, e + out - 0.004, [0.004, 0.004, 0.004]]);
    const N = 36, pos = [], col = [], idx = []; prof.forEach(([q, z, c]) => { for (let k = 0; k <= N; k++) { const a = k * TWO / N; pos.push(x + Math.cos(a) * q, y + Math.sin(a) * q, z); col.push(...c); } }); for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < N; k++) { const a = i * (N + 1) + k, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = geo(pos, idx, BLACK); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.deleteAttribute('uv'); trim.push(g); at.push([x, y, e]); }
  return { metal: join(trim), at };
}

// ---------- putting them on ----------
let weave = null; function carbon() { if (weave) return weave; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const up = (x + y) % 4 < 2, q = up ? g.createLinearGradient(x * 8, 0, x * 8 + 8, 0) : g.createLinearGradient(0, y * 8, 0, y * 8 + 8); q.addColorStop(0, '#9a9a9a'); q.addColorStop(0.5, up ? '#fff' : '#c4c4c4'); q.addColorStop(1, '#9a9a9a'); g.fillStyle = q; g.fillRect(x * 8, y * 8, 8, 8); } weave = new THREE.CanvasTexture(c); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.colorSpace = THREE.SRGBColorSpace; weave.anisotropy = 8; return weave; }
const MADE = {}; function metalMat(color, rough) { const m = new THREE.MeshStandardMaterial({ name: 'KitMetal', color, vertexColors: true, metalness: 0.92, roughness: rough, side: THREE.DoubleSide }); m.defines.LOCAL_PROBE = 1; return m; }
export function fitKit(car, root, body, custom, paint) { // after the wheels stand on their own, before the damage is laid over everything
  straighten(car, root);
  if (!canKit(car)) return; const jobs = [], K = custom.kit, W = custom.wing, T = custom.pipes; if (/^(street|track|wide)$/.test(K)) jobs.push(['kit', K, kitParts]); if (/^(duck|gt|twin)$/.test(W) && canWing(car)) jobs.push(['wing', W, wingParts]); if (/^(steel|blue|cannon)$/.test(T) && canPipe(car)) jobs.push(['pipes', T, pipeParts]);
  if (jobs.length) { const B = measure(car.id, body), trim = new THREE.MeshPhysicalMaterial({ name: 'KitTrim', map: carbon(), vertexColors: true, roughness: 0.42, metalness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.08, side: THREE.DoubleSide }); trim.defines.LOCAL_PROBE = 1; const skin = paint(); skin.side = THREE.DoubleSide;
    for (const [what, id, make] of jobs) { const G = (MADE[car.id + what + id] ||= make(car, id, B)); if (G.at) root.userData.pipes = G.at.map(([x, y, z]) => [x, y + body.position.y, z + body.position.z]); for (const [g, m] of [[G.body, skin], [G.trim, trim], [G.metal, G.metal && metalMat('#ffffff', 0.2)]]) if (g) { const o = new THREE.Mesh(g, m); o.name = 'Kit'; o.userData.kit = true; o.castShadow = true; body.add(o); } } }
  if (K === 'wide') for (const w of root.userData.wheels) w.piv.position.x += Math.sign(w.piv.position.x) * 0.032; // wider arches want wider wheels
  if (RIMS[custom.wheel] && canRim(car)) { fitRims(car, root, custom, metalMat(new THREE.Color(custom.rims).multiplyScalar(1.45), 0.24)); }
}
