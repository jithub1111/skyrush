// What a crash does to a car that is driven: the sheet metal folds where it was struck, paint is scraped off, lamps and windows break, and the car
// loses speed and is turned by the blow. It is all looks and a moment's motion: a battered car drives as well as a new one.
// car.harm is never changed, only replaced by a new one, so the rewind and the replay simply keep hold of the old ones.
import * as THREE from 'three'; import { THROW } from './lean.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, SLOTS = 5, _p = new V3(), _n = new V3(), _u = new V3(), _f = new V3(), _q = new Q(), ONE = new V3(1, 1, 1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, r3 = (x) => Math.round(x * 1000) / 1000;
// d: up to five dents, each [x, y, z of the blow, how wide, direction it went in (3), how deep]; s: scratches on the left, right, front, rear, 0 to 1;
// w: a crack in a window [x, y, z, how far it runs]; out: broken lamps, rear and front pair, left one first
const NEW = { d: [], s: [0, 0, 0, 0], w: null, out: [0, 0, 0, 0] };
// how far the metal at a place in the car has been folded, 0 to 1 (the same sum as in the shader)
function folded(d, x, y, z) { let a = 0; for (const o of d) { const ex = x - o[0], ey = y - o[1], ez = z - o[2], s = ex * o[4] + ey * o[5] + ez * o[6], l = Math.hypot(ex - s * o[4], (ey - s * o[5]) * 0.75, ez - s * o[6]); a = Math.max(a, soft(o[3], o[3] * 0.25, l) * (1 - soft(0, 0.35 + 2.6 * o[7], s)) * Math.min(1, o[7] / 0.2)); } return a; }
// a blow at p along n (into the car), met at v m/s. Below about 4 m/s only the paint suffers
export function hurt(car, p, n, v) {
  if (car.spec.bike) { const u = car.up(_u).dot(n); if (car.canFall && !car.thrown && (v > THROW && Math.abs(u) < 0.6 || v > 4 && u < 0.3 && n.y > 0.5)) car.knock = { v: car.prevVel.clone(), n: n.clone() }; return; } // too hard for a rider to hold on
  if (!(v > 3.5) || !car.hull) return; const H = car.harm || NEW, W = Math.abs(car.hull[0].x), L = Math.abs(car.hull[0].z), low = car.hull[0].y;
  _q.copy(car.q).invert(); _p.copy(p).sub(car.pos).applyQuaternion(_q); _n.copy(n).applyQuaternion(_q); let deep, wide, front = 0;
  if (Math.abs(_n.y) > 0.75) { if (_n.y > 0) return; _p.set(clamp(_p.x, -0.5, 0.5), car.hull[2].y, clamp(_p.z, -0.8, 0.5)); _n.set(0, -1, 0); deep = Math.min(0.11, (v - 3.5) * 0.012); wide = 0.95; } // on its roof
  else { _n.y = 0; _n.normalize(); _p.y = low + 0.36; const flat = soft(0.86, 0.985, Math.abs(_n.z));
    if (Math.abs(_n.z) * W > Math.abs(_n.x) * L * 0.42) { front = -Math.sign(_n.z); _p.z = front * L; _p.x = clamp(_p.x, -W, W) * (1 - 0.85 * flat); deep = clamp((v - 2.5) * 0.02, 0.03, 0.34); wide = 0.8 + 0.45 * flat; } else { _p.x = -Math.sign(_n.x) * W; _p.z = clamp(_p.z, -L, L); deep = clamp((v - 2.5) * 0.013, 0.02, 0.15); wide = 0.85; } }
  const d = H.d.slice(), same = d.findIndex((o) => Math.hypot(o[0] - _p.x, o[1] - _p.y, o[2] - _p.z) < 0.7 && o[4] * _n.x + o[5] * _n.y + o[6] * _n.z > 0.6), top = Math.abs(_n.y) > 0.5 ? 0.13 : front ? 0.38 : 0.17;
  if (same >= 0) { const o = d[same]; d[same] = [...o.slice(0, 3), Math.max(o[3], wide), ...o.slice(4, 7), r3(Math.min(top, Math.max(o[7], deep) + 0.3 * Math.min(o[7], deep)))]; }
  else { const o = [_p.x, _p.y, _p.z, wide, _n.x, _n.y, _n.z, deep].map(r3); if (d.length < SLOTS) d.push(o); else { let k = 0; d.forEach((q, i) => { if (q[7] < d[k][7]) k = i; }); if (d[k][7] < deep) d[k] = o; } }
  const s = H.s.slice(), k = front ? (front > 0 ? 2 : 3) : _p.x > 0 ? 0 : 1; s[k] = r3(Math.min(1, s[k] + 0.1 + v * 0.02)); const w = v > 11 && !(H.w && H.w[3] > v * 0.06) ? [_p.x * 0.55, low + 0.86, front > 0 ? 0.62 : front < 0 ? -1.15 : _p.z * 0.3, Math.min(1.2, v * 0.055)].map(r3) : H.w;
  const lamp = (x, z) => (folded(d, x, low + 0.42, z) > 0.42 ? 1 : 0); car.harm = { d, s, w, out: [lamp(W * 0.72, -L), lamp(-W * 0.72, -L), lamp(W * 0.72, L), lamp(-W * 0.72, L)].map((o, i) => o || H.out[i]) };
}
// sliding along something: only the paint on that side goes
export function graze(car, n, v, dt) {
  if (car.spec.bike || v < 6) return; const x = _n.copy(n).applyQuaternion(_q.copy(car.q).invert()).x; if (Math.abs(x) < 0.7) return; const H = car.harm || NEW, k = x < 0 ? 0 : 1, a = (car.rub ||= [0, 0]); if (H.s[k] > 0.8) return;
  a[k] += dt * v * 0.02; if (a[k] < 0.05) return; const s = H.s.slice(); s[k] = r3(Math.min(0.85, s[k] + a[k])); a[k] = 0; car.harm = { ...H, s };
}
// A driven car runs into one that is not driven by the physics (traffic, parked). n points from the car to it, J: closing speed, k: its share of the weight,
// end: which end of the car was struck (1 front, -1 rear, 0 the middle). Metal that folds takes speed with it, and a blow off the middle turns the car
export const MASHED = 0.07, RAM = 0.34, FULL = 26; // share of all speed lost in a crash at FULL m/s or more: against a wall, and by whoever runs into a car (on top of what the push itself takes)
export const hardness = (v) => clamp((v - 3) / (FULL - 3), 0, 1);
export function recoil(car, n, J, k, end) {
  const h = hardness(J); car.vel.addScaledVector(n, -J * k * (0.9 + 0.12 * h)); ram(car, h, 1); if (J > 1.5) car.shock = 0.9; car.fw(_f); car.up(_u); twist(car, n, J, end, h);
  _p.copy(car.pos).addScaledVector(_f, end * 1.25).addScaledVector(n, 0.95); hurt(car, _p, _n.copy(n).negate(), J * 0.75);
}
// once per crash, not for every moment the two cars touch
export function ram(car, h, k) { if (h <= 0 || car.mashT > 0) return; car.mashT = 0.35; car.vel.multiplyScalar(1 - RAM * k * Math.sqrt(h)); }
function twist(car, n, J, end, h) { const s = _n.crossVectors(_f, n).dot(_u); car.w.addScaledVector(_u, clamp(-s * end * J * 0.06, -1.1, 1.1)); if (!car.spec.bike) nod(car, _f.dot(n), h); }
// the nose dives when it meets something, the tail when it is struck from behind
export function nod(car, front, h) { if (car.contacts < 3) return; car.fw(_f); car.up(_u); car.w.addScaledVector(_p.crossVectors(_u, _f), front * h * 1.3); }

// ---------- on the picture ----------
// The scratches: long gouges in red, hairlines in green, flaked paint in blue. A real picture with smaller copies of itself, so they stay fine streaks at any
// distance and never turn into dots. 2.4 m of car by 1.2 m, repeating; drawn once, a few milliseconds
let marks = null;
function scratches() {
  if (marks) return marks; const W = 1024, H = 512, c = document.createElement('canvas'), g = c.getContext('2d'); let k = 7; const R = () => (k = (k * 16807) % 2147483647) / 2147483647; c.width = W; c.height = H; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const line = (x, y, l, tilt, w, col) => { const bow = (R() - 0.5) * 10; for (const ox of [0, -W]) for (const oy of [-H, 0, H]) { // thin at both ends
    g.fillStyle = col; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + l * 0.4, y + oy + bow - w, x + ox + l, y + oy + tilt * l); g.quadraticCurveTo(x + ox + l * 0.5, y + oy + bow + w, x + ox, y + oy); g.fill(); } };
  for (let b = 0; b < 26; b++) { const y = R() * H, x = R() * W, L = 120 + R() * 420, tilt = (R() - 0.5) * 0.05, n = 8 + R() * 16; for (let i = 0; i < n; i++) line((x + (R() - 0.3) * L * 0.5) % W, y + (R() + R() - 1) * 17, L * (0.25 + 0.75 * R()), tilt + (R() - 0.5) * 0.012, 0.7 + R() * R() * 4.5, `rgb(${70 + R() * 130 | 0},0,0)`); }
  for (let i = 0; i < 520; i++) line(R() * W, R() * H, 30 + R() * R() * 420, (R() - 0.5) * (R() < 0.15 ? 0.7 : 0.09), 0.5 + R() * 0.7, `rgb(0,${60 + R() * 190 | 0},0)`);
  for (let i = 0; i < 900; i++) { const x = R() * W, y = R() * H, r = 2 + R() * R() * 26, n = 7, q = Array.from({ length: n }, () => r * (0.45 + 0.75 * R())); g.fillStyle = `rgb(0,0,${22 + R() * 46 | 0})`; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { if (x + ox < -40 || x + ox > W + 40 || y + oy < -40 || y + oy > H + 40) continue; g.beginPath(); for (let j = 0; j < n; j++) g.lineTo(x + ox + Math.cos(j / n * 6.283) * q[j] * 1.3, y + oy + Math.sin(j / n * 6.283) * q[j]); g.fill(); } }
  marks = new THREE.CanvasTexture(c); marks.wrapS = marks.wrapT = THREE.RepeatWrapping; marks.anisotropy = 4; return marks;
}
const NOISE = `float hh(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + 1.0), f.x), f.y); }`;
// Where the metal at p has gone (xyz) and how badly it is bent (w). Sheet metal buckles: broad, smooth panels that meet in a few creases, the bonnet pushed up in the
// middle. Several blows on one spot do not add up without end. The same sum places the corners of the model and, for every dot of the picture, turns the light
const FOLD = `uniform mat4 uCar; uniform vec4 uHc[${SLOTS}], uHv[${SLOTS}]; uniform vec2 uHn; varying vec4 vHarm;
float crease(vec3 p) { float u = sin(p.x * 6.1 + p.y * 3.1 + 1.3 * sin(p.z * 4.3 + p.y * 2.9) + 0.6), v = sin(p.z * 6.3 - p.y * 5.3 + 1.4 * sin(p.x * 4.4 + 1.0)); return sqrt(u * u + 0.006) + sqrt(v * v + 0.006) - 1.1; }
vec4 fold(vec3 p) { vec4 o = vec4(0.0); float up = 0.0, k = -9.0; for (int i = 0; i < ${SLOTS}; i++) { float D = uHv[i].w; if (D <= 0.0) continue; vec3 d = uHv[i].xyz, e = p - uHc[i].xyz; float s = dot(e, d), r = uHc[i].w; vec3 l = e - s * d; l.y *= 0.75;
  float f = (1.0 - smoothstep(r * 0.2, r, length(l))) * (1.0 - smoothstep(0.0, 0.35 + 2.6 * D, s)); if (f <= 0.0) continue; if (k < -1.0) k = crease(p);
  o.xyz += d * D * f * (1.0 + mix(0.42, 0.2, abs(d.x)) * k); up = max(up, D * f * (1.0 - f) * (1.0 + 0.9 * k)); o.w = max(o.w, f * min(1.0, D / 0.2)); }
#ifdef HARM_FINE
  if (o.w > 0.25) o.xyz += normalize(o.xyz + 1e-5) * 0.0075 * smoothstep(0.25, 0.9, o.w) * crease(p.yzx * 2.7 + 1.7); // small buckles, only in the light
#endif
  float m = length(o.xyz) / 0.36; o.xyz /= sqrt(sqrt(1.0 + m * m * m * m)); o.y += up * 1.25 * smoothstep(0.3, 0.75, p.y - uHn.y); return o; }
`;
// The rear wing of some cars moves as one piece (see below): aWing tells which corners belong to it, uWing how far up, back and tilted it is, uWingAt where it turns and where it is
const WING = `attribute float aWing; uniform vec4 uWing, uWingAt; float wingOf(vec3 p) { return uWing.w > 0.5 && p.y > uWingAt.z && p.z < uWingAt.w ? aWing : 0.0; }\n`, VTILT = `{ float a = uWing.z * wingOf(position), c = cos(a), s = sin(a); objectNormal.yz = vec2(c * objectNormal.y - s * objectNormal.z, s * objectNormal.y + c * objectNormal.z); }`;
const VERT = WING + FOLD;
const VPLACE = `{ float k = wingOf(position); if (k > 0.0) { float c = cos(uWing.z), s = sin(uWing.z); vec2 e = transformed.yz - uWingAt.xy; transformed.yz += k * (vec2(c * e.x - s * e.y, s * e.x + c * e.y) - e + uWing.xy); } }
vHarm = vec4(0.0); if (uHn.x > 0.5) { mat4 hM = uCar * modelMatrix; vec3 p = (hM * vec4(position, 1.0)).xyz; vec4 a = fold(p); vHarm = vec4(p, a.w); if (a.w > 0.0) transformed += inverse(mat3(hM)) * a.xyz; }`;
const FRAG = `uniform vec4 uScuff, uWeb; uniform sampler2D uMarks; float hBare, hDull, hCrack;\n#define HARM_FINE\n${FOLD}${NOISE}\n`;
const FSKIN = `hBare = hDull = hCrack = 0.0; if (uHn.x > 0.5) { vec3 p = vHarm.xyz; float a = vHarm.w, y = p.y - uHn.y;
#ifdef HARM_GLASS
  vec3 e = p - uWeb.xyz; float r = length(e), g = atan(e.x, e.y + e.z * 0.6), px = max(length(fwidth(p)), 0.0008), arm = g * 2.4 + 0.5 * hn(vec2(g * 3.0, r * 9.0)), ray = abs(fract(arm) - 0.5) / 2.4 * r, ring = abs(fract(r * 6.5 + 0.35 * hn(vec2(floor(arm) * 7.0, 3.0))) - 0.5) / 6.5;
  float reach = uWeb.w * (0.45 + 0.55 * hh(vec2(floor(arm), 5.0))); hCrack = uWeb.w > 0.0 ? max(smoothstep(px + 0.0025, 0.0008, ray), 0.7 * smoothstep(px + 0.002, 0.0006, ring) * step(r, uWeb.w * 0.4)) * smoothstep(reach, reach * 0.6, r) : 0.0;
  vec2 q = vec2(p.x + p.z * 0.8, p.y + p.z * 0.35); float web = max(texture2D(uMarks, q * mat2(0.8, 0.6, -0.6, 0.8) * 1.1).g, texture2D(uMarks, q.yx * mat2(0.9, 0.43, -0.43, 0.9) * 1.3).g); hCrack = max(hCrack, smoothstep(0.25, 0.6, a) * (0.2 + 1.1 * web)); hCrack = clamp(hCrack, 0.0, 1.0) * 0.8; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.70), hCrack);
#else
  mat3 hR = mat3(viewMatrix) * transpose(mat3(uCar)); vec3 n = normalize(normal * hR), g = abs(n); // the skin as it was before the crash, in the car's own directions
  if (a > 0.004) { vec3 t = normalize(cross(n, g.y < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))) * 0.02, u = cross(n, t), f = fold(p).xyz, m = cross(t + fold(p + t).xyz - f, u + fold(p + u).xyz - f);
    if (dot(m, m) > 1e-14) { m = normalize(m); if (dot(m, n) < 0.0) m = -m; normal = normalize(hR * m); nonPerturbedNormal = normal; } }
  bool lie = g.y > max(g.x, g.z) * 1.2, flank = g.x > g.z; vec3 cx = dFdx(p), cy = dFdy(p);
  #define SKIN(q) (lie ? q.zx : flank ? q.zy : q.xy)
  vec2 uv = SKIN(p) / vec2(2.4, 1.2), ux = SKIN(cx) / vec2(2.4, 1.2), uy = SKIN(cy) / vec2(2.4, 1.2); vec3 big = textureGrad(uMarks, uv + 0.13, ux, uy).rgb, fine = textureGrad(uMarks, uv * 2.3 + 0.41, ux * 2.3, uy * 2.3).rgb;
  // bumpers and doors are scraped at the height where they stick out, in patches, not all over
  float band = smoothstep(0.05, 0.2, y) * smoothstep(0.82, 0.5, y), side = (p.x > 0.0 ? uScuff.x : uScuff.y) * smoothstep(0.45, 0.8, g.x) * band, tip = (p.z > 0.0 ? uScuff.z : uScuff.w) * smoothstep(0.35, 0.75, g.z) * band * smoothstep(0.9, 1.5, abs(p.z));
  float rub = max(side, tip); rub *= smoothstep(0.95 - 0.8 * rub, 1.25 - 0.6 * rub, 0.35 + hn(vec2((flank ? p.z : p.x) * 1.7 + 3.0, y * 5.0))); float hurt = max(rub, 0.55 * a * a);
  float gouge = smoothstep(0.75 - 0.6 * rub, 1.05 - 0.5 * rub, big.r) * step(0.01, rub), hair = clamp((0.75 * fine.g + 0.6 * big.g) * hurt * 1.5, 0.0, 0.8);
  float k = a > 0.2 ? crease(p) : 0.0, flake = smoothstep(0.60, 0.70, big.b * 0.75 + fine.b * 0.4 + 0.42 * smoothstep(-0.2, -0.75, k) * a) * smoothstep(0.35, 0.8, a); // paint springs off where the metal is creased
  hBare = max(gouge * 0.9, flake * 0.85); hDull = clamp(0.55 * a + 0.5 * rub + 0.5 * hair, 0.0, 1.0);
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); vec3 worn = mix(diffuseColor.rgb, vec3(mix(0.42, 0.16, smoothstep(0.25, 0.6, lum))), 0.75), raw = mix(vec3(0.34, 0.335, 0.33), vec3(0.11, 0.105, 0.10), smoothstep(0.35, 0.8, fine.r + 0.6 * fine.b));
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, worn, hair), raw, hBare) * (1.0 - 0.45 * a * smoothstep(0.1, -0.75, k)) * (1.0 - 0.35 * a * smoothstep(0.35, 0.8, big.b + 0.4 * fine.b)); // dirt and shade in the folds
  metalnessFactor = mix(metalnessFactor * (1.0 - 0.35 * a), 0.35, hBare); roughnessFactor = mix(min(1.0, roughnessFactor + 0.25 * hDull), 0.58, hBare);
#endif
}`;
// Lets a material of a car take part. Whatever else has been done to its shader stays; the program is the same for a whole and a battered car, so nothing has to be compiled in a crash
function fit(m, U, glass) {
  if (m.userData.harm) return; Object.defineProperty(m.userData, 'harm', { value: true, enumerable: false }); const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); if (glass) (m.defines ||= {}).HARM_GLASS = '';
  m.onBeforeCompile = function (sh, r) { before?.call(m, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + VTILT).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VPLACE);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <clearcoat_normal_fragment_begin>', FSKIN + '\n#include <clearcoat_normal_fragment_begin>')
      .replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance *= 1.0 - smoothstep(0.32, 0.5, vHarm.w);\n#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= (1.0 - hBare) * (1.0 - 0.45 * hDull); material.clearcoatRoughness = min(1.0, material.clearcoatRoughness + 0.35 * hDull);\n#endif').replace('#include <opaque_fragment>', '#ifdef HARM_GLASS\ndiffuseColor.a = max(diffuseColor.a, hCrack * 0.8);\n#endif\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => key + '|harm';
}
// Once a car is put together. body: everything but its wheels
export function fitHarm(root, body, ground) {
  const V4 = () => Array.from({ length: SLOTS }, () => new THREE.Vector4()), U = { uCar: { value: new THREE.Matrix4() }, uHc: { value: V4() }, uHv: { value: V4() }, uHn: { value: new THREE.Vector2(0, ground) }, uScuff: { value: new THREE.Vector4() }, uWeb: { value: new THREE.Vector4() }, uMarks: { value: scratches() }, uWing: { value: new THREE.Vector4() }, uWingAt: { value: new THREE.Vector4() } }, own = new Set(), twin = new Map();
  let plate = null; body.traverse((o) => { if (o.isMesh && o.material.name === 'Plate') { if (!plate) { plate = o.material.clone(); plate.defines = { ...o.material.defines }; } o.material = plate; } }); // number plates are shared by all cars of a kind
  body.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m.isMeshStandardMaterial) own.add(m); });
  // wheels keep their shape: where they share a material with the body they get one of their own
  const part = (m) => { if (!own.has(m)) return m; let c = twin.get(m); if (!c) { const keep = m.userData; m.userData = {}; c = m.clone(); m.userData = keep; if (m.defines) c.defines = { ...m.defines }; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; twin.set(m, c); } return c; };
  for (const w of root.userData.wheels || []) w?.piv.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(part) : part(o.material); }); for (const [m, c] of twin) c.userData = { ...m.userData };
  for (const m of own) fit(m, U, !!m.userData.pane && m.transparent);
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = VERT + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VPLACE); }; depth.customProgramCacheKey = () => 'harmdepth';
  body.traverse((o) => { if (o.isMesh && o.castShadow) o.customDepthMaterial = depth; }); root.userData.harm = { U, of: null };
}
// every picture: hands the state of the car to its materials
export function showHarm(mesh, car) {
  const h = mesh.userData.harm; if (!h) return; const H = car.harm || null, U = h.U; if (H) U.uCar.value.compose(mesh.position, mesh.quaternion, ONE).invert(); if (h.of === H) return; h.of = H; U.uHn.value.x = H ? 1 : 0; if (!H) return;
  for (let i = 0; i < SLOTS; i++) { const o = H.d[i]; if (o) { U.uHc.value[i].set(o[0], o[1], o[2], o[3]); U.uHv.value[i].set(o[4], o[5], o[6], o[7]); } else U.uHv.value[i].w = 0; } U.uScuff.value.fromArray(H.s); if (H.w) U.uWeb.value.fromArray(H.w); else U.uWeb.value.w = 0;
}

// ---------- rear wings that rise with speed ----------
// at: the wing in the model's metres, lowest y and foremost z of its pieces; stem: corners below this y stay on the car (the feet of the struts); pivot: y and z it tilts about;
// low, high: [up, forward, tilt in radians, rear edge up is positive] at rest and at speed, counted from how the car was modelled
const WINGS = { lynx: { at: [0.90, -1.87], pivot: [0.94, -1.99], low: [0, 0, 0], high: [0.105, -0.03, 0.10], well: true }, // a flap in the boot lid
  monarch: { at: [0.835, -1.70], stem: 1.0, min: 1.0, pivot: [1.1, -1.9], low: [-0.150, 0, -0.13], high: [0, 0, 0] } };
export const UP_AT = 60 / 2.237, DOWN_AT = 45 / 2.237, RISE = 0.9; // m/s, and seconds from one end to the other
// Once per loaded model: finds the pieces of the wing and marks their corners. Only what lies in the wing's corner of the car is looked at
export function markWing(id, scene) {
  const S = WINGS[id]; if (!S) return scene; const [Y, Z] = S.at;
  scene.traverse((o) => { if (!o.isMesh) return; for (const g of new Set([o.geometry, ...(o.geometry.fine || []), ...(o.geometry.far || [])])) { if (!g || g.attributes.aWing) continue;
    const P = g.attributes.position, n = P.count, W = new Uint8Array(n), I = g.index; g.setAttribute('aWing', new THREE.BufferAttribute(W, 1)); if (!I || /wheel/i.test(o.parent?.name + o.name)) continue;
    const up = new Map(), key = new Map(), find = (i) => { while (up.get(i) !== i) { up.set(i, up.get(up.get(i))); i = up.get(i); } return i; }, bad = new Set(), inn = (i) => P.getY(i) > Y && P.getZ(i) < Z;
    const add = (i) => { if (up.has(i)) return; up.set(i, i); const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 2000)).join(); if (key.has(k)) up.set(find(i), find(key.get(k))); else key.set(k, i); }; // corners in one place are one corner
    for (let t = 0; t < I.count; t += 3) { const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], q = v.filter(inn); if (!q.length) continue; q.forEach(add); for (const i of q) up.set(find(i), find(q[0])); if (q.length < 3) bad.add(q[0]); }
    const no = new Set([...bad].map(find)), top = new Map(); for (const i of up.keys()) { const r = find(i); top.set(r, Math.max(top.get(r) ?? -9, P.getY(i))); }
    for (const i of up.keys()) { const r = find(i); if (!no.has(r) && top.get(r) > (S.min ?? 0) && P.getY(i) > (S.stem ?? 0)) W[i] = 1; }
  } }); return scene;
}
// What a raised flap uncovers: the well it lay in, its own underside and two arms. Made once from the flap itself
const WELLS = {};
function well(id, body) {
  if (WELLS[id]) return WELLS[id]; let g = null; body.traverse((o) => { if (!o.isMesh) return; const q = o.geometry.fine ? o.geometry.fine[1] : o.geometry; if (!g && q.attributes.aWing?.array.includes(1) && q.index && !/^(Cast|L2)$/.test(o.name)) g = q; }); if (!g) return null;
  const P = g.attributes.position, W = g.attributes.aWing, I = g.index, pos = [], mark = [], idx = [], S = WINGS[id];
  for (const [dy, dz, w] of [[-0.016, 0.004, 0], [-0.009, 0.003, 1]]) { const at = new Map(), corner = (i) => { if (!at.has(i)) { at.set(i, mark.length); pos.push(P.getX(i) * 0.985, P.getY(i) + dy, P.getZ(i) + dz); mark.push(w); } return at.get(i); }; for (let t = 0; t < I.count; t += 3) { const v = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (v.every((i) => W.getX(i))) idx.push(...v.map(corner)); } }
  for (const x of [-0.31, 0.31]) { const b = mark.length, z = S.pivot[1]; for (const y of [S.pivot[0] - 0.03, S.pivot[0]]) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + a * 0.022, y, z + 0.01 + c * 0.045); mark.push(y === S.pivot[0] ? 1 : 0); } for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; idx.push(b + k, b + k + 4, b + n, b + n, b + k + 4, b + n + 4); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('aWing', new THREE.BufferAttribute(new Uint8Array(mark), 1)); q.setIndex(idx); q.computeVertexNormals(); return (WELLS[id] = q);
}
// before the damage is laid over the car. A bought wing stands on the flap, which then stays down
export function fitWing(car, root, body, custom) {
  const S = WINGS[car.id]; if (!S || S.well && custom.wing) return; root.userData.wing = { S, k: 0, up: false, t: null }; if (!S.well) return; const g = well(car.id, body); if (!g) return;
  const m = new THREE.MeshStandardMaterial({ name: 'Well', color: '#0b0c0e', roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }); m.defines.LOCAL_PROBE = 1; const o = new THREE.Mesh(g, m); o.name = 'Well'; o.visible = false; root.userData.wing.well = o; body.add(o);
}
export function showWing(mesh, v) {
  const w = mesh.userData.wing, h = mesh.userData.harm; if (!w || !h) return; const now = performance.now(), first = w.t === null, dt = first ? 0 : Math.min(0.1, Math.max(0, now - w.t) / 1000); w.t = now; v = Math.abs(v || 0); if (v > UP_AT) w.up = true; else if (v < DOWN_AT) w.up = false;
  const to = w.up ? 1 : 0, was = w.k; w.k = first ? to : was < to ? Math.min(to, was + dt / RISE) : Math.max(to, was - dt / RISE); if (!first && w.k === was) return;
  const { S } = w, e = soft(0, 1, w.k), [a, b, c] = S.low.map((q, i) => q + (S.high[i] - q) * e); h.U.uWing.value.set(a, b, c, 1); h.U.uWingAt.value.set(S.pivot[0], S.pivot[1], S.at[0] - 0.05, S.at[1] + 0.01); if (w.well) w.well.visible = w.k > 0;
}
