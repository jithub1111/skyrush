// What a crash does to a car that is driven: the sheet metal folds where it was struck, paint is scraped off, lamps and windows break, and the car
// loses speed and is turned by the blow. It is all looks and a moment's motion: a battered car drives as well as a new one.
// car.harm is never changed, only replaced by a new one, so the rewind and the replay simply keep hold of the old ones.
import * as THREE from 'three';
const V3 = THREE.Vector3, Q = THREE.Quaternion, SLOTS = 5, _p = new V3(), _n = new V3(), _u = new V3(), _f = new V3(), _q = new Q(), ONE = new V3(1, 1, 1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, r3 = (x) => Math.round(x * 1000) / 1000;
// d: up to five dents, each [x, y, z of the blow, how wide, direction it went in (3), how deep]; s: scratches on the left, right, front, rear, 0 to 1;
// w: a crack in a window [x, y, z, how far it runs]; out: broken lamps, rear and front pair, left one first
const NEW = { d: [], s: [0, 0, 0, 0], w: null, out: [0, 0, 0, 0] };
// how far the metal at a place in the car has been folded, 0 to 1 (the same sum as in the shader)
function folded(d, x, y, z) { let a = 0; for (const o of d) { const ex = x - o[0], ey = y - o[1], ez = z - o[2], s = ex * o[4] + ey * o[5] + ez * o[6], l = Math.hypot(ex - s * o[4], (ey - s * o[5]) * 0.75, ez - s * o[6]); a = Math.max(a, soft(o[3], o[3] * 0.25, l) * (1 - soft(0, 0.35 + 2.6 * o[7], s)) * Math.min(1, o[7] / 0.2)); } return a; }
// a blow at p along n (into the car), met at v m/s. Below about 4 m/s only the paint suffers
export function hurt(car, p, n, v) {
  if (car.spec.bike || !(v > 3.5) || !car.hull) return; const H = car.harm || NEW, W = Math.abs(car.hull[0].x), L = Math.abs(car.hull[0].z), low = car.hull[0].y;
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
const NOISE = `float hh(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + 1.0), f.x), f.y); }`;
const VERT = `uniform mat4 uCar; uniform vec4 uHc[${SLOTS}], uHv[${SLOTS}]; uniform vec2 uHn; varying vec4 vHarm;
vec4 fold(vec3 p) { vec4 o = vec4(0.0); for (int i = 0; i < ${SLOTS}; i++) { float D = uHv[i].w; if (D <= 0.0) continue; vec3 d = uHv[i].xyz, e = p - uHc[i].xyz; float s = dot(e, d), r = uHc[i].w; vec3 l = e - s * d; l.y *= 0.75;
  float f = (1.0 - smoothstep(r * 0.25, r, length(l))) * (1.0 - smoothstep(0.0, 0.35 + 2.6 * D, s)), w = sin(p.x * 13.0 + p.y * 9.0) * sin(p.z * 11.0 - p.y * 15.0 + p.x * 4.0);
  o.xyz += d * D * f * (1.0 + 0.28 * w); o.y += D * 1.3 * f * (1.0 - f) * (0.35 + 0.65 * w); o.w = max(o.w, f * min(1.0, D / 0.2)); } return o; }
`;
const VNORMAL = `if (uHn.x > 0.5 && dot(objectNormal, objectNormal) > 1e-6) { mat4 hM = uCar * modelMatrix; mat3 hR = mat3(hM); vec3 p = (hM * vec4(position, 1.0)).xyz; vec4 a = fold(p); if (a.w > 0.004) { vec3 n = normalize(transpose(inverse(hR)) * objectNormal), t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))) * 0.05, u = cross(n, t);
  vec3 m = cross(t + fold(p + t).xyz - a.xyz, u + fold(p + u).xyz - a.xyz); if (dot(m, m) > 1e-12) objectNormal = normalize(transpose(hR) * m) * (dot(m, n) < 0.0 ? -1.0 : 1.0); } }`;
const VPLACE = `vHarm = vec4(0.0); if (uHn.x > 0.5) { mat4 hM = uCar * modelMatrix; vec3 p = (hM * vec4(position, 1.0)).xyz; vec4 a = fold(p); vHarm = vec4(p, a.w); if (a.w > 0.0) transformed += inverse(mat3(hM)) * a.xyz; }`;
const FRAG = `uniform vec2 uHn; uniform vec4 uScuff, uWeb; varying vec4 vHarm; float hBare, hCrack;\n${NOISE}\n`;
const FSKIN = `hBare = hCrack = 0.0; if (uHn.x > 0.5) { vec3 p = vHarm.xyz; float a = vHarm.w, y = p.y - uHn.y;
#ifdef HARM_GLASS
  vec3 e = p - uWeb.xyz; float r = length(e), g = atan(e.x, e.y + e.z * 0.6), px = max(length(fwidth(p)), 0.0008), arm = g * 2.4 + 0.5 * hn(vec2(g * 3.0, r * 9.0)), ray = abs(fract(arm) - 0.5) / 2.4 * r, ring = abs(fract(r * 6.5 + 0.35 * hn(vec2(floor(arm) * 7.0, 3.0))) - 0.5) / 6.5;
  float reach = uWeb.w * (0.45 + 0.55 * hh(vec2(floor(arm), 5.0))); hCrack = uWeb.w > 0.0 ? max(smoothstep(px + 0.0025, 0.0008, ray), 0.7 * smoothstep(px + 0.002, 0.0006, ring) * step(r, uWeb.w * 0.4)) * smoothstep(reach, reach * 0.6, r) : 0.0;
  vec2 q = p.xy * 26.0 + p.zy * 19.0; hCrack = max(hCrack, smoothstep(0.25, 0.6, a) * (0.35 + 0.5 * step(0.55, hh(floor(q + hn(q * 0.7) * 1.5))))); hCrack = clamp(hCrack, 0.0, 1.0) * 0.8; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.70), hCrack);
#else
  vec3 cx = dFdx(p), cy = dFdy(p), g = abs(normalize(cross(cx, cy) + 1e-9)); float band = smoothstep(0.02, 0.14, y) * smoothstep(0.78, 0.5, y), side = p.x > 0.0 ? uScuff.x : uScuff.y, tip = p.z > 0.0 ? uScuff.z : uScuff.w;
  float px = max(length(cx), length(cy)), near = smoothstep(0.014, 0.004, px), mid = smoothstep(0.035, 0.012, px); // what is finer than a dot of the screen is left out
  float n1 = 0.6 * hn(vec2(y * 34.0 + p.z * 0.6, p.z * 0.9)) + 0.4 * mix(0.5, hn(vec2(y * 115.0 - p.z * 1.1, p.z * 2.3)), smoothstep(0.007, 0.002, px)), n2 = mix(0.5, hn(p.xy * 23.0 + p.z * 17.0), mid), n3 = mix(0.5, hn(p.zy * 61.0 + p.x * 43.0), near), along = side * g.x * band, ends = tip * g.z * band * smoothstep(0.9, 1.5, abs(p.z));
  hBare = max(smoothstep(1.00 - 0.72 * along, 1.16 - 0.60 * along, 0.92 * n1 + 0.08 * n3 + 0.12 * step(0.01, along)), smoothstep(1.0 - 0.7 * ends, 1.12 - 0.62 * ends, 0.6 * n2 + 0.4 * n3)); hBare = max(hBare, smoothstep(0.86, 1.02, a * 0.62 + 0.36 * n2 + 0.2 * n3));
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.45 * a * n2), mix(vec3(0.035), vec3(0.30, 0.31, 0.33), smoothstep(0.25, 0.7, n3)), hBare * 0.88); metalnessFactor = mix(metalnessFactor, 0.55, hBare); roughnessFactor = min(1.0, mix(roughnessFactor + 0.16 * a, 0.52, hBare));
  float b = (a * (n2 * 0.010 + n3 * 0.003) - hBare * 0.0012) * mid; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(b) * r1 + dFdy(b) * r2), nn = abs(det) * normal - gr; if (dot(nn, nn) > 1e-20) { normal = normalize(nn); nonPerturbedNormal = normal; }
#endif
}`;
// Lets a material of a car take part. Whatever else has been done to its shader stays; the program is the same for a whole and a battered car, so nothing has to be compiled in a crash
function fit(m, U, glass) {
  if (m.userData.harm) return; Object.defineProperty(m.userData, 'harm', { value: true, enumerable: false }); const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); if (glass) (m.defines ||= {}).HARM_GLASS = '';
  m.onBeforeCompile = function (sh, r) { before?.call(m, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + VNORMAL).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VPLACE);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <clearcoat_normal_fragment_begin>', FSKIN + '\n#include <clearcoat_normal_fragment_begin>')
      .replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance *= 1.0 - smoothstep(0.32, 0.5, vHarm.w);\n#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - hBare;\n#endif').replace('#include <opaque_fragment>', '#ifdef HARM_GLASS\ndiffuseColor.a = max(diffuseColor.a, hCrack * 0.8);\n#endif\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => key + '|harm';
}
// Once a car is put together. body: everything but its wheels
export function fitHarm(root, body, ground) {
  const V4 = () => Array.from({ length: SLOTS }, () => new THREE.Vector4()), U = { uCar: { value: new THREE.Matrix4() }, uHc: { value: V4() }, uHv: { value: V4() }, uHn: { value: new THREE.Vector2(0, ground) }, uScuff: { value: new THREE.Vector4() }, uWeb: { value: new THREE.Vector4() } }, own = new Set(), twin = new Map();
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
