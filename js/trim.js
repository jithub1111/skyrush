// Real mouldings on the buildings close to the player: window surrounds, sills, keystones, cornices, sunshades, shop pilasters, doors, drainpipes.
// The facade shader (citymats.js) draws windows and shops on flat walls; this file works out the same grid and sets real geometry on it. A few buildings
// around the camera have it at any time, further out the pieces would be smaller than a dot of the screen.
import * as THREE from 'three';
import { outlinePath, narrow } from './skyline.js';
import { send } from './cull.js';

const col = new THREE.Color(), LEDGE = 4.8; // height of the street level
// A piece: triangles in plain lists. Making them by hand is ten times as quick as box geometries, and buildings have to appear without a hitch
class Piece {
  constructor(c, em = 0) { this.p = []; this.n = []; this.c = []; this.e = []; this.t = c === 'body' ? 1 : 0; const k = tone(c === 'body' ? '#ffffff' : c); this.r = k.r; this.g = k.g; this.b = k.b; this.em = em; }
  quad(a, b, c, d, x, y, z) { for (const v of [a, b, c, a, c, d]) { this.p.push(v[0], v[1], v[2]); this.n.push(x, y, z); this.c.push(this.r, this.g, this.b); this.e.push(this.t, this.em); } return this; }
  from(geo) { const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, N = g.attributes.normal.array; for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.c.push(this.r, this.g, this.b); this.e.push(this.t, this.em); } return this; }
  translate(x, y, z) { const p = this.p; for (let i = 0; i < p.length; i += 3) { p[i] += x; p[i + 1] += y; p[i + 2] += z; } return this; }
  rotateY(a) { const C = Math.cos(a), S = Math.sin(a); for (const q of [this.p, this.n]) for (let i = 0; i < q.length; i += 3) { const x = q[i], z = q[i + 2]; q[i] = x * C + z * S; q[i + 2] = z * C - x * S; } return this; }
  rotateZ(a) { const C = Math.cos(a), S = Math.sin(a); for (const q of [this.p, this.n]) for (let i = 0; i < q.length; i += 3) { const x = q[i], y = q[i + 1]; q[i] = x * C - y * S; q[i + 1] = x * S + y * C; } return this; }
  mirror() { const { p, n } = this; for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i]; } for (let i = 0; i < p.length; i += 9) for (const q of [p, n]) for (let k = 0; k < 3; k++) { const t = q[i + 3 + k]; q[i + 3 + k] = q[i + 6 + k]; q[i + 6 + k] = t; } return this; } // left and right swapped, faces still outward
  flat() { const keep = []; for (let i = 0; i < this.n.length; i += 9) if (this.n[i + 1] < 0.9) keep.push(i); for (const k of ['p', 'n', 'c']) { const a = this[k]; this[k] = keep.flatMap((i) => a.slice(i, i + 9)); } this.e = keep.flatMap((i) => this.e.slice(i / 3 * 2, i / 3 * 2 + 6)); return this; } // without the faces that look up
  span() { let a = 1e9, b = -1e9; for (let i = 0; i < this.p.length; i += 3) { a = Math.min(a, this.p[i]); b = Math.max(b, this.p[i]); } return [a, b]; }
}
const TONES = new Map(), tone = (c) => { let k = TONES.get(c); if (!k) { if (TONES.size > 400) TONES.clear(); TONES.set(c, k = new THREE.Color(c)); } return k; };
const paint = (geo, c, em) => new Piece(c, em).from(geo);
function merge(L) { let n = 0; for (const q of L) n += q.p.length / 3; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), E = new Float32Array(n * 2); let o = 0; for (const q of L) { P.set(q.p, o * 3); N.set(q.n, o * 3); C.set(q.c, o * 3); E.set(q.e, o * 2); o += q.p.length / 3; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aE', new THREE.BufferAttribute(E, 2)); return g; }
// a block on the wall: x along the wall, y up, standing out from z0 to z1. The side that touches the wall is left out
function block(w, h, z0, z1, x, y, c, em) {
  const a = x - w / 2, b = x + w / 2, t = y + h, q = new Piece(c, em); q.quad([a, y, z1], [b, y, z1], [b, t, z1], [a, t, z1], 0, 0, 1).quad([b, y, z1], [b, y, z0], [b, t, z0], [b, t, z1], 1, 0, 0).quad([a, y, z0], [a, y, z1], [a, t, z1], [a, t, z0], -1, 0, 0).quad([a, t, z1], [b, t, z1], [b, t, z0], [a, t, z0], 0, 1, 0).quad([a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1], 0, -1, 0);
  return z0 > 0.001 ? q.quad([b, y, z0], [a, y, z0], [a, t, z0], [b, t, z0], 0, 0, -1) : q;
}
const tube = (r, h, x, y, z, c, n = 6) => paint(new THREE.CylinderGeometry(r, r, h, n, 1, true).translate(x, y + h / 2, z), c);

// what the shader draws: cell width and floor height for a wall of length L
const NORM = (v) => v - Math.floor(v);
const h11 = (p) => { p = NORM(p * 0.1031); p *= p + 33.33; p *= p + p; return NORM(p); };
const CW = [1.55, 3.1, 2.9, 4.2, 1.9, 2.4, 5.6, 1.9], FH = [3.9, 3.5, 3.5, 3.2, 3.2, 3.2, 3.2, 3.2];
export function gridOf(st, H, L) {
  const mg = st < 1 || st === 6 ? 0.15 : 0.7, HH = Math.max(H - LEDGE - (st < 1 ? 0 : 0.8), 3), rows = Math.max(1, Math.floor(HH / FH[st])), fh = HH / rows, cols = Math.max(1, Math.floor((L - 2 * mg) / CW[st])), bw = (L - 2 * mg) / cols;
  const o = [[0.04, 0, bw - 0.04, fh - 0.06], [0.12, 0.95, bw - 0.12, fh - 0.45], [0.75, 0.85, bw - 0.75, fh - 0.55], [0.5, 0.12, bw - 0.5, fh - 0.5], [0.3, 0.5, bw - 0.3, fh - 0.3], [0.52, 0.7, bw - 0.52, fh - 0.25], [0.03, 1.05, bw - 0.03, fh - 0.42], [0.5, 0.62, bw - 0.5, fh - 0.08]][st]; return { mg, rows, fh, cols, bw, o };
}

// one window with everything around it, drawn from the middle of its cell; kd picks the design
// plain: the same for further away, without what is smaller than a dot there and without the upper sides
function windowSet(st, g, kd, c, light, plain, rail = true) {
  const { o, fh, bw } = g, w = o[2] - o[0], y0 = o[1], y1 = o[3], P = [], add = (...a) => { if (!plain || a[0] * a[1] > 0.09) P.push(block(...a)); }, stone = light, both = (f) => { f(-1); f(1); };
  if (st === 2) {
    add(w + 0.34, 0.1, 0, 0.19, 0, y0 - 0.1, stone); add(w + 0.22, 0.08, 0, 0.12, 0, y0 - 0.18, stone); both((s) => add(0.12, 0.2, 0, 0.13, s * (w / 2 - 0.05), y0 - 0.38, stone));
    if (kd === 0) { add(w + 0.3, 0.24, 0, 0.1, 0, y1, stone); add(0.26, 0.36, 0, 0.16, 0, y1 - 0.03, stone); }
    else if (kd === 1) { both((s) => { add(0.13, y1 - y0, 0, 0.08, s * (w / 2 + 0.07), y0, stone); add(0.16, 0.22, 0, 0.16, s * (w / 2 + 0.07), y1, stone); }); add(w + 0.3, 0.2, 0, 0.1, 0, y1, stone); add(w + 0.56, 0.09, 0, 0.26, 0, y1 + 0.22, stone); add(w + 0.44, 0.06, 0, 0.18, 0, y1 + 0.16, stone); }
    else { const n = 7; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, q = block(w / n * 1.08, 0.3, 0, i === 3 ? 0.17 : 0.1, 0, 0, stone).rotateZ(-t * 0.55); q.translate(t * w * 1.08, y1 - 0.02 + 0.13 * (1 - 4 * t * t), 0); P.push(q); } }
    if (kd === 1 && g.shut) both((s) => { const x = s * (w / 2 + 0.4), sw = 0.42, h = y1 - y0; add(0.05, h, 0, 0.07, x - sw / 2, y0, 'body'); add(0.05, h, 0, 0.07, x + sw / 2, y0, 'body'); if (plain) add(sw, h, 0, 0.045, x, y0, 'body'); else for (let i = 0; i < 9; i++) add(sw, h / 9 * 0.62, 0, 0.05, x, y0 + (i + 0.2) * h / 9, 'body'); });
  } else if (st === 1) {
    add(w + 0.2, 0.12, 0, 0.2, 0, y0 - 0.12, stone); both((s) => { add(0.14, y1 - y0, 0, 0.12, s * (w / 2 - 0.01), y0, stone); }); add(w + 0.24, 0.16, 0, 0.12, 0, y1, stone); add(w + 0.24, 0.06, 0, 0.2, 0, y1 + 0.16, stone); add(w * 0.8, Math.max(0.12, y0 - 0.34), 0, 0.05, 0, 0.12, stone); add(w * 0.8 - 0.24, Math.max(0.06, y0 - 0.58), 0, 0.085, 0, 0.24, c);
  } else if (st === 4) {
    both((s) => add(0.07, y1 - y0 + 0.14, 0, 0.16, s * (w / 2 + 0.03), y0 - 0.07, '#33373b')); add(w + 0.13, 0.07, 0, 0.16, 0, y1, '#33373b'); add(w + 0.13, 0.07, 0, 0.2, 0, y0 - 0.07, '#33373b'); if (kd) add(0.05, fh, 0, 0.1, bw / 2 - 0.02, 0, light);
  } else if (st === 5) {
    add(w + 0.1, 0.1, 0, 0.16, 0, y0 - 0.1, stone); const h = y0 - 0.2, n = 5; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; add(w / n * 0.5, h * (kd ? 0.94 : 0.94 - Math.abs(t) * 0.7), 0, 0.09 + (kd ? 0.05 * (1 - 2 * Math.abs(t)) : 0.03), t * w, 0, stone); } add(w, 0.12, 0, 0.1, 0, y1 + 0.04, stone);
  } else if (st === 6) {
    if (kd === 0) for (const [y, d] of [[y1 + 0.02, 0.62], [y1 - 0.14, 0.62], [y1 - 0.3, 0.62]]) { const q = paint(new THREE.BoxGeometry(bw, 0.035, d * 0.42).rotateX(0.5).translate(0, y, 0.32 + (y1 - y) * 0.5), '#c4c8cb'); P.push(q); } else add(bw, 0.07, 0, 0.42, 0, y1, light);
    for (const x of [-bw / 2 + 0.03, 0]) add(0.07, y1 - y0 + 0.2, 0, kd === 2 ? 0.34 : 0.14, x, y0 - 0.1, kd === 2 ? light : '#5a6066'); add(bw, 0.06, 0, 0.1, 0, y0 - 0.06, light); if (kd === 0) both((s) => add(0.05, 0.06, 0, 0.6, s * bw * 0.25, y1 + 0.08, '#8b9094'));
  } else if (st === 0) { add(0.055, fh, 0, 0.13, -bw / 2, 0, '#9aa1a7'); add(bw, 0.07, 0, 0.1, 0, fh - 0.08, '#9aa1a7'); if (kd) add(bw, 0.05, 0, 0.07, 0, fh - 0.98, '#8b9299'); }
  else if (st === 3) { add(w + 0.1, 0.08, 0, 0.07, 0, y1, light); both((s) => add(0.08, y1 - y0, 0, 0.07, s * (w / 2 + 0.03), y0, light)); if (!rail) { add(w, 0.05, 0, 0.13, 0, y0 + 1, '#434a50'); add(w, 0.05, 0, 0.13, 0, y0 + 0.5, '#434a50'); add(w + 0.2, 0.1, 0, 0.22, 0, y0 - 0.1, light); } else add(0.05, 1.0, 1.36, 1.46, -bw / 2, 0.18, '#5e676d'); if (rail) add(0.05, 1.0, 1.36, 1.46, 0, 0.18, '#5e676d'), add(bw * 0.92, 0.05, 1.36, 1.47, 0, 1.13, '#434a50'); }
  else if (st === 7) { add(0.62, fh, 0, 0.42, -bw / 2, 0, light); add(w, 0.07, 0, 0.1, 0, y0 - 0.06, light); }
  if (plain) for (const q of P) q.flat(); return P.length ? merge(P) : null;
}
// things some windows have
const EXTRA = {
  ac: () => merge([block(0.72, 0.44, 0, 0.42, 0, 0.02, '#c9c7bf'), block(0.6, 0.3, 0.42, 0.435, 0, 0.09, '#5b5d5c'), ...[0, 1, 2, 3].map((i) => block(0.6, 0.018, 0.435, 0.45, 0, 0.13 + i * 0.07, '#c9c7bf')), block(0.05, 0.05, 0, 0.4, 0.25, -0.05, '#6c6f70'), block(0.05, 0.05, 0, 0.4, -0.25, -0.05, '#6c6f70')]),
  box: () => merge([block(1.15, 0.2, 0.02, 0.26, 0, 0, '#5d3a27'), ...Array.from({ length: 11 }, (_, i) => paint(new THREE.IcosahedronGeometry(0.1 + 0.03 * (i % 3), 0).translate(-0.5 + i * 0.1, 0.25 + 0.05 * (i % 2), 0.14 + 0.05 * ((i * 7) % 3 - 1)), i % 4 === 1 ? 'body' : ['#33521f', '#3e6127', '#2b481c'][i % 3]))]),
  sit: () => merge([block(0.42, 0.04, 0.5, 0.92, 0, 0.62, '#8c6a45'), block(0.42, 0.5, 0.46, 0.5, 0, 0.62, '#8c6a45'), block(0.36, 0.44, 0.54, 0.88, 0, 0.18, '#4c3a28'), tube(0.17, 0.32, 0.95, 0.18, 0.8, '#a4583a', 8), paint(new THREE.IcosahedronGeometry(0.34, 1).scale(1, 1.25, 1).translate(0.95, 0.85, 0.8), '#365a26')]),
};

// the ground floor: one bay of `sw` metres with its shop, or a plain one with a door
function street(L, st, sd, fs, light, back) {
  const n = Math.max(1, Math.floor(L / 6.2)), sw = L / n, P = [], add = (...a) => P.push(block(...a)), dark = '#17191b'; let any = 0;
  for (let i = 0; i <= n; i++) if (!back) { const x = i * sw - L / 2, w = i && i < n ? 0.66 : 0.4, X = i === 0 ? x + 0.2 : i === n ? x - 0.2 : x; add(w + 0.12, 0.5, 0, 0.2, X, 0, light); add(w, 3.85, 0, 0.14, X, 0.5, light); add(w - 0.24, 3.1, 0, 0.175, X, 0.75, light); add(w + 0.1, 0.12, 0, 0.22, X, 4.3, light); add(w + 0.04, 0.1, 0, 0.18, X, 4.12, light); }
  for (let i = 0; i < n; i++) { const s1 = h11(i * 3.17 + fs * 2.3), x = (i + 0.5) * sw - L / 2, solid = s1 >= 0.86 || back && s1 >= 0.1;
    if (solid) { const dw = sw * 0.3, on = s1 >= 0.86 || i % 2 === 0; // service door as the shader paints it
      add(0.1, 2.66, 0, 0.1, x - dw / 2 - 0.03, 0, '#50565a'); add(0.1, 2.66, 0, 0.1, x + dw / 2 + 0.03, 0, '#50565a'); add(dw + 0.16, 0.1, 0, 0.1, x, 2.6, '#50565a'); add(0.04, 2.5, 0, 0.05, x, 0.03, '#0c0d0e'); add(0.05, 0.22, 0.05, 0.1, x - 0.14, 1.0, '#b9bdc0'); add(dw * 0.4, 0.24, 0, 0.03, x - dw * 0.23, 0.08, '#6e7478'); add(dw * 0.4, 0.24, 0, 0.03, x + dw * 0.23, 0.08, '#6e7478');
      add(0.28, 0.14, 0, 0.3, x, 2.95, '#22262a'); add(0.22, 0.03, 0.05, 0.27, x, 2.92, '#ffd9a0', on ? 1 : 0); add(0.85, 0.55, 0, 0.05, x + sw * 0.33, 3.2, '#3e4347'); for (let k = 0; k < 5; k++) add(0.8, 0.035, 0.05, 0.085, x + sw * 0.33, 3.24 + k * 0.1, '#787f84'); if (back) { add(0.5, 0.75, 0, 0.2, x - sw * 0.33, 1.1, '#6f7679'); tubeRun(P, x - sw * 0.33, 1.85, 2.9); add(0.24, 0.32, 0, 0.14, x - sw * 0.33 + 0.5, 1.3, '#8b9194'); } continue; }
    any++; const w = sw - 0.9, fr = ['#1b1e21', '#28372f', '#3a2620', '#c9c5ba', '#22304a'][Math.floor(h11(s1 * 91) * 5)]; // shop: riser, frame, sign box, lamps, door
    add(w, 0.42, 0, 0.09, x, 0, fr); const np = Math.max(2, Math.round(w / 1.2)); for (let k = 0; k < np; k++) add(w / np - 0.16, 0.24, 0.09, 0.115, x - w / 2 + (k + 0.5) * w / np, 0.09, fr); add(w, 0.06, 0, 0.17, x, 0.42, light); for (const s of [-1, 1]) add(0.09, 3.05, 0, 0.1, x + s * (w / 2 - 0.03), 0.42, fr); add(w + 0.16, 0.08, 0, 0.2, x, 3.46, fr); add(w + 0.24, 0.07, 0, 0.26, x, 4.46, fr);
    for (const s of [-1, 1]) add(0.07, 0.92, 0, 0.12, x + s * (w / 2 + 0.06), 3.54, fr); const lamps = Math.max(2, Math.round(w / 1.7)); if (h11(s1 * 17) < 0.6) for (let k = 0; k < lamps; k++) { const X = x - w / 2 + (k + 0.5) * w / lamps; add(0.03, 0.03, 0, 0.42, X, 4.6, dark); P.push(paint(new THREE.CylinderGeometry(0.03, 0.12, 0.12, 8).rotateX(0.5).translate(X, 4.58, 0.46), dark)); add(0.12, 0.02, 0.4, 0.5, X, 4.5, '#ffdca8', 1); }
    { const m = 1.6, k0 = Math.floor((sw * 0.5) / m) * m, X = i * sw - L / 2 + k0 + m / 2; if (Math.abs(X - x) < w / 2 - 0.8) { add(0.09, 2.55, 0, 0.16, X - 0.72, 0, fr); add(0.09, 2.55, 0, 0.16, X + 0.72, 0, fr); add(1.52, 0.1, 0, 0.18, X, 2.5, fr); add(0.05, 0.9, 0.12, 0.17, X + 0.5, 0.75, '#c9b27a'); add(1.36, 0.36, 0, 0.12, X, 0.02, fr); add(1.6, 0.05, 0, 0.5, X, 0, '#6d6a64'); } } }
  return { P, any };
}
function tubeRun(P, x, y0, y1) { P.push(tube(0.035, y1 - y0, x, y0, 0.07, '#7d8487')); }

export class Trim {
  constructor(parent, mat, phone = false) { this.g = new THREE.Group(); parent.add(this.g); this.mat = mat; this.R = phone ? 75 : 120; this.max = phone ? 9 : 18; this.up = phone ? 34 : 60; this.fine = phone ? 30 : 55; this.seen = { q: -1, p: new THREE.Vector3(1e9, 0, 0) }; this.L = []; this.on = new Map(); this.M = new THREE.Matrix4(); this.t = 0; }
  set(blds) { this.job = null; for (const k of [...this.on.keys()]) this.drop(k); this.L = blds.filter((b) => b.st < 8 && b.shp !== 5); }
  drop(b) { const G = this.on.get(b); this.on.delete(b); if (G) for (const m of G) { this.g.remove(m); m.geometry.dispose(); m.dispose(); } }
  // only the walls that face the camera, only what is in the picture, plain windows further away
  sort(cam, E) {
    const S = this.seen; if (!this.fresh && S.p.distanceToSquared(cam) < 1 && S.q === (E ? E.seq : 0)) return; this.fresh = false; S.p.copy(cam); S.q = E ? E.seq : 0; const f2 = this.fine ** 2;
    for (const G of this.on.values()) for (const m of G) { const A = m.all; if (!A) continue; const M = A.M, L = m.plain; let a = 0, b = 0; for (let i = 0; i < A.n; i++) { const o = i * 16, dx = cam.x - M[o + 12], dy = cam.y - M[o + 13], dz = cam.z - M[o + 14]; if (dx * M[o + 8] + dz * M[o + 10] < -1.2 || E && !E.faces(M[o + 12], M[o + 13] + 1.5, M[o + 14], 4)) continue; const far = L && dx * dx + dy * dy + dz * dz > f2, t = far ? L : m, n = far ? b++ : a++; t.instanceMatrix.array.set(A.R[i], n * 16); t.instanceColor.array.set(A.K[i], n * 3); }
      for (const [t, n] of [[m, a], [L, b]]) if (t) { t.count = n; t.visible = n > 0; if (n) send(t); } }
  }
  update(cam, all = false, E = null) { // a little is built per call, see steps()
    if (!this.g.visible) return; this.sort(cam, E); if (this.job && !all) { const t0 = performance.now(); do if (this.job.next().done) { this.job = null; break; } while (performance.now() - t0 < 1.2); }
    if (all && this.job) { for (const _ of this.job) void _; this.job = null; } if (!all && ++this.t % 6) return; const R = this.R, near = []; for (const b of this.L) { const dx = Math.max(b.x0 - cam.x, 0, cam.x - b.x1), dz = Math.max(b.z0 - cam.z, 0, cam.z - b.z1), dy = Math.max((b.y0 || 0) - cam.y, 0); if (dx > R || dz > R || dy > this.up) continue; const d = Math.hypot(dx, dz, dy); if (d < R) near.push([d, b]); }
    near.sort((a, b) => a[0] - b[0]); const want = new Set(near.slice(0, this.max).map((q) => q[1])); for (const b of [...this.on.keys()]) if (!want.has(b) && !(this.job && b === this.now)) { const dx = Math.max(b.x0 - cam.x, 0, cam.x - b.x1), dz = Math.max(b.z0 - cam.z, 0, cam.z - b.z1); if (Math.hypot(dx, dz) > R * 1.15 || this.on.size > this.max + 3) this.drop(b); }
    this.want = want; if (all) { for (const [, b] of near) if (want.has(b) && !this.on.has(b)) this.build(b); return; } if (!this.job) for (const [, b] of near) if (want.has(b) && !this.on.has(b)) { this.now = b; this.job = this.steps(b); break; }
  }
  build(b) { for (const _ of this.steps(b)) void _; }
  * steps(b) { // yields between small portions of work
    const out = [], st = b.st, seed = Math.fround(b.sd * 97 + (b.x0 % 13)), c = '#' + col.set(b.c).getHexString(), light = '#' + col.set(b.c).multiplyScalar(st === 2 ? 1 : 1.1).lerp(new THREE.Color(st === 2 ? '#b9ad99' : '#d8d2c6'), st === 2 ? 0.85 : 0.25).getHexString(), y0 = b.y0 || 0, top = Math.min(b.h, this.up + 20), rail = st === 3 && !b.shp && b.h <= 45 /* the flats with real balconies, see dress() in city.js */, r = (k) => NORM(Math.sin(seed * 12.9 + k * 78.233) * 43758.5453), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const win = new Map(), extra = { ac: [], box: [], sit: [] }, fixed = [], dent = [], put = (l, x, y, z, yaw, tint) => l.push([new THREE.Matrix4().compose(v.set(x, y, z), q.setFromAxisAngle(UP, yaw), one), tint]);
    for (const W of outlinePath(b)) { yield; // walls: { L, at(u) -> [x, z, yaw], flat, fs }
      const g = gridOf(st, b.h, W.L), kd = Math.floor(r(3) * 3); g.shut = r(4) < 0.45; const key = g.bw.toFixed(2); let S = win.get(key); if (!S) win.set(key, S = { g, l: [], kd }); const tint = ['#2c4a3a', '#7a2b26', '#2b3f5c', '#4b3a2c', '#d8d4c8'][Math.floor(r(5) * 5)];
      for (let j = 0; j < g.rows; j++) { const y = LEDGE + j * g.fh; if (y < y0 - 0.1 || y > top || b.shp === 6 && y + g.fh > b.h * 0.83) continue; const kt = narrow(b.shp, (y + g.fh / 2 - y0) / (b.h - y0)), px = (b.x0 + b.x1) / 2, pz = (b.z0 + b.z1) / 2; for (let i = 0; i < g.cols; i++) { const [x9, z9, yaw] = W.at(g.mg + (i + 0.5) * g.bw), x = px + (x9 - px) * kt, z = pz + (z9 - pz) * kt; one.x = kt; put(S.l, x, y, z, yaw, tint); one.x = 1; const k = r(i * 7.1 + j * 3.3 + W.id * 19); if (st === 2 && k < 0.09) put(extra.ac, x, y + g.o[1], z, yaw, '#ffffff'); else if ((st === 2 || st === 1 && j < 3) && k > 0.93) put(extra.box, x, y + g.o[1] + 0.02, z, yaw, ['#c2334d', '#e8b430', '#d9d4e8', '#c65fa0'][Math.floor(k * 900) % 4]); else if (rail && k < 0.4 && Math.abs(Math.cos(yaw)) > 0.7) put(extra.sit, x - 0.5, y, z, yaw, '#ffffff'); } }
      if (y0 < 1) { const s = street(W.L, st, b.sd, W.fs(seed), light, W.back); if (W.flat) { const [x, z, yaw] = W.at(W.L / 2); if (s.P.length) fixed.push(...(W.flip ? s.P.map((p) => p.mirror()) : s.P).map((p) => p.rotateY(yaw).translate(x, 0, z))); }
        else for (const p of s.P) { const [lo, hi] = p.span(), u = (lo + hi) / 2 + W.L / 2, wd = hi - lo, [x, z, yaw] = W.at(u); if (wd > 0.9 && Math.abs(Math.sin((W.at(u - wd / 2)[2] - W.at(u + wd / 2)[2]) / 2)) > 0.05) continue; fixed.push(p.translate(W.L / 2 - u, 0, 0).rotateY(yaw).translate(x, 0, z)); } } // round walls: every piece turned along the curve
      if (W.flat && (st === 1 || st === 2 || st === 5) && b.shp !== 4 && b.shp !== 6 && b.shp !== 12 && b.h - 0.45 < top + 12) { const e = st === 5 ? 1.2 : 0.62, n = Math.floor(W.L / e); for (let i = 0; i < n; i++) { const [x, z, yaw] = W.at((i + 0.5) * W.L / n); put(dent, x, b.h - 0.86, z, yaw, '#ffffff'); } }
      if (W.flat && (st === 2 || st === 3) && b.shp !== 4 && b.shp !== 6 && b.shp !== 12 && y0 < 1) for (const u of [0.32, W.L - 0.32]) { const [x, z, yaw] = W.at(u), h = b.h - 0.5, p = [tube(0.055, h, 0, 0, 0.12, '#5d6366', 6), block(0.2, 0.24, 0, 0.22, 0, h - 0.24, '#5d6366')]; for (let y = 2; y < h; y += 3.5) p.push(block(0.17, 0.05, 0, 0.19, 0, y, '#4b5053')); fixed.push(...p.map((k) => k.rotateY(yaw).translate(x, 0, z))); } }
    const lay = (geo, l, plain) => { if (!geo || !l.length) return; const m = new THREE.InstancedMesh(geo, this.mat, l.length); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3), 3); l.forEach(([M, t], i) => { m.setMatrixAt(i, M); m.setColorAt(i, col.set(t)); }); m.receiveShadow = true; m.castShadow = false; m.computeBoundingSphere(); this.g.add(m); out.push(m); if (l.length > 1) { const A = m.instanceMatrix.array, K = m.instanceColor.array; m.all = { n: l.length, M: A.slice(), R: l.map((_, i) => A.slice(i * 16, i * 16 + 16)), K: l.map((_, i) => K.slice(i * 3, i * 3 + 3)) }; if (plain) { const p = (m.plain = new THREE.InstancedMesh(plain, this.mat, l.length)); p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.length * 3), 3); p.receiveShadow = true; p.boundingSphere = m.boundingSphere.clone(); p.count = 0; p.visible = false; this.g.add(p); out.push(p); } this.fresh = true; } return m; };
    this.on.set(b, out); for (const S of win.values()) { yield; lay(windowSet(st, S.g, S.kd, c, light, false, rail), S.l, windowSet(st, S.g, S.kd, c, light, true, rail)); } yield; for (const k in extra) if (extra[k].length) lay(EXTRA[k](), extra[k]); if (dent.length) lay(st === 5 ? merge([block(0.5, 0.42, 0, 0.3, 0, 0, light), block(0.3, 0.7, 0, 0.18, 0, -0.45, light)]) : merge([block(0.24, 0.3, 0, 0.32, 0, 0.12, light), block(0.2, 0.16, 0, 0.18, 0, -0.04, light)]), dent);
    yield; if (fixed.length) { const m = lay(merge(fixed), [[new THREE.Matrix4(), '#ffffff']]); m.castShadow = true; }
  }
}
