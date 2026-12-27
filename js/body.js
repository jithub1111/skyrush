// Heads and clothes. Every head fits every outfit of its kind: the file of a head knows, for each outfit, what of its neck to leave out below the collar
// and brings the strip of skin that closes the gap (made by tools/people/join.py). Both parts hang on one skeleton.
import * as THREE from 'three';
export const DIR = './models/people/';
const files = {}; export const get = (n) => (files[n] ||= fetch(DIR + n + '.json').then((r) => { if (!r.ok) throw new Error(n); return r.json(); }).catch((e) => { delete files[n]; throw e; }));
export const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export async function picture(s, linear) { // a picture that travels inside the file
  const u = URL.createObjectURL(new Blob([raw(s, Uint8Array)], { type: 'image/webp' })); try { const t = await new THREE.TextureLoader().loadAsync(u); t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; } finally { URL.revokeObjectURL(u); }
}
const open = (d, n = d.n) => { const P = raw(d.pos, Uint16Array), V = raw(d.uv, Uint16Array), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) pos[i] = d.lo[i % 3] + P[i] / 65535 * d.sz[i % 3]; for (let i = 0; i < n * 2; i++) uv[i] = V[i] / 65535 * 3 - 1; return { n, pos, uv, nor: raw(d.nor, Int8Array), ji: raw(d.ji, Uint8Array), jw: raw(d.jw, Uint8Array), idx: raw(d.idx, Uint16Array), groups: d.groups }; };
const put = (a, b) => { const o = new a.constructor(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
export function headMesh(d, fit) {
  const s = open(d), k = d.necks[fit] || {}, more = [['ao', 1, true, raw(d.ao, Uint8Array)], ['mk', 4, true, raw(d.mk, Int8Array)], ['tint', 3, true, new Uint8Array(s.n * 3).fill(128)]];
  if (k.n) {
    const n0 = s.n, P = raw(k.pos, Int16Array), V = raw(k.uv, Uint16Array), pos = new Float32Array(k.n * 3), uv = Float32Array.from(V, (v) => v / 65535 * 3 - 1), gone = raw(k.drop, Uint8Array), I = []; for (let i = 0; i < k.n * 3; i++) pos[i] = d.lo[i % 3] + P[i] / 100; k.frm.forEach((v, i) => { for (let c = 0; c < 3; c++) pos[i * 3 + c] = s.pos[v * 3 + c]; });
    const h = s.groups[0]; for (let i = 0; i < h; i += 3) if (!(gone[i / 24 | 0] >> (i / 3 & 7) & 1)) I.push(s.idx[i], s.idx[i + 1], s.idx[i + 2]); for (const v of raw(k.idx, Uint16Array)) I.push(v + n0); const first = I.length; for (let i = h; i < s.idx.length; i++) I.push(s.idx[i]); s.idx = Uint16Array.from(I); s.groups = [first, ...s.groups.slice(1)];
    const hv = raw(k.hv, Uint16Array), ht = raw(k.ht, Uint8Array); hv.forEach((v, i) => { for (let c = 0; c < 3; c++) more[2][3][v * 3 + c] = ht[i * 3 + c]; }); // its colour drifts to that of the body
    s.pos = put(s.pos, pos); s.uv = put(s.uv, uv); s.nor = put(s.nor, raw(k.nor, Int8Array)); s.ji = put(s.ji, raw(k.ji, Uint8Array)); s.jw = put(s.jw, raw(k.jw, Uint8Array)); more[0][3] = put(more[0][3], raw(k.ao, Uint8Array)); more[1][3] = put(more[1][3], new Int8Array(k.n * 4)); more[2][3] = put(more[2][3], raw(k.tint, Uint8Array)); s.n += k.n;
  }
  return finer(s, more);
}
export function bodyMesh(d, over) { // over: a garment on it. What lies well under the cloth is left out, and near a hem the skin goes down a little
  const s = open(d); if (over) { const gone = raw(over.drop, Uint8Array), low = raw(over.sink, Uint8Array), J = []; for (let i = 0; i < s.idx.length; i += 3) if (!(gone[i / 24 | 0] >> (i / 3 & 7) & 1)) J.push(s.idx[i], s.idx[i + 1], s.idx[i + 2]); s.idx = Uint16Array.from(J); s.groups = [J.length]; for (let v = 0; v < s.n; v++) for (let c = 0; c < 3; c++) s.pos[v * 3 + c] -= s.nor[v * 3 + c] / 127 * low[v] / 200; }
  let a = 0, b = 0; const I = s.idx, P = s.pos, T = s.uv; for (let i = 0; i < I.length; i += 3) { const [x, y, z] = [I[i], I[i + 1], I[i + 2]], e = [0, 1, 2].map((c) => P[y * 3 + c] - P[x * 3 + c]), f = [0, 1, 2].map((c) => P[z * 3 + c] - P[x * 3 + c]); a += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]); b += Math.abs((T[y * 2] - T[x * 2]) * (T[z * 2 + 1] - T[x * 2 + 1]) - (T[z * 2] - T[x * 2]) * (T[y * 2 + 1] - T[x * 2 + 1])); }
  const g = finer(s, [['ao', 1, true, raw(d.ao, Uint8Array)], ['fab', 1, false, raw(d.fab, Uint8Array)]]); g.userData.cm = Math.sqrt(a / b); return g; // how many centimetres of cloth one width of the picture is
}
// The recorded bodies are fairly coarse. Every triangle becomes four, and the new points lie on the curve that the directions of the surface describe,
// so shoulders, heads and hands get a round outline. Points at the same place stay together, so nothing tears at the seams.
function finer(d, more) {
  const n0 = d.n, pos = d.pos, uv = d.uv, N = d.nor, ji = d.ji, jw = d.jw, I = d.idx, key = new Map(), at = new Uint32Array(n0), sum = []; for (let v = 0; v < n0; v++) { const k = `${pos[v * 3].toFixed(2)},${pos[v * 3 + 1].toFixed(2)},${pos[v * 3 + 2].toFixed(2)}`; let g = key.get(k); if (g === undefined) { key.set(k, (g = sum.length)); sum.push([0, 0, 0]); } at[v] = g; for (let c = 0; c < 3; c++) sum[g][c] += N[v * 3 + c]; } for (const q of sum) { const l = Math.hypot(...q) || 1; q[0] /= l; q[1] /= l; q[2] /= l; }
  const P = [...pos], T = [...uv], Q = [...N], J = [...ji], W = [...jw], X4 = more.map((m) => [...m[3]]), mids = new Map(); let n = n0;
  const mid = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let v = mids.get(k); if (v !== undefined) return v; v = n++; mids.set(k, v); const na = sum[at[a]], nb = sum[at[b]], m = [0, 1, 2].map((c) => (pos[a * 3 + c] + pos[b * 3 + c]) / 2), da = [0, 1, 2].reduce((t, c) => t + (m[c] - pos[a * 3 + c]) * na[c], 0), db = [0, 1, 2].reduce((t, c) => t + (m[c] - pos[b * 3 + c]) * nb[c], 0), flat = na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2] < 0.1 ? 0 : 0.36;
    for (let c = 0; c < 3; c++) { P.push(m[c] - flat * (da * na[c] + db * nb[c])); Q.push((N[a * 3 + c] + N[b * 3 + c]) / 2); } const l = Math.hypot(Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]) || 1; for (let c = 0; c < 3; c++) Q[v * 3 + c] *= 127 / l; T.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); more.forEach(([, z, , A], i) => { for (let c = 0; c < z; c++) X4[i].push((A[a * z + c] + A[b * z + c]) / 2); });
    const w = new Map(); for (const q of [a, b]) for (let c = 0; c < 4; c++) if (jw[q * 4 + c]) w.set(ji[q * 4 + c], (w.get(ji[q * 4 + c]) || 0) + jw[q * 4 + c]); const L = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((x, y) => x + y[1], 0); while (L.length < 4) L.push([0, 0]); const o = L.map((x) => Math.round(x[1] / t * 255)); o[0] += 255 - o[0] - o[1] - o[2] - o[3]; for (const x of L) J.push(x[0]); W.push(...o); return v; };
  const X = []; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], p = mid(a, b), q = mid(b, c), r = mid(c, a); X.push(a, p, r, p, b, q, r, q, c, p, q, r); }
  const g = new THREE.BufferGeometry(), set = (k, A, z, one) => g.setAttribute(k, new THREE.BufferAttribute(A, z, one)); set('position', new Float32Array(P), 3); set('normal', new Int8Array(Q), 3, true); set('uv', new Float32Array(T), 2); set('skinIndex', new Uint8Array(J), 4); set('skinWeight', new Uint8Array(W), 4, true); more.forEach(([k, z, one, A], i) => set(k, new A.constructor(X4[i]), z, one));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(X) : new Uint16Array(X), 1)); let s = 0; d.groups.forEach((c, i) => { g.addGroup(s * 4, c * 4, i); s += c; }); return g;
}
