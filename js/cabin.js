// The view from the driver's seat: a full interior round the player, with a steering wheel that turns, live gauges and a map.
// The models (models/cabin/*.json) come from tools/cabin: points, what kind of surface each one is, and how much light reaches it
// from six sides (sun ahead left, ahead right, sky, sun behind left, behind right, the lamps inside), worked out beforehand. So the
// light in the cabin follows the sun, the street lamps and the time of day without a single real light.
import * as THREE from 'three';

const EYE = 0.36, W0 = [EYE, -0.305, 0.5], TILT = 0.42, COLS = 20, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V3 = THREE.Vector3;
// which interior a car has, and its colours. trim 'car' = the paint of the car. kind: 0 lacquer, 1 wood, 2 carbon
const L = (style, o) => ({ style, y: 0, pad: '#3a3a40', hide: '#4c4c54', seam: '#c02018', trim: 'car', kind: 0, suede: '#45454d', led: null, ...o });
const LOOKS = {
  aurora: L('sport', { hide: '#d9d6cf', seam: '#7f8a94', kind: 0 }), vortex: L('sport', { hide: '#7d848b', seam: '#00c9b4', led: '#00e0c8' }), comet: L('sport', { seam: '#ffc400' }), brute: L('sport', { kind: 2, trim: '#101012', seam: '#e8c21a' }),
  ridge: L('sport', { seam: '#2ad4ff', led: '#2ad4ff' }), tormenta: L('sport', { hide: '#55504c', seam: '#ff7a1a', led: '#ff8a2a' }), monarch: L('sport', { hide: '#8a4a22', pad: '#3e2a1e', seam: '#e8d2b4', trim: '#c9ccd2' }), toro: L('sport', { hide: '#8c1712', seam: '#f0e0d0', led: '#ff4a2a' }),
  notte: L('sport', { hide: '#6b4a34', seam: '#e8d0a0' }), brio: L('sport', { hide: '#5a5a62', seam: '#f0f0f0' }), outlaw: L('sport', { hide: '#6a2a20', kind: 2, trim: '#101012', seam: '#f0f0f0' }), lynx: L('sport', { hide: '#b9a98c', pad: '#3a3029', seam: '#5a3a22', trim: '#1a1310', kind: 1 }),
  fiamma: L('gt', { hide: '#c89a62', pad: '#3a302a', seam: '#f0e2c8' }), regent: L('gt', { hide: '#a4531f', pad: '#3e2417', seam: '#f2dfc0', trim: '#4a200d', kind: 1 }),
  summit: L('suv', { y: 0.02, hide: '#c8bda6', pad: '#38302c', seam: '#6e5a40', trim: '#3a1d10', kind: 1, suede: '#b8b0a0' }), bastion: L('suv', { y: 0.05, hide: '#7a1f1a', seam: '#e8d8c8', kind: 2, trim: '#101012' }),
  wasp: L('classic', { hide: '#d8952a', seam: '#6a430e', trim: '#8a4a1c', kind: 1, suede: '#3a3a3c', led: '#777777' }), hammer: L('classic', { hide: '#3c3c40', seam: '#8a8a8a', trim: '#5a2c12', kind: 1, suede: '#26241f', led: '#777777' }), coaster: L('cruiser', { hide: '#dcc08a', seam: '#a88a50', trim: 'car', kind: 0, suede: '#d8c496', led: '#777777' }),
};
const FIX = { metal: ['#b4b7bd', 0.3, 1], gloss: ['#08080a', 0.06, 0], plastic: ['#303036', 0.6, 0], carpet: ['#26262a', 1, 0], mark: ['#ff2a1c', 0.5, 0], chrome: ['#e4e6ea', 0.08, 1], red: ['#c80c10', 0.25, 0], button: ['#34343b', 0.35, 0], carbon: ['#2a2a2e', 0.18, 0], mirror: ['#dfe4ea', 0.02, 1] };
const KIND = { pad: 1, hide: 1, suede: 2, carpet: 2, carbon: 3, mirror: 5, led: 6, mark: 7, paint: 8 }; // 1 grain, 2 cloth, 3 carbon, 4 wood

const VERT = `
attribute vec3 la, lb; attribute float mid; uniform vec4 uM[${COLS}]; uniform vec4 uK[${COLS}]; uniform vec3 uEye; uniform mat4 uCar;
varying vec3 vP, vN, vV, vA, vB; flat varying vec4 fC; flat varying vec4 fK;
void main() {
  vP = position; int i = int(mid + 0.5); fC = uM[i]; fK = uK[i]; vec4 c = uCar * vec4(position, 1.0); vV = c.xyz - uEye; vN = mat3(uCar) * normal; vA = la * la; vB = lb * lb * vec3(1.0, 1.0, 4.0);
  vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; float d = -m.z; gl_Position.z = -d + 0.02 * (d - 0.035); // the cabin has the nearest slice of the depth to itself: no wall or rail outside ever reaches in
}`;
const FRAG = `
uniform vec3 uSky, uHaze, uSunC, uLed, uLedC, uLampC; uniform vec4 uSun, uLamp; uniform float uFlash, uOut; uniform sampler2D uGrain;
varying vec3 vP, vN, vV, vA, vB; flat varying vec4 fC; flat varying vec4 fK;
vec3 around(vec3 r, float ro) { // what a surface in the cabin mirrors: the sky through the glass, the dark inside, the road
  float s = 0.05 + ro * 0.5, front = smoothstep(0.05 - s, 0.3 + s, r.z) * smoothstep(-0.02 - s, 0.12 + s, r.y) * smoothstep(0.62 + s, 0.42 - s, r.y), side = smoothstep(0.62 - s, 0.8 + s, abs(r.x)) * smoothstep(-0.1 - s, 0.08 + s, r.y) * smoothstep(0.5 + s, 0.3 - s, r.y);
  float w = max(max(front, side * 0.7), uOut); vec3 sky = mix(uHaze * 0.35, mix(uHaze, uHaze * 1.3, smoothstep(0.0, 0.6, r.y)), smoothstep(-0.06 - ro * 0.4, 0.05 + ro * 0.4, r.y)); return mix(uSky * 0.05 + uLedC * 0.03, sky, w); }
void main() {
  vec3 n = normalize(vN), v = normalize(vV); float kind = fK.z, ro = fK.x, me = fK.y; { float f = dot(n, v); if (f > -0.02) n = normalize(n - v * (f + 0.02)); } vec3 col = fC.rgb; float det = 1.0;
  vec3 a = abs(n); vec2 q = a.y > a.x && a.y > a.z ? vP.xz : a.x > a.z ? vP.zy : vP.xy; float px = length(fwidth(q));
  if (kind < 2.5 && kind > 0.5) { // leather or suede: grain that bends the light a little
    float f = kind < 1.5 ? 15.0 : 26.0, k = smoothstep(0.0028, 0.0006, px); vec3 g = texture2D(uGrain, q * f).rgb; vec2 b = (kind < 1.5 ? g.rg : g.bb) - 0.5; n = normalize(n + (a.y > a.x && a.y > a.z ? vec3(b.x, 0.0, b.y) : a.x > a.z ? vec3(0.0, b.y, b.x) : vec3(b.x, b.y, 0.0)) * (kind < 1.5 ? 0.55 : 0.3) * k); if (kind > 1.5) det = 1.0 + (g.b - 0.5) * 0.7 * k + pow(1.0 - abs(dot(n, v)), 3.0) * 0.8; else det = 1.0 + (g.r + g.g - 1.0) * 0.25 * k; }
  else if (kind > 2.5 && kind < 3.5) { vec2 c = q * 210.0, i = floor(c), f = fract(c); float t = step(0.5, fract((i.x + i.y) * 0.25)), k = smoothstep(0.0035, 0.0008, px); float h = t > 0.5 ? f.x : f.y; det = mix(1.6, 0.6 + 2.6 * h * (1.0 - h) * 4.0 * (t > 0.5 ? 0.55 : 1.0), k); }
  else if (kind > 3.5 && kind < 4.5) { float s = q.y * 95.0 + 1.6 * sin(q.x * 9.0 + q.y * 31.0) + 0.7 * sin(q.x * 23.0); float g = texture2D(uGrain, vec2(q.x * 1.2, q.y * 14.0)).b; det = 0.72 + 0.42 * smoothstep(-0.9, 0.9, sin(s)) + (g - 0.5) * 0.7; }
  vec3 sun = uSunC * (vA.r * uSun.x + vA.g * uSun.y + vB.r * uSun.z + vB.g * uSun.w), lamp = uLampC * (vA.r * uLamp.x + vA.g * uLamp.y + vB.r * uLamp.z + vB.g * uLamp.w);
  vec3 lit = sun + lamp + uSky * vA.b * (1.0 + uFlash) + uLedC * vB.b * 0.5;
  vec3 r = reflect(v, n); float fr = pow(1.0 - abs(dot(n, v)), 5.0), f0 = me > 0.5 ? 1.0 : 0.04; vec3 spec = around(r, ro) * smoothstep(0.0, 0.5, vA.b + 0.25 + uOut) * (f0 + (1.0 - f0) * fr * (1.0 - ro * 0.9)) * (1.0 - ro * 0.45);
  vec3 o = me > 0.5 ? col * (spec + lit * ro * 0.35) : col * det * lit + spec;
  if (kind > 4.5 && kind < 5.5) { float z = max(-r.z, 0.02), ax = r.x / z, ay = r.y / z + (uOut < 0.9 ? -0.13 : 0.12), c = ax * 9.0, i = floor(c), h = 0.03 + 0.15 * fract(sin(i * 91.7) * 437.5) * fract(sin(i * 17.3) * 91.3), sk = smoothstep(h - 0.006, h + 0.006, ay), win = fract(sin(dot(floor(vec2(ax * 90.0, ay * 110.0)), vec2(12.9, 78.2))) * 4375.5); // the road and the town behind, in rough strokes
    vec3 town = uHaze * (0.30 + 0.25 * fract(i * 0.37)) + uLampC * 0.10 * step(0.82, win), road = uHaze * 0.26 + uLampC * 0.02 + uHaze * 0.5 * smoothstep(0.012, 0.004, abs(abs(ax) - 0.55 * -ay)) * smoothstep(-0.02, -0.05, ay); o = ay > 0.0 ? mix(town, uHaze * (1.0 + 0.4 * ay), sk) : road;
    if (uOut < 0.3) o *= mix(0.10, 1.0, smoothstep(0.62, 0.56, abs(ax)) * smoothstep(-0.17, -0.14, ay) * smoothstep(0.17, 0.14, ay)); o *= 0.9; }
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
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(bytes(o.nr, Int8Array), 3, true)); g.setAttribute('mid', new THREE.BufferAttribute(bytes(o.m, Uint8Array), 1)); g.setAttribute('la', new THREE.BufferAttribute(bytes(o.a, Uint8Array), 3, true)); g.setAttribute('lb', new THREE.BufferAttribute(bytes(o.b, Uint8Array), 3, true));
  g.setIndex(new THREE.BufferAttribute(bytes(o.i, o.w === 2 ? Uint16Array : Uint32Array), 1)); return g;
}
const lin = (c) => new THREE.Color(c), _q = new THREE.Quaternion(), _s = new V3(), _a = new V3(), _e = new V3(), X = new V3(1, 0, 0);

export class Cabin {
  constructor({ scene, redraw }) {
    this.scene = scene; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.data = {}; this.style = ''; this.on = false; this.redraw = redraw; this.look = { yaw: 0, pitch: 0, x: 0, y: 0, z: 0, roll: 0, v: 0, ax: 0, az: 0 }; this.turn = 0; this.t = 0;
  }
  static fits(id) { return LOOKS[id] || LOOKS.toro; }
  load(id) { const s = Cabin.fits(id).style; return (this.data[s] ||= fetch(`./models/cabin/${s}.json`).then((r) => { if (!r.ok) throw new Error('cabin ' + r.status); return r.json(); }).then((d) => { for (const k in d.nodes) d.nodes[k] = geo(d.nodes[k]); return d; }).catch((e) => { delete this.data[s]; throw e; })); }
  // puts the right interior together; until it has arrived the view stays outside
  prepare(id, paint) {
    const key = id + paint; if (this.key === key) return !!this.ready; this.key = key; this.ready = false; const LK = Cabin.fits(id);
    this.load(id).then((d) => { if (this.key !== key) return; this.build(d, LK, paint); this.ready = true; this.redraw?.(); }).catch(() => { if (this.key === key) this.key = ''; }); return false;
  }
  build(d, K, paint) {
    if (!this.u) { this.u = { uGrain: { value: grain() }, uSky: { value: new V3() }, uHaze: { value: new V3() }, uSunC: { value: new V3() }, uSun: { value: new THREE.Vector4() }, uLamp: { value: new THREE.Vector4() }, uLampC: { value: new V3() }, uLed: { value: lin('#fff') }, uLedC: { value: new V3() }, uFlash: { value: 0 }, uOut: { value: 0 }, uEye: { value: new V3() }, uM: { value: [] }, uK: { value: [] } };
      this.dash = this.screen(512, 192); this.nav = this.screen(512, 296); }
    this.K = K; this.d = d; const u = this.u, own = K.trim === 'car' ? paint : K.trim, spec = { ...FIX, pad: [K.pad, 0.68, 0], hide: [K.hide, 0.5, 0], suede: [K.suede, 0.98, 0], seam: [K.seam, 0.8, 0], trim: [own, 0.16, 0], paint: [paint, 0.1, 0], led: [K.led || '#ff5a3a', 0.4, 0] }; this.led = lin(K.led || (K.seam === '#c02018' ? '#ff3a24' : K.seam));
    u.uM.value = Array.from({ length: COLS }, (_, i) => { const s = spec[d.mats[i]] || FIX.plastic, c = lin(s[0]); return new THREE.Vector4(c.r, c.g, c.b, 1); }); u.uK.value = Array.from({ length: COLS }, (_, i) => { const n = d.mats[i], s = spec[n] || FIX.plastic; return new THREE.Vector4(s[1], s[2], n === 'trim' ? [0, 4, 3][K.kind] : KIND[n] || 0, 0); });
    this.open = !d.roof; this.g.clear(); this.parts = {};
    for (const n of ['cabin', 'wheel', 'out']) { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...u, uCar: { value: new THREE.Matrix4() }, uOut: { value: n === 'out' ? 1 : this.open ? 0.35 : 0 } } }), o = new THREE.Mesh(d.nodes[n], m); o.frustumCulled = false; o.renderOrder = -60; o.name = 'Cabin'; this.parts[n] = o; if (n !== 'wheel') this.g.add(o); }
    this.col = new THREE.Group(); this.col.position.fromArray(W0); this.col.rotation.x = TILT; this.col.add(this.parts.wheel); this.g.add(this.col);
    const put = (S, x, y, z, w, h, t) => { const m = S.mesh; m.position.set(x, y, z); m.scale.set(w, h, 1); m.rotation.set(t, Math.PI, 0); this.g.add(m); };
    put(this.dash, EYE, -0.2615, 0.7035, 0.252, 0.0945, 0.12); this.nav.mesh.visible = d.screen; if (d.screen) put(this.nav, 0, -0.2905, 0.6783, 0.247, 0.143, 0.3);
  }
  screen(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { map: { value: t }, k: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; float d = -m.z; gl_Position.z = -d + 0.02 * (d - 0.035); }', fragmentShader: 'uniform sampler2D map; uniform float k; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * k, c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = -59; m.name = 'Cabin'; return { c, g: c.getContext('2d'), t, mesh: m }; }
  hide() { this.g.visible = this.on = false; }
  // places the cabin on the car and the camera on the driver's eyes
  frame(dt, { car, mesh, camera, env, id, high, info, boost }) {
    this.on = this.g.visible = true; const q = mesh.quaternion, K = this.K, S = this.look, c = Math.cos, tall = camera.aspect < 0.8, k = (r) => 1 - Math.exp(-dt * r);
    this.g.position.copy(mesh.position).addScaledVector(_a.set(0, 1, 0).applyQuaternion(q), high + K.y).addScaledVector(_a.set(0, 0, 1).applyQuaternion(q), -0.15); this.g.quaternion.copy(q);
    // the head: pushed about by the car, looking into the bend and along the way of a slide
    const vf = car.vf || 0, az = clamp((vf - S.v) / Math.max(dt, 0.004), -22, 16), ax = clamp((car.pathR || 0) * vf, -16, 16); S.v = vf; S.az += (az - S.az) * k(7); S.ax += (ax - S.ax) * k(6);
    const slide = car.dd ? car.driftA : 0; S.yaw += (clamp(car.steer * 0.13 + slide * 0.62, -0.75, 0.75) - S.yaw) * k(5.5); S.roll += (S.ax * 0.0022 - S.roll) * k(6); this.t += dt * (4 + car.speed * 0.5); const sh = Math.min(1, car.speed / 70) * (car.contacts > 0 ? 1 : 0.2), hx = -S.ax * 0.0022, hy = Math.sin(this.t * 3.1) * 0.0011 * sh + Math.sin(this.t * 1.7) * 0.0009 * sh, hz = -S.az * 0.0026;
    _e.set(EYE + hx, hy, hz + (tall ? -0.04 : 0)); this.u.uEye.value.copy(_e); camera.position.copy(_e).applyQuaternion(q).add(this.g.position); camera.up.set(Math.sin(S.roll), Math.cos(S.roll), 0).applyQuaternion(q);
    const pitch = (tall ? -0.25 : -0.125) - S.az * 0.0012, y = S.yaw * (tall ? 0.8 : 1) - (tall ? 0 : 0.03); camera.lookAt(_a.set(_e.x + Math.sin(y) * c(pitch) * 9, _e.y + Math.sin(pitch) * 9, _e.z + c(y) * c(pitch) * 9).applyQuaternion(q).add(this.g.position));
    camera.near = 0.3; const fov = (tall ? 84 : 66) + Math.min(7, car.speed * 0.08) + (boost ? 3 : 0); camera.fov += (fov - camera.fov) * k(4); if (Math.abs(camera.fov - fov) > 25) camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // the wheel follows the front wheels, and turns against the slide as a driver would
    const want = -clamp(car.steer * 1.55 + slide * 2.1, -2.6, 2.6); this.turn += (want - this.turn) * k(14); this.parts.wheel.rotation.z = this.turn; this.g.updateMatrixWorld(true);
    this.parts.wheel.material.uniforms.uCar.value.multiplyMatrices(this.col.matrix, this.parts.wheel.matrix);
    this.light(env, car, dt); if ((this.tick = ((this.tick | 0) + 1) % 2) === 0) this.gauges(info); else if (this.d.screen && (this.n2 = ((this.n2 | 0) + 1) % 2) === 0) this.map(info);
  }
  light(env, car, dt) {
    const p = env.p, u = this.u, n = p.night, q = _q.copy(this.g.quaternion).invert(), s = _s.copy(env.sun).applyQuaternion(q), az = Math.atan2(s.x, s.z), el = Math.max(0, s.y), D = Math.PI / 180, w = [48, -48, 118, -118].map((a) => { let d = az - a * D; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return Math.exp(-d * d / 0.55); }), low = Math.min(1, Math.max(0, s.y + 0.1) * 6) * (this.open ? 1 : 1 - 0.75 * Math.max(0, el - 0.55) / 0.45);
    u.uSun.value.set(...w.map((v) => v * low)); const c = lin(p.sun), f = p.sunI * 0.75; u.uSunC.value.set(c.r, c.g, c.b).multiplyScalar(f);
    const h = p.haze, e = 3.0; u.uHaze.value.set(h[0], h[1], h[2]).multiplyScalar(1.0); u.uSky.value.set(h[0], h[1], h[2] * 1.06).multiplyScalar(e).addScalar(0.012 + 0.10 * n);
    const T = (car.pos.x * 0.7 + car.pos.z * 0.72) / 26, city = n * (car.pos.y < 16 ? 1 : 0.35), ph = (T - Math.floor(T)) * 2 - 1, g = (a) => Math.exp(-((ph - a) ** 2) / 0.07); const run = clamp(car.speed / 12, 0.35, 1); u.uLamp.value.set(g(-0.45), g(-0.25), g(0.25), g(0.45)); u.uLampC.value.set(1.0, 0.7, 0.42).multiplyScalar(1.5 * city * run); // the street lamps go by overhead
    u.uLed.value.copy(this.led); const G = 0.15 + 1.35 * n; u.uLedC.value.set(this.led.r * 0.6 + 0.35, this.led.g * 0.6 + 0.4, this.led.b * 0.6 + 0.5).multiplyScalar(G); u.uFlash.value = (env.flash || 0) * 5; const k = 0.62 + 0.75 * (1 - n); this.dash.mesh.material.uniforms.k.value = k * 1.1; this.nav.mesh.material.uniforms.k.value = k;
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
