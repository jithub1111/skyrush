// Shapes for the skyline: chamfered, round, tapered, twisted and wedge towers, their crowns, and a few landmarks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U } from './env.js';

// ---------- building bodies ----------
// Unit prisms (footprint -0.5..0.5, height 0..1). aM: x = 1 flat faces / 2 one smooth wall, y = position along the wall 0..1.
// aS: end points of a flat face, or the length of the smooth wall. The facade shader turns these into metres.
const superE = (n, c) => Array.from({ length: c }, (_, i) => { const a = (i / c) * Math.PI * 2, x = Math.cos(a), z = -Math.sin(a), f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n) * 0.5; return [f(x), f(z)]; });
const PLANS = {
  box: [[0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], [-0.5, 0.5]],
  oct: (() => { const c = 0.27; return [[0.5, c], [0.5, -c], [c, -0.5], [-c, -0.5], [-0.5, -c], [-0.5, c], [-c, 0.5], [c, 0.5]]; })(),
  round: superE(2, 32), squ: superE(4.6, 44), round_lo: superE(2, 14), squ_lo: superE(4.6, 20), // _lo: for the distance
  prow: (() => { const p = [[0.0, 0.5], [0.0, 0.5]].slice(1); const a = []; for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 + (i / 14) * Math.PI; a.push([Math.cos(t) * 0.5, -Math.sin(t) * 0.5]); } return [...a, [-0.5, -0.5], [-0.5, 0.5]]; })(), // one rounded end
  hex: [[0.5, 0], [0.25, -0.5], [-0.25, -0.5], [-0.5, 0], [-0.25, 0.5], [0.25, 0.5]],
  wed: [[0.5, 0], [0.48, -0.07], [0.42, -0.12], [-0.5, -0.5], [-0.5, 0.5], [0.42, 0.12], [0.48, 0.07]], // a flatiron, narrow front towards +x
  cham: [[0.5, 0.2], [0.5, -0.5], [-0.2, -0.5], [-0.5, -0.2], [-0.5, 0.5], [0.2, 0.5]], // two corners cut off
};
// how wide a tower is at the height t (0 the street, 1 the top), for those whose sides are no straight lines
const EGG = (t) => (t < 0.36 ? 0.87 + 0.13 * Math.sin(t / 0.36 * Math.PI / 2) : 0.25 + 0.75 * Math.sqrt(Math.max(0, 1 - ((t - 0.36) / 0.68) ** 2))), FLARE = (t) => 0.56 + 0.44 * (1 - t) ** 2.4;
export function prism(plan, { smooth = false, top = 1, prof = null, twist = 0, rows = 1, slope = 0, round = 0 } = {}) { // round: the length of the wall to count with, so the plain shape has the windows of the full one
  const P = PLANS[plan], n = P.length, pos = [], nor = [], uv = [], aM = [], aS = [], idx = [], len = []; let per = 0;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); len.push(per); per += l; } const real = round || per;
  const at = (p, y) => { const k = prof ? prof(y) : 1 + (top - 1) * y, a = twist * y, x = p[0] * k, z = p[1] * k; return [x * Math.cos(a) - z * Math.sin(a), y * (1 - slope * (p[0] + 0.5) * (y > 0.999 ? 1 : 0)), x * Math.sin(a) + z * Math.cos(a)]; };
  const norm = (d, y) => { const l = Math.hypot(d[0], d[1]), a = twist * y, x = -d[1] / l, z = d[0] / l; return [x * Math.cos(a) - z * Math.sin(a), 0, x * Math.sin(a) + z * Math.cos(a)]; };
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], z = P[(i + n - 1) % n], c = P[(i + 2) % n], k = pos.length / 3, dir = (p, q) => [q[0] - p[0], q[1] - p[1]];
    for (const [p, y, d, u] of [[a, r / rows, smooth ? dir(z, b) : dir(a, b), 0], [b, r / rows, smooth ? dir(a, c) : dir(a, b), 1], [a, (r + 1) / rows, smooth ? dir(z, b) : dir(a, b), 0], [b, (r + 1) / rows, smooth ? dir(a, c) : dir(a, b), 1]]) {
      pos.push(...at(p, y)); const N = norm(d, y); nor.push(...N); uv.push(u, y); aM.push(smooth ? 2 : 1, smooth ? (len[i] + u * ((len[i + 1] ?? per) - len[i])) / per : u); smooth ? aS.push(real, 0, 0, 0) : aS.push(a[0], a[1], b[0], b[1]);
    }
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const c = pos.length / 3; pos.push(0, 1 - slope / 2, 0); nor.push(0, 1, 0); uv.push(0.5, 0.5); aM.push(1, 0); aS.push(0, 0, 1, 1);
  for (let i = 0; i < n; i++) { pos.push(...at(P[i], 1)); nor.push(0, 1, 0); uv.push(0.5, 0.5); aM.push(1, 0); aS.push(0, 0, 1, 1); idx.push(c, c + 1 + i, c + 1 + (i + 1) % n); }
  const g = new THREE.BufferGeometry(), f = (k, v, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); f('position', pos, 3); f('normal', nor, 3); f('uv', uv, 2); f('aM', aM, 2); f('aS', aS, 4); g.setIndex(idx);
  // make sure faces point outwards
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(); let bad = 0; for (let t = 0; t < idx.length; t += 3) { A.fromArray(pos, idx[t] * 3); B.fromArray(pos, idx[t + 1] * 3).sub(A); C.fromArray(pos, idx[t + 2] * 3).sub(A); N.fromArray(nor, idx[t] * 3); if (B.cross(C).dot(N) < 0) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; bad++; } } g.setIndex(idx); return g;
}
const around = (k) => PLANS[k].reduce((s, a, i, P) => { const b = P[(i + 1) % P.length]; return s + Math.hypot(b[0] - a[0], b[1] - a[1]); }, 0);
export const SHAPES = [ // 0 is the plain box
  null, { g: () => prism('oct'), cap: 'oct', top: 1 }, { g: () => prism('round', { smooth: true }), lo: () => prism('round_lo', { smooth: true, round: around('round') }), cap: 'round', top: 1, even: 1 }, { g: () => prism('squ', { smooth: true }), lo: () => prism('squ_lo', { smooth: true, round: around('squ') }), cap: 'squ', top: 1 },
  { g: () => prism('box', { top: 0.62 }), cap: 'box', top: 0.62 }, { g: () => prism('squ', { smooth: true, twist: 1.25, rows: 22, top: 0.86 }), lo: () => prism('squ_lo', { smooth: true, twist: 1.25, rows: 8, top: 0.86, round: around('squ') }), cap: 'tw', top: 0.86, even: 1 }, { g: () => prism('box', { slope: 0.16 }), cap: null, top: 1 }, { g: () => prism('prow', { smooth: false }), cap: 'prow', top: 1 },
  { g: () => prism('hex'), cap: 'hex', top: 1 }, { g: () => prism('wed'), cap: 'wed', top: 1 }, { g: () => prism('round', { smooth: true, prof: EGG, rows: 18 }), lo: () => prism('round_lo', { smooth: true, prof: EGG, rows: 8, round: around('round') }), cap: 'round', top: EGG(1), even: 1, prof: EGG }, { g: () => prism('cham'), cap: 'cham', top: 1 }, { g: () => prism('box', { prof: FLARE, rows: 10 }), cap: 'box', top: FLARE(1), prof: FLARE },
];
// how much of its plan a tower has left at the height t
export const narrow = (shp, t) => { const S = SHAPES[shp]; return !S ? 1 : S.prof ? S.prof(t) : 1 + (S.top - 1) * t; };
// The real outline of a building, for everything that can bump into it. b is a solid box { x0, x1, z0, z1, h, y0 }; with `shp` it has the outline of that
// shape, with `rd` [radius below, radius on top] it is round. Gives how deep the point is inside (metres, the nearest wall in N), or -1 outside.
const OUT = [null, { p: 'oct' }, { p: 'round' }, { p: 'squ' }, { p: 'box', top: 0.62 }, { p: 'squ', top: 0.86, twist: 1.25 }, { p: 'box' }, { p: 'prow' }, { p: 'hex' }, { p: 'wed' }, { p: 'round', prof: EGG }, { p: 'cham' }, { p: 'box', prof: FLARE }];
export function depth(b, x, y, z, N) {
  if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || y > b.h || y < (b.y0 || 0) - 0.01) return -1; const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, l = b.z1 - b.z0, t = (y - (b.y0 || 0)) / (b.h - (b.y0 || 0)); let px = x - cx, pz = z - cz;
  if (b.rd) { const r = b.rd[0] + (b.rd[1] - b.rd[0]) * t, d = Math.hypot(px, pz); if (d >= r) return -1; N.x = d > 1e-6 ? px / d : 1; N.z = d > 1e-6 ? pz / d : 0; return r - d; }
  const S = b.shp ? OUT[b.shp] : null; if (!S) { const a = x - b.x0, c = b.x1 - x, e = z - b.z0, f = b.z1 - z, m = Math.min(a, c, e, f); N.x = m === a ? -1 : m === c ? 1 : 0; N.z = N.x ? 0 : m === e ? -1 : 1; return m; }
  const k = S.prof ? S.prof(t) : 1 + ((S.top || 1) - 1) * t, an = (S.twist || 0) * t, C = Math.cos(an), D = Math.sin(an), qx = (px * C + pz * D) / k, qz = (pz * C - px * D) / k, P = PLANS[S.p]; let best = 1e9, bx = 0, bz = 0;
  for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], ex = (q[0] - p[0]) * w, ez = (q[1] - p[1]) * l, L = Math.hypot(ex, ez); if (L < 1e-6) continue; const nx = -ez / L, nz = ex / L, d = (p[0] * w - qx) * nx + (p[1] * l - qz) * nz; if (d <= 0) return -1; if (d < best) { best = d; bx = nx; bz = nz; } }
  N.x = bx * C - bz * D; N.z = bx * D + bz * C; return best * k;
}
// The walls of a building in the order the facade shader counts them: length, at(u) -> [x, z, yaw] for u metres along the wall (yaw turns +z outward), flat or
// round, flip: u runs from right to left seen from outside, fs: the shader's number of the wall, back: it faces an alley inside its block
export function outlinePath(b) {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, l = b.z1 - b.z0, out = [], mid = (v) => v - Math.floor(v / 100) * 100 - 50, back = (x, z, nx, nz) => Math.max(Math.abs(mid(x)), Math.abs(mid(z))) < 38 && mid(x) * nx + mid(z) * nz <= 0;
  if (!b.shp) for (const [x, z, xf, s] of [[b.x1, b.z0, 1, 1], [b.x0, b.z0, 1, -1], [b.x0, b.z1, 0, 1], [b.x0, b.z0, 0, -1]]) { const L = xf ? l : w, nx = xf ? s : 0, nz = xf ? 0 : s, yaw = Math.atan2(nx, nz); out.push({ id: out.length, L, flat: true, flip: xf ? s > 0 : s < 0, at: xf ? (u) => [x, z + u, yaw] : (u) => [x + u, z, yaw], fs: (sd) => sd + (xf ? 13 : 0) + Math.floor((nx + nz) * 30 + 0.5) * 0.1, back: back(x + (xf ? 0 : L / 2), z + (xf ? L / 2 : 0), nx, nz) }); }
  else { const S = OUT[b.shp], P = PLANS[S.p], n = P.length, smooth = b.shp === 2 || b.shp === 3 || b.shp === 10; let per = 0; const len = P.map((p, i) => { const q = P[(i + 1) % n], a = per; per += Math.hypot(q[0] - p[0], q[1] - p[1]); return a; });
    const seg = (i) => { const p = P[i], q = P[(i + 1) % n], ex = (q[0] - p[0]) * w, ez = (q[1] - p[1]) * l, L = Math.hypot(ex, ez), nx = -ez / L, nz = ex / L; return { x: cx + p[0] * w, z: cz + p[1] * l, ex, ez, L, nx, nz, yaw: Math.atan2(nx, nz) }; }, G = P.map((_, i) => seg(i));
    if (smooth) { const L = per * (w + l) / 2; out.push({ id: 0, L, flat: false, at(u) { const t = Math.min(per - 1e-6, Math.max(0, u / L * per)); let i = n - 1; while (len[i] > t) i--; const g = G[i], f = (t - len[i]) / ((len[i + 1] ?? per) - len[i]); return [g.x + g.ex * f, g.z + g.ez * f, g.yaw]; }, fs: (sd) => sd, back: false }); }
    else for (const g of G) if (g.L > 0.5) out.push({ id: out.length, L: g.L, flat: true, flip: g.nx * -g.ez + g.nz * g.ex < 0, at: (u) => [g.x + g.ex * u / g.L, g.z + g.ez * u / g.L, g.yaw], fs: (sd) => sd + (Math.abs(g.nx) > 0.5 ? 13 : 0) + Math.floor((g.nx + g.nz) * 30 + 0.5) * 0.1, back: back(g.x + g.ex / 2, g.z + g.ez / 2, g.nx, g.nz) }); }
  return out;
}
// its upright corners near the ground, [x, z] pairs: what can poke into the side of a car
export function corners(b) { if (b.pts) return b.pts; const o = b.shp && OUT[b.shp].p, P = b.rd || o === 'round' || o === 'squ' ? [] : PLANS[o || 'box'], w = b.x1 - b.x0, l = b.z1 - b.z0; return (b.pts = P.map(([x, z]) => [(b.x0 + b.x1) / 2 + x * w, (b.z0 + b.z1) / 2 + z * l])); }
export function capGeometries(lo = false) { const q = lo ? '_lo' : '', o = { oct: prism('oct'), round: prism('round' + q, { smooth: true }), squ: prism('squ' + q, { smooth: true }), prow: prism('prow'), hex: prism('hex'), wed: prism('wed'), cham: prism('cham'), box: prism('box'), tw: prism('squ' + q, { smooth: true }).rotateY(-1.25) }; const r = {}; for (const k in o) { o[k].deleteAttribute('aM'); o[k].deleteAttribute('aS'); r['cap_' + k] = o[k]; }
  r.pyr = new THREE.ConeGeometry(0.7071, 1, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed().translate(0, 0.5, 0); r.pyr.computeVertexNormals(); r.dome = new THREE.SphereGeometry(0.5, lo ? 10 : 24, lo ? 4 : 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1); r.cone = new THREE.ConeGeometry(0.5, 1, lo ? 6 : 20, 1, true).translate(0, 0.5, 0); return r; }

// lit parts of buildings: crowns, light bands (colour from the instance)
export function glowMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0.1 });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * mix(0.05, 2.6, smoothstep(0.0, 0.9, uFogP.z));'); };
  return m;
}
export function beaconMaterial() { // red aircraft warning lights on masts
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uFogP: U.fogP },
    vertexShader: 'uniform vec4 uFogP; varying float a; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float s = fract(position.x * 0.13 + position.z * 0.07); a = (0.25 + 0.75 * smoothstep(0.55, 0.75, sin(uFogP.w * 2.2 + s * 6.28))) * (0.25 + 0.75 * uFogP.z); gl_PointSize = clamp(2800.0 / -p.z, 3.0, 16.0); }',
    fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(3.5, 0.12, 0.06) * a, pow(max(1.0 - r, 0.0), 2.2)); }' });
}

// ---------- landmarks ----------
const col = (g, c) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const ledMaterial = (code) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uFogP: U.fogP }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec4 uFogP; varying vec3 p; vec3 hue(float h){ return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); } void main(){ float T = uFogP.w; vec3 c; ${code} gl_FragColor = vec4(mix(vec3(0.55) * (0.6 + 0.4 * c), c * 3.4, smoothstep(0.0, 0.8, uFogP.z)), 1.0); }` });
export class Landmarks {
  constructor(parent) {
    this.g = new THREE.Group(); parent.add(this.g); const std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 }), add = (o, ...m) => { for (const x of m) { x.castShadow = x.receiveShadow = true; o.add(x); } return o; };
    // giant wheel
    const R = 46, w = new THREE.Group(), sp = [], led = []; for (const z of [-2.2, 2.2]) { sp.push(col(new THREE.TorusGeometry(R, 0.32, 6, 72).translate(0, 0, z), '#dfe3e8'), col(new THREE.TorusGeometry(R * 0.72, 0.18, 5, 60).translate(0, 0, z), '#cfd4da')); led.push(new THREE.TorusGeometry(R + 0.5, 0.2, 5, 96).translate(0, 0, z * 1.1)); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; sp.push(col(new THREE.CylinderGeometry(0.07, 0.07, R, 4).translate(0, R / 2, 0).rotateZ(a).translate(0, 0, z), '#c9ced4')); led.push(new THREE.BoxGeometry(0.16, R * 0.9, 0.1).translate(0, R * 0.52, 0).rotateZ(a).translate(0, 0, z * 1.12)); } }
    sp.push(col(new THREE.CylinderGeometry(2.2, 2.2, 7, 18).rotateX(Math.PI / 2), '#e8ebee')); this.wheelR = new THREE.Group(); add(this.wheelR, new THREE.Mesh(mergeGeometries(sp), std)); const lm = new THREE.Mesh(mergeGeometries(led.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; })), ledMaterial('float r = length(p.xy), a = atan(p.y, p.x); c = hue(r * 0.012 - T * 0.12 + 0.5 * sin(a * 3.0 + T * 0.7) * 0.2) * (0.35 + 0.65 * smoothstep(-0.2, 0.6, sin(r * 0.35 - T * 3.0 + a * 4.0)));')); this.wheelR.add(lm);
    const cab = mergeGeometries([col(new THREE.CapsuleGeometry(1.35, 1.3, 4, 10).rotateZ(Math.PI / 2), '#eef1f4'), col(new THREE.CylinderGeometry(1.42, 1.42, 1.2, 12, 1, true).rotateZ(Math.PI / 2), '#101820')]); this.cabs = new THREE.InstancedMesh(cab, std, 24); this.cabs.castShadow = true; this.cabs.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, R + 7, 0), R + 6); w.add(this.wheelR, this.cabs); this.wheelR.position.y = R + 7;
    const legs = []; for (const z of [-5, 5]) for (const x of [-1, 1]) { const L = Math.hypot(R + 7, 20); legs.push(col(new THREE.CylinderGeometry(0.55, 0.95, L, 10).translate(0, -L / 2, 0).rotateZ(x * Math.atan2(20, R + 7)).translate(0, R + 7, z), '#e4e7ea')); } legs.push(col(new THREE.BoxGeometry(56, 1.4, 22).translate(0, 0.7, 0), '#6b7076'), col(new THREE.BoxGeometry(22, 4.4, 9).translate(0, 3, 12), '#30353b')); add(w, new THREE.Mesh(mergeGeometries(legs), std)); w.userData = { r: 38, h: 100, solid: [[-28, 28, -11, 11, 1.4], [-11, 11, 7.5, 16.5, 5.2], ...[-1, 1].flatMap((q) => [-1, 1].map((e) => [q * 19.6 - 1.1, q * 19.6 + 1.1, e * 5 - 1, e * 5 + 1, 5]))] };
    // observation tower
    const t = new THREE.Group(), tp = [], H = 250; tp.push(col(new THREE.CylinderGeometry(3.6, 8.5, H, 20, 1).translate(0, H / 2, 0), '#c9ccd0')); for (let i = 0; i < 3; i++) tp.push(col(new THREE.BoxGeometry(2.2, 78, 10).translate(0, 39, 9).rotateX(-0.09).rotateY(i * 2.094), '#b9bdc2'));
    for (const [y, r1, r2, h] of [[H - 30, 6, 17, 7], [H - 23, 17, 18, 5], [H - 18, 18, 13, 5], [H - 13, 9, 11, 5], [H - 8, 11, 6, 4]]) tp.push(col(new THREE.CylinderGeometry(r2, r1, h, 40).translate(0, y + h / 2, 0), '#9aa1a8')); tp.push(col(new THREE.CylinderGeometry(0.4, 1.9, 74, 10).translate(0, H + 37, 0), '#d6d9dc'), col(new THREE.CylinderGeometry(22, 22, 6, 32).translate(0, 3, 0), '#6d7278'));
    add(t, new THREE.Mesh(mergeGeometries(tp), std)); const tl = [[H - 20.5, 18.1, 3.2], [H - 11, 10.6, 1.6]].map(([y, r, h]) => new THREE.CylinderGeometry(r, r, h, 40, 1, true).translate(0, y, 0)); for (let k = 0; k < 10; k++) tl.push(new THREE.CylinderGeometry(8.4 - k * 0.47, 8.5 - k * 0.47, 0.8, 24, 1, true).translate(0, 18 + k * 21, 0)); for (let k = 0; k < 4; k++) tl.push(new THREE.CylinderGeometry(1.5 - k * 0.3, 1.5 - k * 0.3, 1.2, 10, 1, true).translate(0, H + 14 + k * 17, 0));
    t.add(new THREE.Mesh(mergeGeometries(tl), ledMaterial('float k = p.y * 0.012 - T * 0.25; c = mix(vec3(0.1, 0.55, 1.0), vec3(1.0, 0.12, 0.5), 0.5 + 0.5 * sin(k * 6.28)); c *= 0.55 + 0.45 * sin(atan(p.z, p.x) * 6.0 + T * 2.0);'))); t.userData = { r: 24, h: 330, solid: [[-8.5, 8.5, -8.5, 8.5, 250, [8.5, 3.6]], [-22, 22, -22, 22, 6, [22, 22]]], top: H + 74 };
    // arena with a screen for a skin
    const s = new THREE.Group(), prof = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; prof.push(new THREE.Vector2(38 * Math.cos(a) ** 0.55, 5 + 21 * Math.sin(a) ** 0.8)); } add(s, new THREE.Mesh(mergeGeometries([col(new THREE.CylinderGeometry(37, 40, 5, 48).translate(0, 2.5, 0), '#3a3f45'), col(new THREE.CylinderGeometry(39.4, 39.4, 0.7, 48).translate(0, 5.2, 0), '#d8dce0')]), std));
    s.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 64), ledMaterial('float a = atan(p.z, p.x), y = p.y; vec2 q = vec2(a * 40.0, y * 3.2); vec2 f = abs(fract(q) - 0.5); float dotp = smoothstep(0.5, 0.25, max(f.x, f.y)); float w = sin(a * 5.0 + T * 0.8 + y * 0.18) + sin(a * 3.0 - T * 1.1 + y * 0.31); c = mix(vec3(0.03, 0.05, 0.25), mix(vec3(1.0, 0.1, 0.45), vec3(0.1, 0.8, 1.0), 0.5 + 0.5 * sin(a * 2.0 + T * 0.3)), smoothstep(0.1, 1.1, w)) * (0.25 + 0.75 * dotp) * 0.8;'))); s.userData = { r: 41, h: 28, solid: [[-40, 40, -40, 40, 5, [40, 37]], [-38, 38, -38, 38, 24, [38, 20]]] };
    this.all = [w, t, s]; for (const o of this.all) { o.visible = false; this.g.add(o); } this.M = new THREE.Matrix4(); this.a = 0;
    // airship with a lit side panel
    const b = (this.blimp = new THREE.Group()); add(b, new THREE.Mesh(mergeGeometries([col(new THREE.SphereGeometry(1, 28, 16).scale(7.5, 7.5, 27), '#c8ccd2'), col(new THREE.BoxGeometry(3, 2.6, 9).translate(0, -8.4, 3), '#22262b'), ...[0, 1, 2, 3].map((i) => col(new THREE.BoxGeometry(0.4, 8, 6).translate(0, 6.6, -22).rotateZ(i * Math.PI / 2 + Math.PI / 4), '#e2571c'))]), std));
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#05060c'; x.fillRect(0, 0, 512, 128); x.font = 'italic 900 88px "Russo One", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ff7a2a'; x.fillText('SKYRUSH', 256, 68); this.blimpM = new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(cv), { colorSpace: THREE.SRGBColorSpace }), toneMapped: false });
    for (const sd of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 6.4), this.blimpM); m.rotation.y = sd * Math.PI / 2; m.position.set(sd * 7.7, 0, 0); b.add(m); } this.g.add(b); this.mid = new THREE.Vector3();
  }
  // choose open blocks beside the track, spread out along it; returns the blocks that must stay clear and the solid parts
  place(path, free, fixed = null) { // fixed: [[i, j, quarter turns]] for wheel, tower and arena
    const out = { blocks: new Set(), solid: [], beacons: [] }; if (!fixed || !path) for (const o of this.all) o.visible = false; if (!path) return out; const S = path.samples, used = [], n = S.length; if (!fixed) this.mid.set(0, 0, 0); if (!fixed) { for (let i = 0; i < n; i += 20) this.mid.add(S[i].p); this.mid.multiplyScalar(1 / Math.ceil(n / 20)); this.span = 0; } if (!fixed) for (let i = 0; i < n; i += 20) this.span = Math.max(this.span, Math.hypot(S[i].p.x - this.mid.x, S[i].p.z - this.mid.z));
    if (fixed) { /* they are put there by put(), when the city around them changes */ out.put = () => { this.mid.set(0, 0, 200); this.span = 700; this.all.forEach((o, k) => { const [i, j, r] = fixed[k]; o.position.set(i * 100 + 50, 0, j * 100 + 50); o.rotation.y = r * Math.PI / 2; o.visible = true; o.updateMatrixWorld(true); }); }; this.all.forEach((o, k) => { const [i, j, r] = fixed[k], x = i * 100 + 50, z = j * 100 + 50; out.blocks.add(i * 100 + j); for (const [a, b, c, d, h, rd] of o.userData.solid) out.solid.push(r % 2 ? { x0: x + c, x1: x + d, z0: z + a, z1: z + b, h, rd } : { x0: x + a, x1: x + b, z0: z + c, z1: z + d, h, rd }); if (o.userData.top) out.beacons.push(x, o.userData.top, z); }); return out; }
    this.all.forEach((o, k) => { let best = null, bs = 1e9; const want = Math.floor(n * [0.06, 0.4, 0.7][k]), at = S[Math.min(n - 1, want + 150)].p;
      for (let i = -14; i < 14; i++) for (let j = -14; j < 14; j++) { const x = i * 100 + 50, z = j * 100 + 50, d = Math.hypot(x - at.x, z - at.z); if (d > 700 || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < 260)) continue; const T = S[want].T, ah = ((x - S[want].p.x) * T.x + (z - S[want].p.z) * T.z) / Math.max(1, Math.hypot(x - S[want].p.x, z - S[want].p.z)); const sc = Math.abs(d - [150, 260, 140][k]) - ah * 160; if (sc < bs && free(x - o.userData.r, x + o.userData.r, z - o.userData.r, z + o.userData.r, o.userData.h)) { bs = sc; best = [x, z, i, j]; } }
      if (!best) return; const [x, z, i, j] = best; used.push(best); o.position.set(x, 0, z); o.rotation.y = k === 0 ? Math.round(Math.atan2(S[want].p.x - x, S[want].p.z - z) / (Math.PI / 2)) * Math.PI / 2 : 0; o.visible = true; out.blocks.add(i * 100 + j); o.updateMatrixWorld(true);
      const q = Math.abs(Math.sin(o.rotation.y)) > 0.5; for (const [a, b, c, d, h, rd] of o.userData.solid) out.solid.push(q ? { x0: x + c, x1: x + d, z0: z + a, z1: z + b, h, rd } : { x0: x + a, x1: x + b, z0: z + c, z1: z + d, h, rd }); if (o.userData.top) out.beacons.push(x, o.userData.top, z); });
    return out;
  }
  update(dt) {
    this.a += dt; const R = 46; this.wheelR.rotation.z = this.a * 0.05; if (this.all[0].visible) { for (let i = 0; i < 24; i++) { const a = this.a * 0.05 + i / 24 * Math.PI * 2; this.cabs.setMatrixAt(i, this.M.makeTranslation(Math.cos(a) * (R + 1.8), Math.sin(a) * (R + 1.8) + R + 7, 0)); } this.cabs.instanceMatrix.needsUpdate = true; }
    const t = this.a * 0.022, r = Math.min(620, 260 + (this.span || 300) * 0.5); this.blimp.position.set(this.mid.x + Math.sin(t) * r, 445 + 6 * Math.sin(this.a * 0.3), this.mid.z + Math.cos(t) * r); this.blimp.rotation.y = t + Math.PI / 2; this.blimpM.color.setScalar(0.8 + 2.0 * U.fogP.value[2]);
  }
}
