// The garage: a penthouse showroom over the night city. Black marble, walnut, backlit onyx and a wall of glass.
// Light is worked out per point from the lamps that are really in the room; the floor is a true mirror (the room is drawn a second time from below).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noiseTex } from './citymats.js';

const V3 = THREE.Vector3, X = 16, Z = 16, H = 6, DIR = './textures/garage/', BAYS = [-6.4, 6.4];
const HALO = [[1.25, 2.7, 4.95], [2.35, 3.95, 4.5], [3.5, 5.3, 4.05]]; // half width, half length and height of the light loops over the car

// ---------- light ----------
const ROOM = `
uniform vec3 uG; uniform vec4 uCar;
float sdB(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float corner(float d, float f){ return 1.0 - 0.55 * exp(-max(d, 0.0) * 2.4) * f; }
float scallop(float s, float t, float sp){ float x = (fract(s / sp) - 0.5) * sp, w = 0.10 + 0.42 * t; return exp(-x * x / (w * w) * 1.3) * smoothstep(0.0, 0.5, t) / (0.45 + t * t * 0.42); }
vec3 roomE(vec3 p, vec3 n) { // light arriving at p on a surface that faces n
  vec3 warm = vec3(1.0, 0.77, 0.52), soft = vec3(1.0, 0.92, 0.82); bool bay = p.x > ${X}.05;
  vec3 e = vec3(0.115, 0.095, 0.082) * (0.75 + 0.25 * n.y);
  { vec3 d = vec3(clamp(p.x, -2.6, 2.6), 5.2, clamp(p.z, -4.4, 4.4)) - p; float l2 = dot(d, d), l = sqrt(l2); e += soft * 19.0 * max(dot(n, d / l) * 0.85 + 0.15, 0.0) * max(d.y / l, 0.0) / (l2 + 4.0) * (bay ? 0.15 : 1.0); }
  float t = ${H}.0 - p.y;
  if (!bay) {
    if (abs(p.z) > ${Z - 1.3}) e += warm * 2.3 * scallop(p.x + 1.0, t, 2.0) * (0.25 + 0.75 * max(0.0, -n.z * sign(p.z)) + 0.3 * max(n.y, 0.0)) * exp(-(${Z}.0 - abs(p.z)) * 0.9) * step(6.4, abs(p.x)); // spots in the ceiling graze the end walls
    if (p.x > ${X - 1.2}) e += warm * 2.0 * scallop(p.z + 1.0, t, 2.0) * (0.25 + 0.75 * max(0.0, -n.x)) * exp(-(${X}.0 - p.x) * 0.9);
    float wd = min(${Z}.0 - abs(p.z), ${X}.0 - p.x); e += warm * (0.9 * exp(-t * 1.5) * exp(-wd * 0.8) + (n.y < -0.5 ? 1.15 * exp(-wd * 0.62) : 0.0)); // hidden light along the top of the walls
    e += vec3(0.30, 0.20, 0.52) * 0.26 * max(-n.x * 0.8 + 0.2, 0.0) * exp(-(p.x + ${X}.0) * 0.10); // the city outside
    if (abs(p.x) < 9.0) e += vec3(1.0, 0.62, 0.28) * 0.75 * max(-n.z * 0.7 + 0.3, 0.0) * exp(-(p.z + ${Z}.0) * 0.34); // glow of the onyx
    e *= corner(${X}.0 - abs(p.x), 1.0 - abs(n.x)) * corner(${Z}.0 - abs(p.z), 1.0 - abs(n.z));
  } else { float z = p.z - (p.z > 0.0 ? 6.4 : -6.4); vec3 d = vec3(18.6, 3.95, p.z - z + clamp(z, -1.6, 1.6)) - p; float l2 = dot(d, d); e += vec3(1.0, 0.84, 0.66) * 14.0 * max(dot(n, d / sqrt(l2)) * 0.8 + 0.2, 0.0) / (l2 + 1.6); e *= corner(21.8 - p.x, 1.0 - abs(n.x)) * corner(4.3 - abs(z), 1.0 - abs(n.z)); }
  e *= corner(p.y, 1.0 - abs(n.y)) * corner(bay ? 4.1 - p.y : t, 1.0 - abs(n.y));
  return e * 2.6;
}
vec2 flat2(vec3 p, vec3 n){ vec3 a = abs(n); return a.x > a.y && a.x > a.z ? p.zy : a.z > a.y ? p.xy : p.xz; }
`;

// ---------- small shapes ----------
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function soft(w, h, d, r, x, y, z, n = 3) { // a box with rounded edges, for cushions and tables
  const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r, q = Math.min(r, w / 2, d / 2); s.absarc(a, b, q, 0, Math.PI / 2); s.absarc(-a, b, q, Math.PI / 2, Math.PI); s.absarc(-a, -b, q, Math.PI, Math.PI * 1.5); s.absarc(a, -b, q, Math.PI * 1.5, Math.PI * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelOffset: -r / 2, bevelSegments: n, curveSegments: 5 }); return g.rotateX(-Math.PI / 2).translate(x, y - h / 2 + r / 2, z);
}
function loop(w, l, r, y, t, h) { // a rounded light loop: flat band, w x l half sizes
  const mk = (e) => { const s = new THREE.Shape(), a = w + e - r, b = l + e - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); s.closePath(); return s; };
  const o = mk(t / 2), i = mk(-t / 2); o.holes.push(new THREE.Path(i.getPoints(12))); return new THREE.ExtrudeGeometry(o, { depth: h, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2).translate(0, y, 0);
}
const loop2 = (w, l, r) => { const s = new THREE.Shape(), a = w - r, b = l - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); return s.getPoints(10); };
function covered(seed) { // a car asleep under a fitted cloth
  const A = 96, T = 15, S = 9, pos = [], idx = [], sp = (v, e) => Math.sign(v) * Math.abs(v) ** e, ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const top = (x, z) => 0.74 + 0.10 * ss(0.3, 2.2, -z) - 0.16 * ss(1.2, 2.3, z) + (0.46 * Math.exp(-(((z + 0.3) / 1.18) ** 4))) * (1 - ss(0.42, 0.92, Math.abs(x))) + 0.05 * Math.exp(-(((Math.abs(x) - 0.78) / 0.16) ** 2) - ((Math.abs(z) - 1.35) / 0.42) ** 2);
  for (let i = 0; i <= T + S; i++) for (let a = 0; a < A; a++) {
    const th = a / A * Math.PI * 2, ox = 1.0 * sp(Math.cos(th), 0.42), oz = 2.32 * sp(Math.sin(th), 0.5), k = Math.min(1, i / T), q = Math.max(0, (i - T) / S), y0 = top(ox * k, oz * k) * (1 - 0.13 * k ** 9), fold = (Math.sin(th * 23 + seed) * 0.5 + Math.sin(th * 37 + seed * 2.3) * 0.3 + Math.sin(th * 11 + 1) * 0.4) * 0.045 * q ** 1.4, f = 1 + 0.035 * Math.sin(q * 1.6) + fold;
    pos.push(ox * k * f, y0 * (1 - q) + 0.015 * q + Math.sin(ox * k * 9 + oz * k * 5 + seed) * 0.004, oz * k * (1 + (f - 1) * 0.45));
  }
  for (let i = 0; i < T + S; i++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, p = i * A + a, r = i * A + b; idx.push(p, r, p + A, r, r + A, p + A); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function plant(seed) { // tall palm-like plant: arching blades
  const pos = [], idx = []; for (let b = 0; b < 26; b++) { const a = b * 2.4 + seed, len = 1.5 + (b * 7 % 5) * 0.22, up = 1.0 + (b % 7) * 0.16, dx = Math.cos(a), dz = Math.sin(a), n = 9; for (let i = 0; i <= n; i++) { const t = i / n, r = 0.05 + len * (t * 0.62), y = 0.75 + up * 1.35 * Math.sin(t * 2.0) * (1 - 0.1 * t), w = 0.115 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)) ** 0.7, k = pos.length / 3; pos.push(dx * r - dz * w, y - 0.03, dz * r + dx * w, dx * r, y, dz * r, dx * r + dz * w, y - 0.03, dz * r - dx * w); if (i < n) idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
function letters(glow) { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const draw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 256); if (glow) { g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '150px "Russo One", sans-serif'; g.fillStyle = '#fff'; g.shadowColor = '#fff'; for (const b of glow ? [70, 40, 20] : [0]) { g.shadowBlur = b; g.fillText('SKYRUSH', 512, 134); } t.needsUpdate = true; }; draw(); document.fonts?.load('150px "Russo One"').then(draw).catch(() => {}); return t; }

export class Showroom {
  constructor(scene, env, pos) {
    this.scene = scene; this.pmrem = env.pmrem; this.pos = pos; this.uG = { value: pos.clone() }; this.uCar = { value: new THREE.Vector4(1, 2.3, 0, 0) };
    this.group = new THREE.Group(); this.group.position.copy(pos); this.group.visible = false; scene.add(this.group); this.mats = []; this.env = null; this.built = false;
  }
  prepare() { // fetches the pictures ahead of the first visit
    if (this.tex) return this.tex; const m = new THREE.LoadingManager(() => { this.ready = true; if (this.built) { this.capture(); if (this.group.visible) this.dressCar(this.car); } }), L = new THREE.TextureLoader(m), T = (n, rep) => { const t = L.load(DIR + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = rep > 1 ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping; return t; };
    return (this.tex = { nero: T('nero.jpg', 1), onyx: T('onyx.jpg', 2), walnut: T('walnut.jpg', 1), city: T('city.jpg') });
  }
  // a lit material of this room. pic: picture laid on by position, k: metres it spans
  mat(o, { pic, k = [1, 1], bump = 0, glow = 0, off = 0 } = {}) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, ...o }), nz = noiseTex(); this.mats.push(m);
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uG: this.uG, uCar: this.uCar, uN: { value: nz } }); if (pic) sh.uniforms.uT = { value: pic };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${ROOM}\nuniform sampler2D uN; ${pic ? 'uniform sampler2D uT;' : ''}`)
        .replace('#include <map_fragment>', `vec3 rP = vFogW + cameraPosition - uG; vec3 rN = normalize(cross(dFdx(vFogW), dFdy(vFogW))); vec2 rU = flat2(rP, rN); ${pic ? `vec3 rT = texture2D(uT, (rU + ${off.toFixed(1)}) / vec2(${k[0].toFixed(3)}, ${k[1].toFixed(3)})).rgb; diffuseColor.rgb *= rT;` : ''}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (0.8 + 0.4 * texture2D(uN, rU * 0.7).g), 0.04, 1.0);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${bump ? `{ float h = texture2D(uN, rU * 3.1).a * 0.6 + texture2D(uN, rU * 7.0).g; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float dt = dot(sx, a); normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(h) * a + dFdy(h) * b) * ${bump.toFixed(4)}); }` : ''}`)
        .replace('#include <opaque_fragment>', `{ vec3 wn = inverseTransformDirection(normal, viewMatrix), e = roomE(rP, wn); float lum = clamp(dot(e, vec3(0.5)), 0.0, 1.3); reflectedLight.indirectDiffuse = e * diffuseColor.rgb * (1.0 - metalnessFactor); reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3(0.0); reflectedLight.indirectSpecular *= 0.30 + 0.70 * lum;
          outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular + totalEmissiveRadiance${glow && pic ? ` + rT * (0.35 + 0.65 * rT) * ${glow.toFixed(2)}` : ''}; outgoingLight = all(lessThan(outgoingLight, vec3(60.0))) ? min(outgoingLight, vec3(12.0)) : vec3(0.0); }\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'room' + [pic ? 1 : 0, k, bump, glow].join(); return m;
  }
  lit(c, i) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), fog: false }); }
  build() {
    this.built = true; const g = this.group, T = this.prepare(), by = new Map(), add = (m, ...q) => { if (!by.has(m)) by.set(m, []); for (const s of q) by.get(m).push(s.index ? s.toNonIndexed() : s); };
    const M = {
      nero: this.mat({ roughness: 0.13 }, { pic: T.nero, k: [4, 4] }), walnut: this.mat({ roughness: 0.34, color: '#d9dfe0' }, { pic: T.walnut, k: [1.6, 3.2] }), onyx: this.mat({ roughness: 0.1, color: '#6b5a48' }, { pic: T.onyx, k: [4, 4], glow: 0.8, off: 2 }),
      brass: this.mat({ color: '#e0ab5c', metalness: 1, roughness: 0.22 }), steel: this.mat({ color: '#0c0c0e', metalness: 0.5, roughness: 0.34 }), plaster: this.mat({ color: '#3a3430', roughness: 0.95 }), dark: this.mat({ color: '#0d0c0c', roughness: 0.6 }),
      leather: this.mat({ color: '#8a4320', roughness: 0.42 }, { bump: 0.02 }), silk: this.mat({ color: '#5b0f18', roughness: 0.40, metalness: 0.15 }), silk2: this.mat({ color: '#2a2d34', roughness: 0.38, metalness: 0.2 }), rug: this.mat({ color: '#a89c88', roughness: 1 }, { bump: 0.05 }), chrome: this.mat({ color: '#e8eaee', metalness: 1, roughness: 0.08 }), leaf: this.mat({ color: '#2f5a26', roughness: 0.45, side: THREE.DoubleSide }), white: this.mat({ color: '#e9e6e0', roughness: 0.18 }), red: this.mat({ color: '#b3121a', roughness: 0.12 }), blue: this.mat({ color: '#12376b', roughness: 0.12 }), visor: this.mat({ color: '#15100a', metalness: 0.9, roughness: 0.06 }),
      strip: this.lit('#ffc48a', 4.2), halo: this.lit('#fff0dd', 8.5), spot: this.lit('#ffd9ae', 14), panel: this.lit('#ffeedd', 2.2) };
    // ceiling: a dark raft with a lit edge, loops of light over the car, small spots along the walls
    add(M.plaster, box(2 * X, 0.1, 2 * Z, 0, H + 0.05, 0)); add(M.steel, box(11, 0.28, 14.4, 0, H - 0.2, 0)); add(M.brass, box(11.06, 0.035, 14.46, 0, H - 0.335, 0)); add(M.strip, box(10.7, 0.05, 14.1, 0, H - 0.03, 0));
    for (const [w, l, y] of HALO) { add(M.halo, loop(w, l, 0.75, y, 0.1, 0.06)); add(M.brass, loop(w, l, 0.75, y + 0.062, 0.15, 0.05)); for (const s of [-1, 1]) for (const e of [-1, 1]) add(M.steel, new THREE.CylinderGeometry(0.008, 0.008, H - 0.3 - y, 5).translate(s * (w - 0.01), (H - 0.3 + y) / 2, e * (l - 1.2))); } add(M.panel, new THREE.ExtrudeGeometry(new THREE.Shape(loop2(1.2, 2.65, 0.7)), { depth: 0.02, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, 4.99, 0));
    const can = (x, z) => add(M.brass, new THREE.CylinderGeometry(0.075, 0.075, 0.03, 14).translate(x, H - 0.012, z)) || add(M.spot, new THREE.CylinderGeometry(0.045, 0.045, 0.034, 10).translate(x, H - 0.014, z)); for (let x = -14; x <= 14; x += 2) for (const s of [-1, 1]) if (Math.abs(x) > 6.4) can(x, s * (Z - 0.62)); for (let z = -14; z <= 14; z += 2) can(X - 0.62, z);
    // end wall behind the nose of the car: backlit onyx between walnut, with the name in brass
    const slats = (x0, x1, z, s) => { add(M.dark, box(x1 - x0, H, 0.08, (x0 + x1) / 2, H / 2, z + s * 0.16)); for (let x = x0 + 0.09; x < x1; x += 0.18) add(M.walnut, box(0.105, H, 0.13, x, H / 2, z + s * 0.06)); };
    for (const s of [-1, 1]) add(M.dark, box(2 * X, H, 0.1, 0, H / 2, s * (Z + 0.15)));
    for (let i = -1; i <= 1; i++) { add(M.onyx, box(3.94, 3.1, 0.1, i * 4, 2.1, -Z + 0.1)); } for (const x of [-6.02, -2, 2, 6.02]) add(M.brass, box(0.045, 3.2, 0.16, x, 2.1, -Z + 0.12)); for (const y of [0.56, 3.68]) add(M.brass, box(12.08, 0.05, 0.16, 0, y, -Z + 0.12)); add(M.nero, box(12.4, 0.5, 0.34, 0, 0.27, -Z + 0.12), box(12.4, 2.4, 0.3, 0, 4.85, -Z + 0.1));
    for (const s of [-1, 1]) { slats(s < 0 ? -X + 0.9 : 6.3, s < 0 ? -6.3 : X - 0.9, -Z, -1); for (const x of [6.24, 9.4, 12.4]) add(M.strip, box(0.035, H, 0.03, s * x, H / 2, -Z + 0.14)); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { add(M.nero, box(1.0, H, 1.0, x * (X - 0.42), H / 2, z * (Z - 0.42))); add(M.brass, box(1.06, 0.12, 1.06, x * (X - 0.42), 0.06, z * (Z - 0.42))); }
    // wall of glass over the city
    const F = M.steel; for (let i = -4; i <= 4; i++) add(F, box(0.12, H, 0.07, -X + 0.02, H / 2, i * 3.72)); add(F, box(0.14, 0.12, 2 * Z, -X + 0.02, 0.06, 0), box(0.14, 0.24, 2 * Z, -X + 0.02, H - 0.12, 0), box(0.1, 0.06, 2 * Z, -X + 0.02, 4.3, 0));
    this.city = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uG: this.uG, t: { value: T.city }, uCar: this.uCar }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D t; varying vec3 w; ${ROOM} void main(){ vec3 d = normalize(w - cameraPosition), p = w - uG; float yaw = atan(d.z, -d.x), el = atan(d.y, length(d.xz)); vec2 u = vec2(0.5 - yaw / 3.6652, 0.5 + el / 0.9076); vec3 c = texture2D(t, clamp(u, 0.002, 0.998), 0.4).rgb; c = c * (1.0 + 1.6 * smoothstep(0.35, 0.9, max(c.r, max(c.g, c.b)))) * 1.15;
        float f = 0.04 + 0.5 * pow(1.0 - abs(d.x), 4.0); vec3 r = vec3(-d.x, d.y, d.z), q; float ring = 0.0; if (r.y > 0.02) for (int i = 0; i < 3; i++) { vec2 b = i == 0 ? vec2(1.25, 2.7) : i == 1 ? vec2(2.35, 3.95) : vec2(3.5, 5.3); q = p + r * (4.95 - 0.45 * float(i) - p.y) / r.y; ring += smoothstep(0.16, 0.04, abs(sdB(q.xz, b - 0.7) - 0.7)); } gl_FragColor = vec4(c * (1.0 - f) + f * (vec3(0.05, 0.035, 0.025) + vec3(1.0, 0.9, 0.78) * ring * 2.4), 1.0); }` });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2 * Z, H).rotateY(Math.PI / 2).translate(-X - 0.02, H / 2, 0), this.city); g.add(pane);
    // side wall with two lit bays, a covered car asleep in each
    const w0 = X + 0.1; add(M.nero, box(0.3, H, 4.2, w0, H / 2, 0), box(0.3, H, 5.4, w0, H / 2, -13.4), box(0.3, H, 5.4, w0, H / 2, 13.4), box(0.3, H - 4.1, 2 * Z, w0, (H + 4.1) / 2, 0));
    BAYS.forEach((z, i) => { add(M.dark, box(6, 0.1, 8.8, X + 3, 4.15, z), box(5.9, 4.1, 0.1, X + 3, 2.05, z - 4.35), box(5.9, 4.1, 0.1, X + 3, 2.05, z + 4.35)); slatsX(z); for (const s of [-1, 1]) add(M.brass, box(0.4, 4.16, 0.06, w0 - 0.02, 2.08, z + s * 4.28)); add(M.brass, box(0.4, 0.06, 8.6, w0 - 0.02, 4.12, z)); add(M.strip, box(0.05, 0.04, 8.4, X + 5.5, 4.06, z), box(0.04, 0.03, 8.4, X + 5.68, 0.03, z)); add(M.panel, box(1.1, 0.03, 3.4, X + 2.7, 4.08, z)); add(i ? M.silk2 : M.silk, covered(i * 3 + 1).rotateY(-Math.PI / 2 + (i ? 0.38 : -0.38)).translate(X + 2.75, 0, z)); });
    function slatsX(z) { add(M.dark, box(0.1, 4.1, 8.8, X + 5.95, 2.05, z)); for (let q = -4.2; q <= 4.2; q += 0.18) add(M.walnut, box(0.13, 4.1, 0.105, X + 5.8, 2.05, z + q)); }
    // lounge: lit walnut shelves with helmets and cups, sofa, table, rug
    slats(-X + 0.9, -6.3, Z, 1); slats(6.3, X - 0.9, Z, 1); for (const s of [-1, 1]) for (const x of [9.4, 12.4]) add(M.strip, box(0.035, H, 0.03, s * x, H / 2, Z - 0.14)); const z1 = Z - 0.3; add(M.walnut, box(12.6, H, 0.08, 0, H / 2, Z + 0.06), box(0.12, H, 0.62, -6.3, H / 2, z1), box(0.12, H, 0.62, 6.3, H / 2, z1)); for (const x of [-3.78, -1.26, 1.26, 3.78]) add(M.walnut, box(0.06, 4.6, 0.5, x, 2.9, z1)); const paint = [M.red, M.white, M.blue, M.chrome];
    for (let r = 0; r < 4; r++) { const y = 0.62 + r * 1.18; add(M.walnut, box(12.6, 0.06, 0.54, 0, y, z1)); add(M.strip, box(12.4, 0.022, 0.022, 0, y + 1.13, z1 + 0.22)); if (r < 3) for (let c = 0; c < 5; c++) { const x = -5.04 + c * 2.52, k = (r * 5 + c * 3) % 4; if ((r + c) % 2) { for (const e of [-0.42, 0.42]) { const m = paint[(k + (e > 0 ? 1 : 0)) % 4]; add(m, new THREE.SphereGeometry(0.2, 24, 18).scale(0.92, 1, 1.12).translate(x + e, y + 0.24, z1 - 0.02)); add(M.visor, new THREE.SphereGeometry(0.205, 20, 8, Math.PI * 1.18, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.2).scale(0.93, 1, 1.13).translate(x + e, y + 0.24, z1 - 0.025)); add(M.steel, new THREE.CylinderGeometry(0.13, 0.15, 0.05, 20).translate(x + e, y + 0.055, z1)); } }
      else { const h = 1 + 0.25 * (k % 2), cup = lathe([[0, 0], [0.13, 0], [0.13, 0.05], [0.05, 0.08], [0.025, 0.18], [0.04, 0.24], [0.12, 0.34], [0.165, 0.5], [0.155, 0.5], [0.1, 0.34], [0, 0.28]]).scale(h, h, h); add(k > 1 ? M.chrome : M.brass, cup.clone().translate(x - 0.45, y + 0.03, z1), cup.scale(0.8, 0.8, 0.8).translate(x, y + 0.03, z1 - 0.05)); add([M.leather, M.white, M.steel, M.red][k], box(0.05, 0.36, 0.26, x + 0.42, y + 0.21, z1), box(0.045, 0.33, 0.25, x + 0.475, y + 0.195, z1), box(0.06, 0.38, 0.27, x + 0.535, y + 0.22, z1)); } } }
    add(M.steel, box(12.5, 0.58, 0.56, 0, 0.3, z1)); for (let c = -2; c <= 2; c++) add(M.brass, box(0.5, 0.02, 0.03, c * 2.52, 0.46, z1 - 0.29));
    const sz = 12.7, so = (w, h, d, r, x, y, z) => add(M.leather, soft(w, h, d, r, x, y, z)); add(M.rug, box(6.6, 0.03, 3.6, 0, 0.015, sz - 1.0)); so(3.5, 0.34, 1.0, 0.12, 0, 0.3, sz); for (const e of [-1, 1]) { so(0.3, 0.62, 1.04, 0.12, e * 1.85, 0.4, sz); so(1.66, 0.2, 0.82, 0.09, e * 0.84, 0.55, sz - 0.08); so(1.66, 0.52, 0.26, 0.1, e * 0.84, 0.82, sz + 0.36); } so(3.9, 0.74, 0.22, 0.1, 0, 0.5, sz + 0.52); for (const x of [-1.8, 1.8]) for (const e of [-0.4, 0.4]) add(M.brass, new THREE.CylinderGeometry(0.02, 0.014, 0.14, 8).translate(x, 0.07, sz + e));
    for (const e of [-1, 1]) { const q = [soft(0.86, 0.3, 0.86, 0.12, 0, 0.36, 0), soft(0.86, 0.62, 0.2, 0.09, 0, 0.72, 0.38), soft(0.18, 0.44, 0.86, 0.08, 0.45, 0.46, 0), soft(0.18, 0.44, 0.86, 0.08, -0.45, 0.46, 0)]; for (const s of q) add(M.leather, s.rotateY(e * 1.25).translate(e * 3.0, 0, sz - 1.3)); }
    add(M.nero, soft(1.7, 0.09, 0.9, 0.06, 0, 0.36, sz - 1.7)); add(M.brass, box(1.3, 0.3, 0.03, 0, 0.17, sz - 1.98), box(1.3, 0.3, 0.03, 0, 0.17, sz - 1.42)); add(M.white, box(0.36, 0.035, 0.26, -0.35, 0.425, sz - 1.7)); add(M.brass, lathe([[0, 0], [0.06, 0], [0.1, 0.1], [0.05, 0.24], [0.06, 0.28]]).translate(0.45, 0.405, sz - 1.65));
    for (const [x, z, k] of [[-14, -13.6, 1], [-14, 13.4, 2], [14, 13.4, 3.4], [-14, 0, 5]]) { add(M.leaf, plant(k).translate(x, 0, z)); add(M.nero, lathe([[0, 0.02], [0.3, 0.02], [0.42, 0.75], [0.38, 0.75], [0.36, 0.68], [0, 0.68]], 32).translate(x, 0, z)); add(M.brass, new THREE.TorusGeometry(0.4, 0.014, 6, 40).rotateX(Math.PI / 2).translate(x, 0.75, z)); }
    for (const [m, l] of by) { l.forEach((q) => q.deleteAttribute('uv')); const o = new THREE.Mesh(mergeGeometries(l), m); o.name = 'room'; g.add(o); }
    // the name: brass letters with depth, light spilling out from behind
    const sign = letters(false), face = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(1.25), alphaMap: sign, alphaTest: 0.5, alphaToCoverage: true, fog: false }), side = new THREE.MeshBasicMaterial({ color: '#6b431a', alphaMap: sign, alphaTest: 0.5, fog: false });
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.9), i === 5 ? face : side); o.position.set(0, 4.72, -Z + 0.31 + i * 0.022); g.add(o); }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.9), new THREE.MeshBasicMaterial({ map: letters(true), color: new THREE.Color('#ffa552').multiplyScalar(0.8), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); gl.position.set(0, 4.72, -Z + 0.27); g.add(gl);
    this.floor(T); this.capture();
  }
  floor(T) {
    this.rt = new THREE.WebGLRenderTarget(512, 512, { samples: 4, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.rm = new THREE.Matrix4(); this.eye = new THREE.PerspectiveCamera();
    const things = [[18.75, -6.4, 2.2, 1.1], [18.75, 6.4, 2.2, 1.1], [0, 12.7, 1.95, 0.5], [3, 11.4, 0.45, 0.45], [-3, 11.4, 0.45, 0.45], [0, 11, 0.8, 0.4], [-14, -13.6, 0.25, 0.25], [-14, 13.4, 0.25, 0.25], [14, 13.4, 0.25, 0.25], [-14, 0, 0.25, 0.25]].map((a) => `o *= 1.0 - 0.8 * smoothstep(0.5, -0.2, sdB(p.xz - vec2(${a[0].toFixed(2)}, ${a[1].toFixed(2)}), vec2(${a[2].toFixed(2)}, ${a[3].toFixed(2)})));`).join('\n');
    const m = (this.fm = new THREE.ShaderMaterial({ uniforms: { uG: this.uG, uCar: this.uCar, uT: { value: T.nero }, uN: { value: noiseTex() }, uR: { value: this.rt.texture }, uM: { value: this.rm }, uOn: { value: 1 } }, vertexShader: 'uniform mat4 uM; varying vec3 w; varying vec4 r; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; r = uM * p; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D uT, uN, uR; uniform float uOn; varying vec3 w; varying vec4 r; ${ROOM}
      void main(){ vec3 p = w - uG, v = normalize(cameraPosition - w); float R = length(p.xz), c = v.y, aa = length(fwidth(p.xz));
        vec2 q = p.xz / 2.6 + 0.5, id = floor(q), f = fract(q) - 0.5; float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5); vec2 tu = h < 0.25 ? f : h < 0.5 ? vec2(-f.y, f.x) : h < 0.75 ? -f : vec2(f.y, -f.x); tu = tu * 0.62 + vec2(h * 7.3, h * 3.1); vec2 gx = dFdx(p.xz) / 2.6 * 0.62, gy = dFdy(p.xz) / 2.6 * 0.62; vec3 a = textureGrad(uT, tu, gx, gy).rgb;
        float j = (0.5 - max(abs(f.x), abs(f.y))) * 2.6, joint = 1.0 - smoothstep(0.004, 0.006 + aa, j), disc = step(R, 3.42); if (disc > 0.5) { a = textureGrad(uT, p.xz / 5.4 + 0.31, dFdx(p.xz) / 5.4, dFdy(p.xz) / 5.4).rgb * 1.5; joint = 0.0; }
        float brass = 1.0 - smoothstep(0.035, 0.035 + aa, abs(R - 3.45)); brass = max(brass, (1.0 - smoothstep(0.018, 0.018 + aa, abs(sdB(p.xz, vec2(9.0, 9.0))))) * step(3.5, R)); vec4 n0 = texture2D(uN, p.xz / 5.0), n1 = texture2D(uN, p.xz / 0.9);
        float o = 1.0; ${things} float cd = sdB(p.xz, uCar.xy - 0.25) - 0.25; o *= 1.0 - 0.94 * smoothstep(0.42, -0.32, cd); float wide = 1.0 - 0.45 * smoothstep(1.7, 0.0, cd);
        vec3 e = roomE(p, vec3(0.0, 1.0, 0.0)) * o * wide; vec3 col = a * e * (1.0 - joint * 0.8);
        vec2 u = r.xy / r.w + (vec2(n0.g, n0.b) - 0.5) * 0.004; float lod = 0.25 + 1.5 * n0.g * n1.g; vec3 m = textureLod(uR, u, lod).rgb * 0.72 + textureLod(uR, u, lod + 3.2).rgb * 0.28; m = all(lessThan(m, vec3(900.0))) ? min(m, vec3(9.0)) : vec3(0.0); if (uOn < 0.5) m = e * 0.25;
        float F = 0.13 + 0.87 * pow(1.0 - c, 4.2); F *= (1.0 - joint * 0.7) * (0.88 + 0.12 * n0.g); col += m * F; col = mix(col, vec3(1.0, 0.70, 0.36) * (m * 0.72 + e * 0.16), brass);
        float led = 1.0 - smoothstep(0.012, 0.012 + aa, abs(R - 3.53)); col += vec3(1.0, 0.62, 0.30) * (led * 3.2 + 0.10 * exp(-abs(R - 3.53) * 9.0)); gl_FragColor = vec4(col, 1.0); }` }));
    const o = (this.fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * X + 12.4, 2 * Z).rotateX(-Math.PI / 2).translate(6, 0, 0), m)); this.group.add(o);
  }
  capture() { // photographs the room from where the car stands: that picture is what the paint and metal reflect
    const s = new THREE.Scene(), g = this.group, vis = g.visible, old = [this.env, this.carEnv]; s.fog = this.scene.fog; g.removeFromParent(); s.add(g); g.visible = true; g.position.set(0, -0.9, 0); this.uG.value.copy(g.position); this.fm.uniforms.uOn.value = 0;
    this.env = this.pmrem.fromScene(s, 0, 0.1, 100).texture;
    const boxes = new THREE.Group(), sb = (w, h, x, y, z, c, i) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.lit(c, i)); o.position.set(x, y, z); o.lookAt(0, 0, 0); boxes.add(o); }; // light boxes only the car sees, like in a photo studio
    for (const k of [-1, 1]) { sb(9, 1.5, k * 9, 2.5, 0.5, k < 0 ? '#dfe6ff' : '#fff0e0', 2.6); sb(1.1, 3.4, k * 5, 1.9, 9.5, '#fff4e8', 3.2); sb(1.1, 3.4, k * 5, 1.9, -9.5, '#ffe6cc', 2.6); } s.add(boxes);
    this.carEnv = this.pmrem.fromScene(s, 0, 0.1, 100).texture; boxes.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); });
    this.fm.uniforms.uOn.value = 1; g.removeFromParent(); this.scene.add(g); g.position.copy(this.pos); this.uG.value.copy(this.pos); g.visible = vis; for (const m of this.mats) { m.envMap = this.env; m.needsUpdate = true; } for (const o of old) o?.dispose?.();
  }
  alone(draw) { const off = []; for (const o of this.scene.children) if (o.visible && o !== this.group && o !== this.car && !o.isLight) { o.visible = false; off.push(o); } draw(); for (const o of off) o.visible = true; } // the city rests while you are indoors
  // the mirror picture for the floor, seen from under it
  reflect(renderer, cam) {
    if (!this.group.visible || !this.fl) return; const v = this.eye, y = this.pos.y, sz = renderer.getDrawingBufferSize(_s), k = this.low ? 0.3 : Math.min(0.6, 900 / Math.max(sz.x, sz.y)), w = Math.max(64, Math.round(sz.x * k)), h = Math.max(64, Math.round(sz.y * k)); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    cam.updateMatrixWorld(); v.position.copy(cam.position); v.position.y = 2 * y - cam.position.y; cam.getWorldDirection(_d); _d.y *= -1; v.up.set(0, 1, 0).applyQuaternion(cam.quaternion); v.up.y *= -1; v.lookAt(_t.copy(v.position).add(_d)); v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1; // seen in the mirror, left and right change places
    this.rm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    _p.setFromNormalAndCoplanarPoint(_t.set(0, 1, 0), this.pos).applyMatrix4(v.matrixWorldInverse); const P = v.projectionMatrix, e = P.elements, c = _c.set(_p.normal.x, _p.normal.y, _p.normal.z, _p.constant), q = _q; q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - 0.003; e[14] = c.w; v.projectionMatrixInverse.copy(P).invert();
    this.fl.visible = false; const old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh; this.fl.visible = true;
  }
  dressCar(car) { this.car = car; car?.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.isMeshStandardMaterial) { m.envMap = this.carEnv; m.defines.LOCAL_PROBE = 1; m.needsUpdate = true; } }); }
  show(car, on, look) { this.group.visible = on; if (!on || !car) return; if (!this.built) this.build(); if (look) this.uCar.value.set(look.w / 2, look.l / 2, 0, 0); this.dressCar(car); }
}
const _s = new THREE.Vector2(), _d = new V3(), _t = new V3(), _p = new THREE.Plane(), _c = new THREE.Vector4(), _q = new THREE.Vector4();
