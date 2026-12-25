// Ordinary road cars for traffic: one smooth skin per car with cut-in glass, wheel arches, lamps and trim.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// glow codes shared with propMaterial: 2 tail lamp, 3 head lamp, 4 glass
const sm = (t) => t * t * (3 - 2 * t);
function curve(keys) { return (z) => { if (z <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) { const [a, p] = keys[i - 1], [b, q] = keys[i]; return p + (q - p) * sm((z - a) / (b - a)); } return keys.at(-1)[1]; }; }
const line = (keys) => (z) => { if (z <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (z <= keys[i][0]) { const [a, p] = keys[i - 1], [b, q] = keys[i]; return p + (q - p) * (z - a) / (b - a); } return keys.at(-1)[1]; };
// z runs from the tail (negative) to the nose; screen: [rear glass base, rear roof edge, front roof edge, windscreen base]
const KIND = [
  { L: 4.7, W: 0.92, belt: 0.93, hood: 0.88, boot: 0.98, roof: 1.42, scr: [-1.78, -1.02, 0.28, 1.12], wh: [-1.42, 1.42], r: 0.335 }, // saloon
  { L: 4.5, W: 0.94, belt: 1.05, hood: 1.02, boot: 1.12, roof: 1.68, scr: [-2.08, -1.72, 0.34, 1.08], wh: [-1.34, 1.38], r: 0.37 }, // SUV
  { L: 5.1, W: 0.97, belt: 1.18, hood: 1.12, boot: 1.24, roof: 2.02, scr: [-2.5, -2.36, 1.02, 1.72], wh: [-1.55, 1.62], r: 0.36 }, // van
];
export function roadCar(kind = 0, lite = false) { // lite: for the parked cars, seen from further off
  const K = KIND[kind], h = K.L / 2, [r0, r1, f1, f0] = K.scr, ar = K.r + 0.075, mid = (r1 + f1) / 2 - 0.05;
  const zs = new Set([-h, -h + 0.05, -h + 0.13, -h + 0.28, r0, r1, r0 + (r1 - r0) * 0.5, r1 + 0.1, mid - 0.05, mid + 0.05, f1 - 0.1, f1, f1 + (f0 - f1) * 0.5, f0, f0 + 0.35, h - 0.62, h - 0.36, h - 0.2, h - 0.09, h - 0.03, h]); if (kind !== 1) zs.add(r1 + 0.55);
  for (const w of K.wh) for (let i = 0, n = lite ? 5 : 8; i <= n; i++) zs.add(w + ar * Math.cos(i * Math.PI / n)); let Z = [...zs].sort((a, b) => a - b); Z = Z.filter((z, i) => !i || z - Z[i - 1] > 0.022 || K.scr.includes(z));
  const wide = curve([[-h, K.W * 0.8], [-h + 0.28, K.W * 0.955], [-h + 1.1, K.W], [h - 1.1, K.W], [h - 0.45, K.W * 0.95], [h - 0.12, K.W * 0.82], [h, K.W * 0.66]]);
  const shoulder = curve([[-h, K.boot - 0.16], [-h + 0.3, K.boot - 0.05], [r0 + 0.5, K.belt + 0.02], [f0, K.belt - 0.03], [h - 0.5, K.hood - 0.13], [h, K.hood - 0.34]]), deck = curve([[-h, K.boot - 0.1], [-h + 0.12, K.boot], [r0, K.boot + 0.02], [f0, K.hood + 0.03], [h - 0.55, K.hood - 0.06], [h - 0.12, K.hood - 0.22], [h, K.hood - 0.32]]);
  const cab = line([[r0, 0], [r1, 1], [f1, 1], [f0, 0]]), crown = curve([[r1, K.roof - 0.03], [mid, K.roof], [f1, K.roof - 0.04]]), floor = curve([[-h, 0.38], [-h + 0.3, 0.27], [-h + 0.9, 0.2], [h - 0.9, 0.2], [h - 0.2, 0.22], [h, 0.27]]);
  const M = 13, P = Z.map((z) => { // half section, from under the sill to the middle of the roof
    const w = wide(z), s = shoulder(z), d = deck(z), c = cab(z), top = d + (crown(z) - d) * c, lean = K.W * (kind === 2 ? 0.12 : 0.24); let arch = 0; for (const q of K.wh) { const k = ar * ar - (z - q) ** 2; if (k > 0) arch = Math.max(arch, K.r + Math.sqrt(k)); } const b = Math.max(floor(z), arch), up = (y) => Math.max(y, b + 0.004), wb = w * 0.93, wt = Math.min(wb, K.W * 0.93 - lean) * c + wb * 0.82 * (1 - c), lift = arch ? 0.022 : 0; // arches stand out a little
    return [[w * 0.6, Math.max(b, 0.2)], [w * 0.95 + lift, b], [w + lift, up(b + 0.06)], [w * 1.005 + lift * 0.6, up(0.2 + (s - 0.2) * 0.62)], [w * 0.985, up(0.2 + (s - 0.2) * 0.84)], [w * 0.965, up(s)], [wb, up(s + 0.035)], [wb - (wb - wt) * 0.1, s + 0.05 + (top - s - 0.1) * 0.12 * c], [wt + (wb - wt) * 0.1 * c, Math.max(s + 0.045, s + 0.05 + (top - s - 0.05) * (0.5 + 0.36 * c))], [wt * 0.95, Math.max(s + 0.05, top - 0.035 * (0.6 + c))], [wt * 0.8, top - 0.006], [wt * 0.42, top + 0.016], [0, top + 0.022]];
  });
  const at = (i, j) => { const [x, y] = P[i][j]; return [x, y, Z[i]]; }, nor = P.map((row, i) => row.map((_, j) => { const a = at(Math.max(0, i - 1), j), b = at(Math.min(Z.length - 1, i + 1), j), c = at(i, Math.max(0, j - 1)), d = at(i, Math.min(M - 1, j + 1)); const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; const n = new THREE.Vector3(v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]); if (j === M - 1) n.x = 0; if (i === 0) n.z -= n.length() * 0.8; if (i === Z.length - 1) n.z += n.length() * 0.8; return n.normalize(); }));
  const pos = [], nrm = [], col = [], aE = [], C = { body: [1, 1, 1], glass: [0.012, 0.016, 0.02], trim: [0.018, 0.018, 0.02], tail: [0.12, 0.006, 0.008], head: [0.75, 0.79, 0.84] };
  const emit = (v, n, k) => { pos.push(...v); nrm.push(...n); col.push(...C[k]); aE.push(k === 'body' ? 1 : 0, k === 'glass' ? 4 : k === 'tail' ? 2 : k === 'head' ? 3 : 0); };
  const quad = (a, b, c, d, na, nb, nc, nd, k) => { for (const s of [1, -1]) { const f = (p) => [p[0] * s, p[1], p[2]], g = (q) => [q.x * s, q.y, q.z], T = s < 0 ? [[a, na], [c, nc], [b, nb], [b, nb], [c, nc], [d, nd]] : [[a, na], [b, nb], [c, nc], [b, nb], [d, nd], [c, nc]]; for (const [p, q] of T) emit(f(p), g(q), k); } };
  for (let i = 0; i < Z.length - 1; i++) for (let j = 0; j < M - 1; j++) {
    const z = (Z[i] + Z[i + 1]) / 2, side = j === 7, screen = j >= 9, c = cab(z); let k = 'body';
    if (j <= 1) k = 'trim'; else if (side && z > r0 + (r1 - r0) * 0.5 && z < f1 + (f0 - f1) * 0.5) k = z > mid - 0.05 && z < mid + 0.05 || (kind === 2 && z < mid - 0.05) ? (kind === 2 && z < mid - 0.05 ? 'body' : 'trim') : 'glass'; else if (screen && c > 0.02 && c < 0.98) k = kind === 2 && z < 0 ? 'body' : 'glass'; else if (j === 6 && c > 0.4) k = 'trim';
    if ((j === 3 || j === 4) && z < -h + 0.27) k = 'tail'; if (j === 4 && z > h - 0.6 && z < h - 0.03) k = 'head'; if (j === 2 && (z > h - 0.09 || z < -h + 0.05)) k = 'trim';
    quad(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), nor[i][j], nor[i][j + 1], nor[i + 1][j], nor[i + 1][j + 1], k);
  }
  for (const [i, dir] of [[0, -1], [Z.length - 1, 1]]) for (let j = 0; j < M - 1; j++) { const a = at(i, j), b = at(i, j + 1), n = new THREE.Vector3(0, 0, dir), k = dir > 0 ? (j < 4 ? 'trim' : 'body') : j < 2 ? 'trim' : 'body', m = (p) => [0, p[1], p[2]]; if (dir > 0) quad(a, b, m(a), m(b), n, n, n, n, k); else quad(m(a), m(b), a, b, n, n, n, n, k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(aE, 2));
  const part = (q, c, e = 0) => { q = q.index ? q.toNonIndexed() : q; const n = q.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n * 2), t = c === 'body', k = new THREE.Color(t ? '#fff' : c); for (let i = 0; i < n; i++) { a.set([k.r, k.g, k.b], i * 3); b[i * 2] = t ? 1 : 0; b[i * 2 + 1] = e; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.setAttribute('aE', new THREE.BufferAttribute(b, 2)); q.deleteAttribute('uv'); return q; };
  const box = (w, y, l, x, yy, z, c, e) => part(new THREE.BoxGeometry(w, y, l).translate(x, yy, z), c, e), out = [g];
  for (const z of K.wh) { out.push(part(new THREE.CylinderGeometry(ar + 0.012, ar + 0.012, K.W * 1.93, 16, 1, true).rotateZ(Math.PI / 2).translate(0, K.r, z), '#050506')); out.at(-1).scale(1, 1, -1).translate(0, 0, 2 * z); // the dark well, seen from inside
    for (const s of [1, -1]) { const x = s * (K.W - 0.115); out.push(part(new THREE.CylinderGeometry(K.r, K.r, 0.2, lite ? 12 : 20).rotateZ(Math.PI / 2).translate(x, K.r, z), '#0b0b0c'), part(new THREE.CylinderGeometry(K.r * 0.66, K.r * 0.66, 0.02, lite ? 10 : 18).rotateZ(Math.PI / 2).translate(x + s * 0.095, K.r, z), '#17181a')); for (let i = 0; i < 5; i++) out.push(part(new THREE.BoxGeometry(0.03, K.r * 0.62, 0.07).translate(0, K.r * 0.32, 0).rotateX(i * Math.PI * 0.4).translate(x + s * 0.105, K.r, z), '#a9aeb4')); if (!lite) out.push(part(new THREE.TorusGeometry(K.r * 0.65, 0.018, 5, 20).rotateY(Math.PI / 2).translate(x + s * 0.1, K.r, z), '#a9aeb4')); } }
  for (const s of [1, -1]) { const m = new THREE.SphereGeometry(0.12, 8, 6).scale(0.85, 0.62, 0.6).translate(s * (K.W + 0.07), K.belt + 0.13, f0 - 0.22); out.push(part(m, 'body'), box(0.34, 0.13, 0.05, s * K.W * 0.62, K.boot - 0.25, -h, '#5a0a0c', 2)); }
  out.push(box(K.W * 0.9, 0.022, 0.03, 0, K.boot - 0.2, -h, '#5a0a0c', 2), box(0.5, 0.11, 0.02, 0, K.boot - 0.4, -h - 0.012, '#cfd2cc'), box(0.46, 0.1, 0.02, 0, 0.42, h + 0.012, '#cfd2cc'), box(K.W * 0.9, 0.025, 0.02, 0, K.hood - 0.4, h + 0.01, '#9aa0a6'));
  return mergeGeometries(out);
}
