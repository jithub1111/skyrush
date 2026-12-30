// The view from the driver's seat: a full interior round the player, with a steering wheel that turns, live gauges and a map.
// The models (models/cabin/*.json) come from tools/cabin: points, what kind of surface each one is, and how much light reaches it
// from six sides (sun ahead left, ahead right, sky, sun behind left, behind right, the lamps inside), worked out beforehand: for the big
// surfaces ('big') as two pictures, for small parts at each point. So the
// light in the cabin follows the sun, the street lamps and the time of day without a single real light.
import * as THREE from 'three'; import { picture } from './body.js'; import { loadRider, riderParts } from './rider.js'; import { VIEW } from './mirror.js';

const EYE = 0.36, W0 = [EYE, -0.305, 0.5], TILT = 0.42, COLS = 28, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V3 = THREE.Vector3;
// which interior a car has, and its colours. hide = the leather one sees, base = the dark leather round it. trim 'car' = the paint of the car. kind: 0 lacquer, 1 wood, 2 carbon, 3 brushed metal
const L = (style, o) => ({ style, y: 0, pad: '#26262a', base: '#28282c', hide: '#36363b', seam: '#c02018', trim: '#26262a', kind: 2, suede: '#2c2c30', knit: '#37373c', bolster: null, led: null, sleeve: '#2e3036', stripe: '#5b5e66', ...o });
const LOOKS = {
  aurora: L('sport', { hide: '#d6d2ca', seam: '#8b949c', knit: '#2c2d31', trim: 'car', kind: 0 }), vortex: L('sport', { hide: '#6f767d', seam: '#00c9b4', led: '#00e0c8' }), comet: L('sport', { seam: '#ffc400', trim: 'car', kind: 0 }), brute: L('muscle', { seam: '#e8c21a', trim: '#b9bcc2', kind: 3 }),
  ridge: L('sport', { seam: '#2ad4ff', led: '#2ad4ff' }), tormenta: L('sport', { hide: '#3a3633', seam: '#ff7a1a', led: '#ff8a2a' }), monarch: L('sport', { hide: '#8f4a1f', pad: '#241a15', base: '#241a15', seam: '#e0bd92', trim: '#b9bcc2', kind: 3, suede: '#2a211c' }), toro: L('sport', { hide: '#7c1712', seam: '#d8402c', led: '#ff4a2a' }),
  notte: L('sport', { hide: '#6b4a34', pad: '#211a16', base: '#211a16', seam: '#e8d0a0' }), brio: L('sport', { hide: '#3a3b40', seam: '#f0f0f0', trim: 'car', kind: 0 }), outlaw: L('muscle', { hide: '#6a1f17', seam: '#f0e4dc', trim: '#1a1a1c', kind: 2 }), lynx: L('gt', { hide: '#b29f80', pad: '#2a221c', base: '#2a221c', seam: '#5a3a22', trim: '#1a1310', kind: 1 }),
  fiamma: L('gt', { hide: '#b98a55', pad: '#241d18', base: '#241d18', seam: '#f0e2c8', trim: '#1a1a1c', kind: 0 }), regent: L('gt', { hide: '#9a4d1c', pad: '#2a1810', base: '#2a1810', seam: '#f2dfc0', trim: '#54260e', kind: 1 }),
  summit: L('suv', { y: 0.02, hide: '#b9ae97', pad: '#2a2320', base: '#2a2320', seam: '#e4dac6', trim: '#43210f', kind: 1, suede: '#8f887a', knit: '#b4ac9c' }), bastion: L('suv', { y: 0.05, hide: '#6e1a16', seam: '#e8d8c8', kind: 2 }),
  wasp: L('classic', { hide: '#c0852a', seam: '#6a430e', trim: '#8a4a1c', kind: 1, knit: '#c9bda2', led: '#8a7a5a' }), hammer: L('muscle', { hide: '#34343a', seam: '#a8a8ac', trim: '#5a2c12', kind: 1 }), coaster: L('cruiser', { hide: '#cdb17c', seam: '#8a6c34', trim: 'car', kind: 0, led: '#8a7a5a' }),
  argent: L('sport', { hide: '#33343a', seam: '#c9ced6', trim: '#26262a', kind: 2 }), kurier: L('sport', { hide: '#3b2b26', seam: '#e3a71a', trim: 'car', kind: 0 }), falke: L('sport', { hide: '#5a1418', seam: '#d8d8dc', trim: '#8d9096', kind: 3 }),
  hopper: L('sport', { hide: '#3a3b3f', seam: '#8a8c92', trim: '#1c1c1f', kind: 0, knit: '#4a4642' }), kitsune: L('classic', { hide: '#2b2624', seam: '#8a6a4a', trim: '#5a3216', kind: 1, led: '#8a7a5a' }),
  baron: L('suv', { y: -0.01, hide: '#8a5a34', pad: '#221c19', base: '#221c19', seam: '#e6cfb0', trim: '#5d6066', kind: 3 }), kanzler: L('suv', { y: -0.01, hide: '#c3b190', pad: '#2a221c', base: '#2a221c', seam: '#7a5c38', trim: '#3a1d0d', kind: 1 }),
};
const FIX = { metal: ['#9a9da3', 0.28, 1], alu: ['#a9acb1', 0.38, 1], gloss: ['#060607', 0.07, 0], plastic: ['#232326', 0.6, 0], carpet: ['#232327', 1, 0], mark: ['#d8271c', 0.5, 0], chrome: ['#dcdee2', 0.07, 1], red: ['#b80a0e', 0.22, 0], button: ['#242428', 0.42, 0], carbon: ['#26262a', 0.16, 0], mirror: ['#dfe4ea', 0.02, 1], grille: ['#2a2a2d', 0.45, 0], frit: ['#040405', 0.6, 0], white: ['#d9d7d0', 0.4, 0] };
const KIND = { pad: 1, hide: 1, base: 1, suede: 2, carpet: 2, knit: 2, carbon: 3, mirror: 5, led: 6, mark: 7, paint: 8, quilt: 9, perf: 10, grille: 11, alu: 12 }; // 1 grain, 2 cloth, 3 carbon, 4 wood, 9 quilted, 10 with small holes, 11 loudspeaker, 12 brushed
// the signs on the keys, 8 x 8 in one picture
const ICONS = ['phone', 'voice', 'next', 'prev', 'plus', 'minus', 'vol', 'start', 'modes', 'lamp', 'park', 'beam', 'oil', 'water', 'fuel', 'temp', 'fan', 'ac', 'rear', 'front', 'hazard', 'recirc', 'esc', 'lift', 'exh', 'sport', 'hgate', 'r', 'n', 'd', 'up', 'down', 'seat', 'win', 'lock', 'mirror'];

const VERT = `
attribute float mid;
#ifdef BIG
attribute vec2 lm, me; varying vec2 vL, vM;
#else
attribute vec3 la, lb; varying vec3 vA, vB;
#endif
 uniform vec4 uM[${COLS}]; uniform vec4 uK[${COLS}]; uniform vec3 uEye, uHang; uniform mat4 uCar;
varying vec3 vP, vN, vV; flat varying vec4 fC; flat varying vec4 fK;
void main() {
  vP = position; int i = int(mid + 0.5); fC = uM[i]; fK = uK[i]; vec4 c = uCar * vec4(position, 1.0); vV = c.xyz - uEye; vN = mat3(uCar) * normal;
#ifdef BIG
  vL = lm; vM = me * 3.2767;
#else
  vA = la * la; vB = lb * lb * vec3(1.0, 1.0, 4.0);
#endif
 
  vec3 at = position; if (fK.w > 0.5 && abs(at.x) < 0.115 && at.y > uHang.y && at.z > uHang.z) at.x += uHang.x; // the middle mirror moves over where the picture is too narrow for it
  vec4 m = modelViewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * m; float d = -m.z; gl_Position.z = -d + 0.02 * (d - 0.035); // the cabin has the nearest slice of the depth to itself: no wall or rail outside ever reaches in
}`;
const FRAG = `
uniform vec3 uSky, uHaze, uSunC, uLed, uLedC, uLampC; uniform vec4 uSun, uLamp; uniform float uFlash, uOut; uniform sampler2D uGrain; uniform vec3 uDir, uSeam; uniform sampler2D uRear; uniform vec4 uGlassA, uGlassB; uniform float uSeen;
#ifdef BIG
uniform sampler2D uLa, uLb; varying vec2 vL, vM;
#else
varying vec3 vA, vB;
#endif
varying vec3 vP, vN, vV; flat varying vec4 fC; flat varying vec4 fK;
vec3 around(vec3 r, float ro) { // what a surface in the cabin mirrors: the sky through the glass, the dark inside, the road
  float s = 0.05 + ro * 0.5, front = smoothstep(0.05 - s, 0.3 + s, r.z) * smoothstep(-0.02 - s, 0.12 + s, r.y) * smoothstep(0.62 + s, 0.42 - s, r.y), side = smoothstep(0.62 - s, 0.8 + s, abs(r.x)) * smoothstep(-0.1 - s, 0.08 + s, r.y) * smoothstep(0.5 + s, 0.3 - s, r.y);
  float w = max(max(front, side * 0.7), uOut); vec3 sky = mix(uHaze * 0.35, mix(uHaze, uHaze * 1.3, smoothstep(0.0, 0.6, r.y)), smoothstep(-0.06 - ro * 0.4, 0.05 + ro * 0.4, r.y)); return mix(uSky * 0.05 + uLedC * 0.03, sky, w); }
void main() {
  vec3 n = normalize(vN), v = normalize(vV); float kind = fK.z, ro = fK.x, me = fK.y; { float f = dot(n, v); if (f > -0.02) n = normalize(n - v * (f + 0.02)); } vec3 col = fC.rgb; float det = 1.0;
#ifdef BIG
  vec3 A = texture2D(uLa, vL).rgb, B = texture2D(uLb, vL).rgb; A *= A; B *= B * vec3(1.0, 1.0, 4.0); vec2 q = vM;
#else
  vec3 A = vA, B = vB; vec3 a = abs(n); vec2 q = a.y > a.x && a.y > a.z ? vP.xz : a.x > a.z ? vP.zy : vP.xy;
#endif
  vec2 qx = dFdx(q), qy = dFdy(q); float px = length(abs(qx) + abs(qy)); vec2 slope = vec2(0.0); // slope: how the fine shape of the material tips the surface
  if (kind > 0.5 && kind < 1.5 || kind > 8.5 && kind < 10.5) { float k = smoothstep(0.0030, 0.0005, px); vec3 g = texture2D(uGrain, q * 13.0).rgb; slope = (g.rg - 0.5) * 0.62 * k; det = 1.0 + (g.r + g.g - 1.0) * 0.30 * k; ro += (g.r - 0.5) * 0.10 * k;
    if (kind > 9.5) { vec2 c = vec2(q.x, q.y * 1.1547) / 0.0062, i = floor(c); c.x += 0.5 * mod(i.y, 2.0); vec2 f = fract(c) - 0.5; float h = smoothstep(0.24, 0.17, length(f)), kk = smoothstep(0.0036, 0.0012, px); det *= mix(0.90, 1.0 - 0.9 * h, kk); }
    else if (kind > 8.5) { vec2 c = vec2(q.x + q.y * 0.62, q.x - q.y * 0.62) / 0.044, f = fract(c), e = min(f, 1.0 - f); float m = min(e.x, e.y), kk = smoothstep(0.012, 0.003, px); vec2 s = (0.5 - f) * exp(-e * 9.0) * 3.2; slope += vec2(s.x + s.y, (s.x - s.y) * 0.62) * 0.55 * kk; det *= mix(0.92, 0.42 + 0.58 * smoothstep(0.0, 0.10, m), kk); // a cushion in every diamond
      float along = e.x < e.y ? c.y : c.x, th = smoothstep(0.030, 0.018, m) * smoothstep(0.30, 0.38, abs(fract(along * 9.0) - 0.5) + 0.12) * smoothstep(0.0035, 0.0012, px); col = mix(col, uSeam, th); det = mix(det, 1.0, th); } }
  else if (kind > 1.5 && kind < 2.5) { float k = smoothstep(0.0035, 0.0006, px); vec3 g = texture2D(uGrain, q * 26.0).rgb; slope = (g.bb - 0.5) * vec2(0.35, -0.25) * k; det = 1.0 + (g.b - 0.5) * 0.65 * k + pow(1.0 - abs(dot(n, v)), 3.0) * 0.7; }
  else if (kind > 2.5 && kind < 3.5) { vec2 c = q * 230.0, i = floor(c), f = fract(c); float t = step(0.5, fract((i.x + i.y) * 0.25)), k = smoothstep(0.0035, 0.0008, px); float h = t > 0.5 ? f.x : f.y; det = mix(1.15, 0.45 + 2.2 * h * (1.0 - h) * 4.0 * (t > 0.5 ? 0.45 : 1.0), k); }
  else if (kind > 3.5 && kind < 4.5) { float s = q.y * 105.0 + 2.2 * sin(q.x * 7.0 + q.y * 24.0) + 0.8 * sin(q.x * 19.0); float g = texture2D(uGrain, vec2(q.x * 1.1, q.y * 13.0)).b, g2 = texture2D(uGrain, vec2(q.x * 0.5, q.y * 5.0)).b; det = 0.70 + 0.42 * smoothstep(-0.9, 0.9, sin(s)) + (g - 0.5) * 0.7 + (g2 - 0.5) * 0.5; }
  else if (kind > 10.5 && kind < 11.5) { vec2 c = vec2(q.x, q.y * 1.1547) / 0.0034; c.x += 0.5 * mod(floor(c.y), 2.0); float h = smoothstep(0.40, 0.30, length(fract(c) - 0.5)), k = smoothstep(0.0026, 0.0009, px); det = mix(0.55, 1.35 - 1.3 * h, k); }
  else if (kind > 11.5) { float g = texture2D(uGrain, vec2(q.x * 1.5, q.y * 45.0)).b; det = 1.0 + (g - 0.5) * 0.30 * smoothstep(0.004, 0.0008, px); slope.y = (g - 0.5) * 0.12 * smoothstep(0.004, 0.0008, px); }
  if (dot(slope, slope) > 0.0) { vec3 px1 = dFdx(vP), py1 = dFdy(vP); float D = qx.x * qy.y - qx.y * qy.x; if (abs(D) > 1e-12) { vec3 T = (px1 * qy.y - py1 * qx.y) / D, U = (py1 * qx.x - px1 * qy.x) / D; n = normalize(n + (T / max(length(T), 1e-4)) * slope.x + (U / max(length(U), 1e-4)) * slope.y); } }
  float sf = A.r * uSun.x + A.g * uSun.y + B.r * uSun.z + B.g * uSun.w; vec3 sun = uSunC * sf, lamp = uLampC * (A.r * uLamp.x + A.g * uLamp.y + B.r * uLamp.z + B.g * uLamp.w); float nl = clamp(dot(n, uDir) / max(dot(normalize(vN), uDir), 0.25), 0.4, 1.7); sun *= mix(1.0, nl, step(0.02, sf));
  vec3 lit = sun + lamp + uSky * A.b * (1.0 + uFlash) + uLedC * B.b * 0.5;
  vec3 r = reflect(v, n); float fr = pow(1.0 - abs(dot(n, v)), 5.0), f0 = me > 0.5 ? 1.0 : 0.04; vec3 spec = around(r, ro) * smoothstep(0.0, 0.5, A.b + 0.25 + uOut) * (f0 + (1.0 - f0) * fr * (1.0 - ro * 0.9)) * (1.0 - ro * 0.45);
  { float al = max(ro * ro, 0.02), nh = max(dot(n, normalize(uDir - v)), 0.0), dd = nh * nh * (al * al - 1.0) + 1.0; spec += uSunC * min(al * al / (dd * dd) * 0.25, 6.0) * (me > 0.5 ? 0.5 : 0.05) * smoothstep(0.05, 0.5, sf) * (kind > 1.5 && kind < 2.5 ? 0.0 : 1.0); } // the sun itself, on leather and metal
  if (me < 0.5) spec += uSky * A.b * pow(1.0 - abs(dot(n, v)), 3.0) * 0.05 * smoothstep(-0.2, 0.6, r.y); // leather goes pale at a flat angle
  vec3 o = me > 0.5 ? col * det * (spec + lit * (0.10 + ro * 0.4)) : col * det * lit + spec * (kind > 9.5 && kind < 11.5 ? det : 1.0);
  if (kind > 4.5 && kind < 5.5) { vec2 a = r.xy / max(-r.z, 0.02), c; if (uOut < 0.9) { a -= uGlassA.xy; a.y -= a.x * uGlassA.z; c = a * 1.35 + vec2(0.0, -0.035); } else c = vP.x > 0.0 ? (a - uGlassB.xy) * 1.6 + vec2(0.12, -0.04) : (a - uGlassB.zw) * 1.6 + vec2(-0.12, -0.04); // what is really behind (mirror.js): the middle mirror looks straight back, those outside a little to their side
    o = mix(uHaze * 0.4, texture2D(uRear, 0.5 + 0.5 * c / vec2(${VIEW[0].toFixed(3)}, ${VIEW[1].toFixed(3)})).rgb, uSeen) * vec3(0.88, 0.92, 0.94); }
  if (kind > 5.5 && kind < 6.5) o = uLed * 1.35 + spec; if (kind > 6.5 && kind < 7.5) o += col * 0.10; if (kind > 7.5) o = col * lit * 0.34 + around(r, 0.05) * (0.05 + 0.6 * fr);
  gl_FragColor = vec4(o, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function grain() { // R, G: leather pores as a slope, B: cloth and wood fibre
  const S = 256, h = new Float32Array(S * S), d = new Uint8Array(S * S * 4), P = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) P.push([rnd() * S, rnd() * S]); const G = Array.from({ length: 1024 }, () => []); P.forEach((p) => G[(p[1] >> 3) * 32 + (p[0] >> 3)].push(p));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let a = 1e9, b = 1e9; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) for (const p of G[(((y >> 3) + j + 32) % 32) * 32 + (((x >> 3) + i + 32) % 32)]) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); const q = dx * dx + dy * dy; if (q < a) { b = a; a = q; } else if (q < b) b = q; } h[y * S + x] = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 3.2); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, k = i * 4; d[k] = 128 + 100 * (h[i] - h[y * S + ((x + 1) % S)]); d[k + 1] = 128 + 100 * (h[i] - h[((y + 1) % S) * S + x]); d[k + 2] = 70 + 116 * rnd(); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const bytes = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function geo(o) {
  const g = new THREE.BufferGeometry(), p = bytes(o.p, Uint16Array), f = new Float32Array(p.length); for (let i = 0; i < f.length; i++) f[i] = o.lo[i % 3] + (o.hi[i % 3] - o.lo[i % 3]) * p[i] / 65535;
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(bytes(o.nr, Int8Array), 3, true)); g.setAttribute('mid', new THREE.BufferAttribute(bytes(o.m, Uint8Array), 1)); if (o.uv) { g.setAttribute('lm', new THREE.BufferAttribute(bytes(o.uv, Uint16Array), 2, true)); g.setAttribute('me', new THREE.BufferAttribute(bytes(o.me, Int16Array), 2, true)); } else { g.setAttribute('la', new THREE.BufferAttribute(bytes(o.a, Uint8Array), 3, true)); g.setAttribute('lb', new THREE.BufferAttribute(bytes(o.b, Uint8Array), 3, true)); }
  g.setIndex(new THREE.BufferAttribute(bytes(o.i, o.w === 2 ? Uint16Array : Uint32Array), 1)); return g;
}
// the signs: drawn once, white on nothing
function signs() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), F = '"Chakra Petch",sans-serif'; g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const line = (...p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); }, arc = (x, y, r, a = 0, b = 7) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }, dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, text = (t, s, y = 0, w = 700) => { g.font = `${w} ${s}px ${F}`; g.fillText(t, 0, y); }, poly = (...p) => { g.beginPath(); p.forEach((q) => g.lineTo(q[0], q[1])); g.closePath(); g.fill(); };
  const wave = (x, d) => { g.beginPath(); for (let i = 0; i <= 12; i++) g.lineTo(x + Math.sin(i / 12 * 6.28) * 5, -22 + i * 3.6 * d); g.stroke(); }, clock = (a, l, r) => { g.lineWidth = 4; for (let i = 0; i <= 8; i++) { const q = -Math.PI * (0.9 - 0.8 * i / 8), k = i % 4 ? 6 : 12; line([Math.cos(q) * 54, Math.sin(q) * 54 + 8], [Math.cos(q) * (54 - k), Math.sin(q) * (54 - k) + 8]); } g.font = `600 17px ${F}`; g.fillText(l, -30, 8); g.fillText(r, 30, 8); text(a, 16, 40, 600); };
  const D = {
    phone: () => { g.lineWidth = 13; arc(20, -20, 44, 1.75, 2.95); dot(12, 24, 10); dot(-23, -11, 10); }, voice: () => { g.lineWidth = 7; g.beginPath(); g.roundRect ? g.roundRect(-10, -38, 20, 42, 10) : g.rect(-10, -38, 20, 42); g.stroke(); arc(0, -8, 24, 0.2, 2.94); line([0, 16], [0, 34]); }, next: () => { poly([-28, -26], [2, 0], [-28, 26]); poly([0, -26], [30, 0], [0, 26]); }, prev: () => { poly([28, -26], [-2, 0], [28, 26]); poly([0, -26], [-30, 0], [0, 26]); },
    plus: () => { g.lineWidth = 13; line([-32, 0], [32, 0]); line([0, -32], [0, 32]); }, minus: () => { g.lineWidth = 13; line([-32, 0], [32, 0]); }, vol: () => { poly([-30, -12], [-14, -12], [4, -30], [4, 30], [-14, 12], [-30, 12]); g.lineWidth = 7; arc(4, 0, 22, -0.8, 0.8); arc(4, 0, 36, -0.8, 0.8); }, start: () => { text('ENGINE', 21, -24, 600); text('START', 31, 3); text('STOP', 21, 29, 600); },
    modes: () => { g.lineWidth = 3; ['WET', 'ROAD', 'SPORT', 'TRACK', 'OFF'].forEach((t, i) => { const a = -2.5 + i * 0.93 - 0.0; g.save(); g.rotate(a + 1.571); g.font = `600 13px ${F}`; g.fillText(t, 0, -53); g.fillRect(-1.5, -44, 3, 8); g.restore(); }); }, lamp: () => { g.lineWidth = 7; arc(0, 0, 16); for (let i = 0; i < 8; i++) { const a = i * 0.785; line([Math.cos(a) * 28, Math.sin(a) * 28], [Math.cos(a) * 40, Math.sin(a) * 40]); } },
    park: () => { g.lineWidth = 7; for (const s of [-1, 1]) { arc(s * 8, 0, 15, s < 0 ? 1.571 : -1.571, s < 0 ? 4.712 : 1.571); for (const y of [-16, 0, 16]) line([s * 32, y * 0.7], [s * 46, y]); } }, beam: () => { g.lineWidth = 7; g.beginPath(); g.moveTo(4, -24); g.quadraticCurveTo(42, 0, 4, 24); g.closePath(); g.stroke(); for (const y of [-18, -6, 6, 18]) line([-8, y], [-38, y + 8]); }, oil: () => clock('OIL', '0', '8'), water: () => clock('WATER', '40', '120'), fuel: () => clock('FUEL', 'E', 'F'),
    temp: () => { text('21°', 50, 2, 600); }, fan: () => { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * 1.571 + 0.3); g.beginPath(); g.ellipse(0, -24, 10, 18, 0.35, 0, 7); g.fill(); g.restore(); } dot(0, 0, 8); }, ac: () => text('A/C', 54), rear: () => { g.lineWidth = 6; g.strokeRect(-40, -26, 80, 52); for (const x of [-20, 0, 20]) wave(x, 1); }, front: () => { g.lineWidth = 6; g.beginPath(); g.moveTo(-32, 28); g.lineTo(-44, -20); g.quadraticCurveTo(0, -38, 44, -20); g.lineTo(32, 28); g.closePath(); g.stroke(); for (const x of [-18, 0, 18]) wave(x, 0.95); },
    hazard: () => { g.lineWidth = 9; g.strokeStyle = '#fff'; for (const s of [40, 17]) { g.beginPath(); for (let i = 0; i < 3; i++) g.lineTo(Math.sin(i * 2.094) * s, 9 - Math.cos(i * 2.094) * s); g.closePath(); g.stroke(); } }, recirc: () => { g.lineWidth = 7; line([-44, 18], [-40, -2], [-22, -4], [-10, -24], [20, -24], [34, -4], [44, 2], [44, 18], [-44, 18]); arc(2, 2, 11, 0.5, 5.4); }, esc: () => { text('ESC', 44, -8); text('OFF', 26, 30, 600); }, lift: () => { text('LIFT', 44, -8); g.lineWidth = 6; line([-14, 34], [0, 20], [14, 34]); }, exh: () => { text('EXH', 44, -8); text('LOUD', 24, 30, 600); }, sport: () => { text('S', 58, -8); text('SPORT', 22, 32, 600); },
    hgate: () => { g.lineWidth = 5; for (const x of [-28, 0, 28]) line([x, -20], [x, 20]); line([-28, 0], [28, 0]); g.font = `700 22px ${F}`; ['1', '3', '5'].forEach((t, i) => g.fillText(t, -28 + i * 28, -36)); ['2', '4', 'R'].forEach((t, i) => g.fillText(t, -28 + i * 28, 38)); }, r: () => text('R', 80), n: () => text('N', 80), d: () => text('D', 80), up: () => { g.lineWidth = 10; line([-26, 14], [0, -14], [26, 14]); }, down: () => { g.lineWidth = 10; line([-26, -14], [0, 14], [26, -14]); },
    seat: () => { g.lineWidth = 10; line([-24, -40], [-12, 22], [22, 22], [30, 38]); g.lineWidth = 5; for (const x of [4, 20]) wave(x, 0.85); }, win: () => { g.lineWidth = 7; line([-34, 28], [-34, -4], [-10, -30], [34, -30], [34, 28], [-34, 28]); line([0, 14], [0, -14]); line([-9, -5], [0, -15], [9, -5]); }, lock: () => { g.fillRect(-24, -4, 48, 36); g.lineWidth = 8; arc(0, -6, 16, 3.14, 6.28); }, mirror: () => { g.lineWidth = 7; g.beginPath(); g.ellipse(0, -6, 38, 22, 0, 0, 7); g.stroke(); line([10, 16], [18, 34]); },
  };
  ICONS.forEach((n, i) => { g.save(); g.translate((i % 8 + 0.5) * 128, ((i >> 3) + 0.5) * 128); D[n](); g.restore(); }); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t;
}
function signGeo(L) { const n = L.length, p = [], u = [], k = [], ix = []; L.forEach((m, i) => { const j = ICONS.indexOf(m.n), x = (j % 8) / 8, y = (j >> 3) / 8, e = 0.004, E = 0.121; for (const q of m.p) p.push(...q); u.push(x + e, y + e, x + E, y + e, x + E, y + E, x + e, y + E); k.push(m.c, m.c, m.c, m.c); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('kd', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(ix); return g; }
const NEAR = 'float d = -m.z; gl_Position.z = -d + 0.02 * (d - 0.035)'; // the slice of the depth that belongs to the cabin
const lin = (c) => new THREE.Color(c), _q = new THREE.Quaternion(), _s = new V3(), _a = new V3(), _e = new V3(), X = new V3(1, 0, 0);

export class Cabin {
  constructor({ scene, redraw }) {
    this.scene = scene; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.data = {}; this.style = ''; this.on = false; this.redraw = redraw; this.look = { yaw: 0, pitch: 0, x: 0, y: 0, z: 0, roll: 0, v: 0, ax: 0, az: 0 }; this.turn = 0; this.t = 0;
  }
  static fits(id) { return LOOKS[id] || LOOKS.toro; }
  load(id) { const s = Cabin.fits(id).style; return (this.data[s] ||= fetch(`./models/cabin/${s}.json`).then((r) => { if (!r.ok) throw new Error('cabin ' + r.status); return r.json(); }).then(async (d) => { for (const k in d.nodes) d.nodes[k] = geo(d.nodes[k]); [d.la, d.lb] = await Promise.all([picture(d.la, true), picture(d.lb, true)]); for (const t of [d.la, d.lb]) { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; } d.marks = signGeo(d.marks); d.wmarks = signGeo(d.wmarks); return d; }).catch((e) => { delete this.data[s]; throw e; })); }
  // puts the right interior together; until it has arrived the view stays outside
  prepare(id, paint) {
    const key = id + paint; if (this.key === key) return !!this.ready; this.key = key; this.ready = false; const LK = Cabin.fits(id);
    this.load(id).then((d) => { if (this.key !== key) return; this.build(d, LK, paint); this.ready = true; this.redraw?.(); }).catch(() => { if (this.key === key) this.key = ''; }); return false;
  }
  build(d, K, paint) {
    if (!this.u) { this.u = { uGrain: { value: grain() }, uSky: { value: new V3() }, uHaze: { value: new V3() }, uSunC: { value: new V3() }, uSun: { value: new THREE.Vector4() }, uLamp: { value: new THREE.Vector4() }, uLampC: { value: new V3() }, uLed: { value: lin('#fff') }, uLedC: { value: new V3() }, uRear: { value: null }, uSeen: { value: 0 }, uGlassA: { value: new THREE.Vector4() }, uGlassB: { value: new THREE.Vector4() }, uHang: { value: new V3() }, uFlash: { value: 0 }, uOut: { value: 0 }, uEye: { value: new V3() }, uDir: { value: new V3(0, 1, 0) }, uSeam: { value: new THREE.Color() }, uLa: { value: null }, uLb: { value: null }, uM: { value: [] }, uK: { value: [] } };
      this.dash = this.screen(512, 192); this.nav = this.screen(512, 296); }
    this.K = K; this.d = d; const u = this.u, own = K.trim === 'car' ? paint : K.trim, spec = { ...FIX, pad: [K.pad, 0.64, 0], base: [K.base, 0.56, 0], hide: [K.hide, 0.46, 0], quilt: [K.hide, 0.46, 0], perf: [K.hide, 0.52, 0], knit: [K.knit, 1, 0], suede: [K.suede, 0.98, 0], seam: [K.seam, 0.8, 0], trim: [own, K.kind === 3 ? 0.36 : 0.14, K.kind === 3 ? 1 : 0], paint: [paint, 0.1, 0], led: [K.led || '#ff5a3a', 0.4, 0] }; this.led = lin(K.led || (K.seam === '#c02018' ? '#ff3a24' : K.seam));
    u.uM.value = Array.from({ length: COLS }, (_, i) => { const s = spec[d.mats[i]] || FIX.plastic, c = lin(s[0]); if (d.mats[i] === 'trim' && K.trim === 'car') c.multiplyScalar(0.7); return new THREE.Vector4(c.r, c.g, c.b, 1); }); u.uK.value = Array.from({ length: COLS }, (_, i) => { const n = d.mats[i], s = spec[n] || FIX.plastic; return new THREE.Vector4(s[1], s[2], n === 'trim' ? [0, 4, 3, 12][K.kind] : KIND[n] || 0, n === 'gloss' || n === 'button' || n === 'mirror' ? 1 : 0); }); this.set(d);
    u.uSeam.value.set(K.seam); u.uLa.value = d.la; u.uLb.value = d.lb; this.open = !d.roof; this.g.clear(); this.parts = {};
    for (const n of ['cabin', 'big', 'wheel', 'out']) { const m = new THREE.ShaderMaterial({ defines: n === 'big' ? { BIG: 1 } : {}, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...u, uCar: { value: new THREE.Matrix4() }, uOut: { value: n === 'out' ? 1 : this.open ? 0.35 : 0 } } }), o = new THREE.Mesh(d.nodes[n], m); o.frustumCulled = false; o.renderOrder = -60; o.name = 'Cabin'; this.parts[n] = o; if (n !== 'wheel') this.g.add(o); }
    this.col = new THREE.Group(); this.col.position.fromArray(W0); this.col.rotation.x = TILT; this.col.add(this.parts.wheel); this.g.add(this.col);
    u.uSigns ||= { value: signs() }; const ink = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: u.uSigns, uSky: u.uSky, uSunC: u.uSunC, uGlow: (u.uGlow ||= { value: 0 }) }, vertexShader: `attribute float kd; varying vec2 vUv; varying float vK; void main() { vUv = uv; vK = kd; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; ${NEAR} - 0.0004 * d; }`,
      fragmentShader: 'uniform sampler2D map; uniform vec3 uSky, uSunC; uniform float uGlow; varying vec2 vUv; varying float vK; void main() { float a = texture2D(map, vUv).a; if (a < 0.02) discard; vec3 c = vK > 0.5 && vK < 1.5 ? vec3(0.85, 0.05, 0.03) : vK > 2.5 ? vec3(0.85, 0.80, 0.68) : vec3(0.78); gl_FragColor = vec4(c * (uSky * 0.42 + uSunC * 0.06 + uGlow), a * 0.92);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const sg = (g, to) => { const o = new THREE.Mesh(g, ink); o.frustumCulled = false; o.renderOrder = -58; o.name = 'Cabin'; to.add(o); }; sg(d.marks, this.g); sg(d.wmarks, this.parts.wheel); this.glass(d); this.arms ||= new Arms(this.u); this.arms.dress(K.sleeve, K.stripe); this.arms.root.name = 'Cabin'; this.g.add(this.arms.root);
    const put = (S, x, y, z, w, h, t) => { const m = S.mesh; m.position.set(x, y, z); m.scale.set(w, h, 1); m.rotation.set(t, Math.PI, 0); this.g.add(m); };
    put(this.dash, EYE, -0.2615, 0.7035, 0.252, 0.0945, 0.12); this.nav.mesh.visible = d.screen; if (d.screen) put(this.nav, 0, -0.2905, 0.6783, 0.247, 0.143, 0.3);
  }
  // how the mirrors are set: the direction each one shows in its middle when seen from the driver's eyes, and where the middle one hangs
  set(d) {
    const at = d.mats.indexOf('mirror'), v = new V3(), n = new V3(), look = (g, side) => { const P = g.attributes.position, N = g.attributes.normal, M = g.attributes.mid, b = [9, -9, 9, -9], lo = [9, 9], S = [0, 0, 0, 0, 0]; for (let i = 0; i < P.count; i++) { if (M.getX(i) !== at || side * P.getX(i) < 0) continue; v.fromBufferAttribute(P, i); lo[0] = Math.min(lo[0], v.y); lo[1] = Math.min(lo[1], v.z); v.x -= EYE; v.reflect(n.fromBufferAttribute(N, i).normalize()); const x = v.x / -v.z, y = v.y / -v.z; [1, x, y, x * x, x * y].forEach((q, j) => { S[j] += q; }); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); } return [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, lo[0] - 0.012, lo[1] - 0.004, (S[0] * S[4] - S[1] * S[2]) / (S[0] * S[3] - S[1] * S[1])]; };
    const m = look(d.nodes.cabin, 0), l = look(d.nodes.out, 1), r = look(d.nodes.out, -1), u = this.u; u.uGlassA.value.set(m[0], m[1], m[4], 0); /* z: how much the horizon would lean in it, taken out again */ u.uGlassB.value.set(l[0], l[1], r[0], r[1]); u.uHang.value.set(0, m[2], m[3]); this.hang = 0.105 + EYE; this.deep = m[3] + 0.03;
  }
  // the windscreen: a shaded strip along the top, and dust that lights up against the sun
  glass(d) {
    const H = d.h || 0.165, hd = d.head || 0.44, p = [], v = [], ix = [], N = 10; for (let j = 0; j < 2; j++) for (let i = 0; i <= N; i++) { const x = (i / N * 2 - 1), w = j ? 0.63 : 0.80; p.push(x * w, j ? H - 0.012 + 0.028 * (1 - x * x) : -0.262, j ? hd + 0.03 + 0.045 * (1 - x * x) : 1.12 + 0.18 * (1 - x * x)); v.push(x, j); } for (let i = 0; i < N; i++) ix.push(i, i + 1, i + N + 1, i + 1, i + N + 2, i + N + 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v, 2)); g.setIndex(ix); const u = this.u, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uDir: u.uDir, uSunC: u.uSunC, uSky: u.uSky, uGrain: u.uGrain, uEye: u.uEye, uSun: u.uSun }, vertexShader: `uniform vec3 uEye; varying vec3 vV; varying vec2 vUv; void main() { vUv = uv; vV = position - uEye; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; ${NEAR}; }`,
      fragmentShader: 'uniform vec3 uDir, uSunC, uSky; uniform vec4 uSun; uniform sampler2D uGrain; varying vec3 vV; varying vec2 vUv; void main() { float s = max(dot(normalize(vV), uDir), 0.0), up = min(1.0, uSun.x + uSun.y), g = texture2D(uGrain, vUv * vec2(3.1, 1.3)).b * texture2D(uGrain, vUv.yx * vec2(1.7, 0.9)).b; float band = smoothstep(0.90, 1.0, vUv.y) * 0.5, dust = (pow(s, 6.0) * 0.10 + pow(s, 60.0) * 0.25) * (0.35 + 1.6 * g) * up + 0.006, low = smoothstep(0.30, 0.0, vUv.y) * 0.035; vec3 c = uSunC * dust * 0.35 + uSky * (low * 0.22 + 0.002); float a = clamp(band + low, 0.0, 1.0); gl_FragColor = vec4(c + vec3(0.004, 0.010, 0.014) * band, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -57; o.name = 'Cabin'; this.g.add(o);
  }
  screen(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { map: { value: t }, k: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; float d = -m.z; gl_Position.z = -d + 0.02 * (d - 0.035); }', fragmentShader: 'uniform sampler2D map; uniform float k; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * k, c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = -59; m.name = 'Cabin'; return { c, g: c.getContext('2d'), t, mesh: m }; }
  hide() { this.g.visible = this.on = false; }
  // places the cabin on the car and the camera on the driver's eyes
  frame(dt, { car, mesh, camera, env, id, high, info, boost, rush }) {
    this.on = this.g.visible = true; const q = mesh.quaternion, K = this.K, S = this.look, c = Math.cos, tall = camera.aspect < 0.8, k = (r) => 1 - Math.exp(-dt * r);
    this.g.position.copy(mesh.position).addScaledVector(_a.set(0, 1, 0).applyQuaternion(q), high + K.y).addScaledVector(_a.set(0, 0, 1).applyQuaternion(q), -0.15); this.g.quaternion.copy(q);
    // the head: pushed about by the car, looking into the bend and along the way of a slide
    const vf = car.vf || 0, az = clamp((vf - S.v) / Math.max(dt, 0.004), -22, 16), ax = clamp((car.pathR || 0) * vf, -16, 16); S.v = vf; S.az += (az - S.az) * k(7); S.ax += (ax - S.ax) * k(6);
    const slide = car.dd ? car.driftA : 0; S.yaw += (clamp(car.steer * 0.13 + slide * 0.62, -0.75, 0.75) - S.yaw) * k(5.5); S.roll += (S.ax * 0.0022 - S.roll) * k(6); this.t += dt * (4 + car.speed * 0.5); const sh = Math.min(1, car.speed / 70) * (car.contacts > 0 ? 1 : 0.2), hx = -S.ax * 0.0022, hy = Math.sin(this.t * 3.1) * 0.0011 * sh + Math.sin(this.t * 1.7) * 0.0009 * sh, hz = -S.az * 0.0026;
    _e.set(EYE + hx, hy, hz + (tall ? -0.04 : 0)); this.u.uEye.value.copy(_e); camera.position.copy(_e).applyQuaternion(q).add(this.g.position); camera.up.set(Math.sin(S.roll), Math.cos(S.roll), 0).applyQuaternion(q);
    const pitch = (tall ? -0.25 : -0.125) - S.az * 0.0012, y = S.yaw * (tall ? 0.8 : 1) - (tall ? 0 : 0.03); camera.lookAt(_a.set(_e.x + Math.sin(y) * c(pitch) * 9, _e.y + Math.sin(pitch) * 9, _e.z + c(y) * c(pitch) * 9).applyQuaternion(q).add(this.g.position));
    camera.near = 0.3; const fov = (tall ? 84 : 66) + Math.min(7, car.speed * 0.08) + (rush || 0) * 6 + (boost ? 3 : 0); camera.fov += (fov - camera.fov) * k(4); if (Math.abs(camera.fov - fov) > 25) camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    this.u.uHang.value.x = clamp(this.hang - this.deep * clamp(0.6 + (camera.aspect - 1.5) * 0.5, 0.6, 0.84) * Math.tan((tall ? 42 : 33) * Math.PI / 180) * camera.aspect, 0, 0.31);
    // the wheel follows the front wheels, and turns against the slide as a driver would
    const want = -clamp(car.steer * 1.55 + slide * 2.1, -2.6, 2.6); this.turn += (want - this.turn) * k(14); this.parts.wheel.rotation.z = this.turn; this.arms.pose(this.turn, S, this.K, dt); this.g.updateMatrixWorld(true);
    this.parts.wheel.material.uniforms.uCar.value.multiplyMatrices(this.col.matrix, this.parts.wheel.matrix);
    this.light(env, car, dt); if ((this.tick = ((this.tick | 0) + 1) % 2) === 0) this.gauges(info); else if (this.d.screen && (this.n2 = ((this.n2 | 0) + 1) % 2) === 0) this.map(info);
  }
  light(env, car, dt) {
    const p = env.p, u = this.u, n = p.night, q = _q.copy(this.g.quaternion).invert(), s = _s.copy(env.sun).applyQuaternion(q), az = Math.atan2(s.x, s.z), el = Math.max(0, s.y), D = Math.PI / 180, w = [48, -48, 118, -118].map((a) => { let d = az - a * D; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return Math.exp(-d * d / 0.55); }), low = Math.min(1, Math.max(0, s.y + 0.1) * 6) * (this.open ? 1 : 1 - 0.75 * Math.max(0, el - 0.55) / 0.45);
    u.uSun.value.set(...w.map((v) => v * low)); const c = lin(p.sun), f = p.sunI * 0.95; u.uSunC.value.set(c.r, c.g, c.b).multiplyScalar(f);
    const h = p.haze, e = 3.0; u.uHaze.value.set(h[0], h[1], h[2]).multiplyScalar(1.0); u.uDir.value.copy(s); { const m = (h[0] + h[1] + h[2]) / 3, f = 0.62; u.uSky.value.set(h[0] + (m - h[0]) * f, h[1] + (m - h[1]) * f, h[2] + (m - h[2]) * f).multiplyScalar(e * 2.8).addScalar(0.014 + 0.17 * n); } if (u.uGlow) u.uGlow.value = 0.10 + 0.55 * n;
    const T = (car.pos.x * 0.7 + car.pos.z * 0.72) / 26, city = n * (car.pos.y < 16 ? 1 : 0.35), ph = (T - Math.floor(T)) * 2 - 1, g = (a) => Math.exp(-((ph - a) ** 2) / 0.07); const run = clamp(car.speed / 12, 0.35, 1); u.uLamp.value.set(g(-0.45), g(-0.25), g(0.25), g(0.45)); u.uLampC.value.set(1.0, 0.7, 0.42).multiplyScalar(1.5 * city * run); // the street lamps go by overhead
    u.uLed.value.copy(this.led); const G = 0.15 + 2.1 * n; u.uLedC.value.set(this.led.r * 0.6 + 0.35, this.led.g * 0.6 + 0.4, this.led.b * 0.6 + 0.5).multiplyScalar(G); u.uFlash.value = (env.flash || 0) * 5; const k = 0.62 + 0.75 * (1 - n); this.dash.mesh.material.uniforms.k.value = k * 1.1; this.nav.mesh.material.uniforms.k.value = k;
  }
  gauges(I) {
    const { g, t, c } = this.dash, W = c.width, H = c.height, clocks = this.d.dials === 'clocks', A = '#' + this.led.getHexString(), F = '"Chakra Petch",sans-serif', red = I.rpm > 0.92; g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (clocks) { // two round clocks: revs and speed
      const face = (x, v, max, step, big, unit, from) => { const R = 87, a0 = Math.PI * 0.78, a1 = Math.PI * 2.22, at = (q) => a0 + (a1 - a0) * q; g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(x, 96, 93, 0, 7); g.fill(); g.strokeStyle = '#f2ead8'; g.fillStyle = '#f2ead8'; g.lineCap = 'butt'; if (from) { g.strokeStyle = '#e02a1c'; g.lineWidth = 7; g.beginPath(); g.arc(x, 96, R - 5, at(from), a1); g.stroke(); g.strokeStyle = '#f2ead8'; }
        for (let i = 0; i <= max; i += step / 2) { const q = at(i / max), M = i % step === 0; g.lineWidth = M ? 4 : 2; g.beginPath(); g.moveTo(x + Math.cos(q) * (R - 2), 96 + Math.sin(q) * (R - 2)); g.lineTo(x + Math.cos(q) * (R - (M ? 15 : 9)), 96 + Math.sin(q) * (R - (M ? 15 : 9))); g.stroke(); if (M) { g.font = `600 17px ${F}`; g.fillText(i, x + Math.cos(q) * (R - 28), 96 + Math.sin(q) * (R - 28)); } }
        g.font = `600 ${big.length > 1 ? 30 : 36}px ${F}`; g.fillText(big, x, 140); g.font = `500 13px ${F}`; g.fillStyle = '#b8ae98'; g.fillText(unit, x, 164); const q = at(clamp(v / max, 0, 1.03)); g.strokeStyle = '#ff4a26'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.cos(q) * 14, 96 - Math.sin(q) * 14); g.lineTo(x + Math.cos(q) * (R - 10), 96 + Math.sin(q) * (R - 10)); g.stroke(); g.fillStyle = '#1c1c20'; g.beginPath(); g.arc(x, 96, 11, 0, 7); g.fill(); };
      face(123, I.rpm * 8, 8, 1, String(I.gear), 'x1000', 0.86); face(389, I.v, I.mph ? 240 : 400, I.mph ? 40 : 50, String(I.v), I.mph ? 'mph' : 'km/h'); I.boost.forEach((b, i) => { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(248, 128 - i * 34, 16, 28); g.fillStyle = ['#36e2ff', '#ff9a2e', '#ff4fc0'][i]; g.fillRect(248, 156 - i * 34 - 28 * b, 16, 28 * b); });
    } else {
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c0f16'); bg.addColorStop(1, '#05060a'); g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(0, 0, W, H, 16) : g.rect(0, 0, W, H); g.fill(); const n = 40, lit = Math.round(I.rpm * n); // revs across the top
      for (let i = 0; i < n; i++) { const x = 16 + i * 12.1, k = i / n, h = 18 + 14 * Math.pow(k, 2); g.fillStyle = i < lit ? (red ? '#ff2a2a' : k > 0.86 ? '#ff3a2a' : k > 0.7 ? '#ffb020' : '#e8f4ff') : 'rgba(255,255,255,.09)'; g.fillRect(x, 44 - h, 9, h); }
      g.fillStyle = red ? '#ff3a2a' : '#fff'; g.font = `700 92px ${F}`; g.fillText(I.gear, W / 2, 112); g.strokeStyle = A; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 58, 62); g.lineTo(W / 2 - 70, 164); g.moveTo(W / 2 + 58, 62); g.lineTo(W / 2 + 70, 164); g.stroke();
      g.fillStyle = '#fff'; g.font = `700 70px ${F}`; g.fillText(I.v, 98, 104); g.fillStyle = '#8fa0b8'; g.font = `500 20px ${F}`; g.fillText(I.mph ? 'mph' : 'km/h', 98, 152);
      g.textAlign = 'left'; g.fillText('BOOST', 346, 70); I.boost.forEach((b, i) => { const y = 86 + i * 25; g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(346, y, 144, 17); g.fillStyle = ['#36e2ff', '#ff9a2e', '#ff4fc0'][i]; g.fillRect(346, y, 144 * b, 17); }); }
    t.needsUpdate = true;
  }
  map(I) {
    const { g, t, c } = this.nav, W = c.width, H = c.height, F = '"Chakra Petch",sans-serif', A = '#' + this.led.getHexString(); g.fillStyle = '#0a0d15'; g.fillRect(0, 0, W, H); if (I.map) { const s = I.round ? 640 : 250; g.drawImage(I.map, 330 - s / 2, H / 2 - s / 2 + (I.round ? -40 : 0), s, s); }
    const b = g.createLinearGradient(0, 0, 250, 0); b.addColorStop(0, 'rgba(8,11,18,.96)'); b.addColorStop(0.7, 'rgba(8,11,18,.86)'); b.addColorStop(1, 'rgba(8,11,18,0)'); g.fillStyle = b; g.fillRect(0, 0, 250, H); g.fillStyle = A; g.fillRect(0, 0, 7, H); g.textAlign = 'left'; g.textBaseline = 'middle';
    const line = (a, v, y) => { g.fillStyle = '#9fb0c8'; g.font = `500 22px ${F}`; g.fillText(a.length > 17 ? a.slice(0, 16) + '…' : a, 24, y); g.fillStyle = '#fff'; g.font = `700 42px ${F}`; g.fillText(v, 24, y + 37); }; line(I.head, I.time, 42); if (I.a) line(I.a[0], I.a[1], 134); if (I.b) line(I.b[0], I.b[1], 226); t.needsUpdate = true;
  }
}

// the driver's own arms: the sleeves and gloves of the rider's suit, led to the rim. They turn with the wheel as far as arms do; beyond that the rim runs through the hands
const _g = new V3(), _w = new V3(), _u = new V3(), _k = new V3(), _r = new THREE.Quaternion(), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _x = new V3(), _y = new V3();
const basis = (m, d, f) => { _x.copy(f).addScaledVector(d, -f.dot(d)).normalize(); _y.crossVectors(d, _x); return m.makeBasis(d, _x, _y); }, bring = (out, d0, f0, d1, f1) => out.setFromRotationMatrix(basis(_m1, d1, f1).multiply(basis(_m2, d0, f0).transpose()));
class Arms {
  constructor(u) { this.u = u; this.root = new THREE.Group(); this.root.visible = false; this.hold = 0; loadRider().then(() => this.make(riderParts())).catch(() => {}); }
  dress(c, s) { this.c = c; this.s = s; if (this.mat) { this.mat.uniforms.uCol.value.set(c); this.mat.uniforms.uAcc.value.set(s); } }
  make(D) {
    this.D = D; const u = this.u; this.bones = D.at.map(() => { const b = new THREE.Bone(); this.root.add(b); return b; });
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: D.pics.suit }, nmap: { value: D.pics.suit_n }, uCol: { value: new THREE.Color(this.c) }, uAcc: { value: new THREE.Color(this.s) }, uSky: u.uSky, uSunC: u.uSunC, uSun: u.uSun, uDir: u.uDir, uLampC: u.uLampC, uLamp: u.uLamp, uLedC: u.uLedC, uHaze: u.uHaze, uInv: { value: new THREE.Matrix4() } },
      vertexShader: `#include <skinning_pars_vertex>
uniform mat4 uInv; varying vec2 vUv; varying vec3 vN, vP; void main() { vUv = uv; vec3 objectNormal = normal, objectTangent = vec3(1.0, 0.0, 0.0);
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vN = objectNormal; vP = transformed; vec4 m = modelViewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * m; ${NEAR}; }`,
      fragmentShader: `uniform sampler2D map, nmap; uniform vec3 uCol, uAcc, uSky, uSunC, uDir, uLampC, uLedC, uHaze; uniform vec4 uSun, uLamp; varying vec2 vUv; varying vec3 vN, vP;
void main() { vec4 t = texture2D(map, vUv); vec3 n = normalize(vN), v = normalize(vP - vec3(${EYE}, 0.0, 0.0)), b = texture2D(nmap, vUv).xyz * 2.0 - 1.0, p1 = dFdx(vP), p2 = dFdy(vP); vec2 a1 = dFdx(vUv), a2 = dFdy(vUv); float D = a1.x * a2.y - a1.y * a2.x; if (abs(D) > 1e-12) { vec3 T = normalize((p1 * a2.y - p2 * a1.y) * sign(D)), U = normalize((p2 * a1.x - p1 * a2.x) * sign(D)); n = normalize(T * b.x + U * b.y + n * max(b.z, 0.3)); } if (dot(n, v) > 0.0) n = normalize(n - v * dot(n, v) * 1.02);
  float l = pow(t.r, 2.2), up = 0.30 + 0.45 * smoothstep(-0.8, 1.0, n.y) + 0.35 * max(n.z, 0.0), deep = smoothstep(-0.62, -0.18, vP.y); vec3 c = mix(uCol * (0.35 + 1.5 * l), uAcc * (0.10 + 0.35 * l), t.g); float sv = min(1.0, uSun.x + uSun.y + 0.5 * (uSun.z + uSun.w)) * smoothstep(-0.50, -0.22, vP.y);
  vec3 lit = uSky * up * (0.16 + 0.40 * deep) + uSunC * max(dot(n, uDir), 0.0) * sv * 0.5 + uLampC * (0.25 + 0.3 * n.y) * max(uLamp.x, uLamp.z) + uLedC * 0.10 * max(n.z, 0.0); float ro = clamp(t.b, 0.3, 1.0), al = ro * ro, nh = max(dot(n, normalize(uDir - v)), 0.0), dd = nh * nh * (al * al - 1.0) + 1.0, fr = pow(1.0 - abs(dot(n, v)), 5.0); vec3 r = reflect(v, n);
  vec3 o = c * lit + uSunC * min(al * al / (dd * dd) * 0.25, 3.0) * 0.05 * sv * step(0.0, dot(n, uDir)) + mix(uSky * 0.03, uHaze, smoothstep(-0.1, 0.4, r.y) * smoothstep(0.0, 0.5, r.z)) * (0.03 + 0.35 * fr * (1.0 - ro)); gl_FragColor = vec4(o, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
    this.mesh = new THREE.SkinnedMesh(D.arms, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -60; this.mesh.name = 'Cabin'; this.root.add(this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones, D.inv), new THREE.Matrix4()); this.root.visible = true;
  }
  pose(turn, S, K, dt) {
    const D = this.D; if (!D) return; const I = D.ix, far = Math.max(-1.45, Math.min(1.45, turn)); this.hold += (far - this.hold) * Math.min(1, dt * 16); const tl = _r.setFromAxisAngle(X, TILT).clone(), R = K.style === 'classic' || K.style === 'cruiser' ? 0.176 : 0.174;
    for (const s of ['L_', 'R_']) {
      const g = s === 'L_' ? 1 : -1, A = I[s + 'UpperArm'], F = I[s + 'Forearm'], H = I[s + 'Hand'], base = g > 0 ? -0.02 : Math.PI + 0.02, a = base + this.hold, c = Math.cos(a), n = Math.sin(a); // a little above the middle, like a racing driver
      const grip = _g.set(c * R, n * R, 0).applyQuaternion(tl); grip.x += W0[0]; grip.y += W0[1]; grip.z += W0[2]; const tan = _k.set(-n * g, c * g, 0).applyQuaternion(tl), out = _w.set(c, n, 0).applyQuaternion(tl), sh = this.sh ||= [new V3(), new V3()], S0 = sh[g > 0 ? 0 : 1].set(EYE + g * 0.19, -0.31, -0.10 + 0.02 * g * this.hold);
      const reach = _u.set(0, -0.10, 1).applyQuaternion(tl).addScaledVector(out, -0.34).normalize(); // from the wrist to the fist: forwards, and in over the rim
      const f0 = D.fist.clone().sub(D.at[I.L_Hand]); f0.x *= g; const k0 = D.knuck.clone(); k0.x *= g; const q = new THREE.Quaternion(); bring(q, f0.clone().normalize(), k0, reach.clone(), tan.clone()); const wrist = grip.clone().sub(f0.clone().applyQuaternion(q));
      const la = D.at[A].distanceTo(D.at[F]), lb = D.at[F].distanceTo(D.at[H]), dir = wrist.clone().sub(S0), L = dir.length(); dir.divideScalar(L); const e = Math.min(L, (la + lb) * 0.998), x = (la * la - lb * lb + e * e) / (2 * e), h = Math.sqrt(Math.max(0, la * la - x * x)), pole = new V3(g * 0.75, -1, -0.1); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); if (e < L) S0.addScaledVector(dir, L - e);
      const el = S0.clone().addScaledVector(dir, x).addScaledVector(pole, h), u0 = D.at[F].clone().sub(D.at[A]).normalize(), v0 = D.at[H].clone().sub(D.at[F]).normalize(), rest = new V3(0, 0, -1), qa = new THREE.Quaternion(), qf = new THREE.Quaternion(), va = el.clone().sub(S0).normalize(), vf = wrist.clone().sub(el).normalize(); bring(qa, u0, rest, va, pole);
      const back = tan.clone().addScaledVector(vf, -tan.dot(vf)).normalize(), side = pole.clone().addScaledVector(vf, -pole.dot(vf)).normalize().negate(); bring(qf, v0, new V3(0, 0, 1), vf, side.multiplyScalar(0.5).add(back.multiplyScalar(0.5)).normalize());
      for (const [i, p, o] of [[A, S0, qa], [F, el, qf], [H, wrist, q]]) { this.bones[i].position.copy(p); this.bones[i].quaternion.copy(o).multiply(D.rq[i]); }
      const cl = I[s + 'Clavicle']; this.bones[cl].position.copy(S0).x -= g * 0.14; this.bones[cl].quaternion.copy(qa).multiply(D.rq[cl]);
    }
  }
}
