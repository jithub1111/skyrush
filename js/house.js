// The player's house. The ground floor is a showroom for the cars, with a pool terrace over the city behind it and the driveway in front.
// It was built and lit offline (tools/house: Blender, real bounced light); what travels is the shape, the light as a picture, and the
// surfaces, so stone, wood, leather and lamps can all be changed here while the light stays right. The floor is a true mirror.
import * as THREE from 'three';
import { even } from './env.js';
import { model } from './unpack.js';
import { View } from './view.js';
import { CAST, castU } from './cast.js';
import { Lagoon } from './lagoon.js';
import { Water, POOL, TUB } from './pool.js';
import { noiseTex } from './citymats.js';
import { CARS, buildCarMesh, loadLite, loadCarModel, modelReady, carLevel } from './cars.js';

const V3 = THREE.Vector3, DIR = './models/house/', EYE = [0, 0.95, 0.4];
export const UP = 5.35, TOP = 9.1; // the floor of the rooms upstairs, and the roof
// the lift on every floor: the middle of its doorway and the way it looks
const STOPS = [{ x: 13, z: -10.5, yaw: 0 }, { x: 16.98, z: -8.05, yaw: -Math.PI / 2 }, { x: 13.0, z: 7.6, yaw: -Math.PI / 2 }];
const OPEN = [1e5, 1e5, 1e5, -1e5, -1e5, -1e5, [0, 0, 0]], ROOM = { hall: [17, 5, 10.5, -17, 0, -10.5, EYE], suiteR: [17, UP + 3.35, 10.5, -6.8, UP, -10.5, [2.4, UP + 1.5, 1.2]], suiteL: [-7.2, UP + 3.35, 10.5, -17, UP, -10.5, [-10.4, UP + 1.5, -1.2]] }; // walls and the place the reflections are taken from
const PHONE = matchMedia('(pointer:coarse)').matches;
// surfaces to choose from. pic: picture, k: metres it spans, r: roughness, pat: how a floor is laid (0 slabs, 1 herringbone, 2 chequered, 3 seamless), s: slab size
export const FLOORS = {
  nero: { name: 'Black marble', pic: 'nero', k: 3.4, pat: 0, s: 2.4, r: 0.1, f: 0.13 }, bianco: { name: 'White marble', pic: 'calacatta', k: 3.2, pat: 0, s: 2.4, r: 0.1, f: 0.10 }, travertine: { name: 'Travertine', pic: 'travertine', k: 2.4, pat: 0, s: 1.6, r: 0.2, f: 0.07 },
  chequer: { name: 'Chequered marble', pic: 'calacatta', k: 3.2, pat: 2, s: 1.2, r: 0.1, f: 0.11 }, oak: { name: 'Oak herringbone', pic: 'oak', k: 1.4, pat: 1, s: 0.16, r: 0.3, f: 0.045 }, walnut: { name: 'Walnut herringbone', pic: 'walnut', k: 1.4, pat: 1, s: 0.16, r: 0.3, f: 0.045 }, ebony: { name: 'Black oak', pic: 'ebony', k: 1.4, pat: 1, s: 0.16, r: 0.25, f: 0.06 }, resin: { name: 'Poured resin', pic: 'concrete', k: 5, pat: 3, s: 1, r: 0.14, f: 0.10 },
};
export const WALLS = { calacatta: { name: 'White marble', k: 3, r: 0.14 }, nero: { name: 'Black marble', k: 3.2, r: 0.12 }, travertine: { name: 'Travertine', k: 2.4, r: 0.5 }, concrete: { name: 'Smooth concrete', k: 4, r: 0.75 }, brick: { name: 'Brick', k: 2, r: 0.9, n: 1 }, walnut: { name: 'Walnut', k: 1.5, r: 0.35 }, oak: { name: 'Oak', k: 1.5, r: 0.4 }, ebony: { name: 'Black oak', k: 1.5, r: 0.35 } };
export const WOODS = { walnut: { name: 'Walnut' }, oak: { name: 'Oak' }, ebony: { name: 'Black oak' }, plain: { name: 'Painted' } };
export const LOOK = { floor: 'nero', floorC: '#ffffff', floor2: 'bianco', floor2C: '#ffffff', bays: 'calacatta', baysC: '#ffffff', stone: 'travertine', stoneC: '#ffffff', wood: 'walnut', woodC: '#ffffff', ceil: '#d9d2c8', metal: '#e2b878', led: '#ffa860', light: '#ffffff', sofa: '#cfc6b8', chairs: '#ffffff', leather: '#9a5a30', rug: '#8f877b', pillow: '#7a4a2c' };
export const STYLES = {
  villa: { name: 'Villa', ...LOOK },
  midnight: { name: 'Midnight', ...LOOK, mood: 0.28, floor2: 'nero', bays: 'nero', stone: 'concrete', stoneC: '#5b5f68', wood: 'ebony', ceil: '#34363c', metal: '#b9bec8', led: '#3aa0ff', light: '#e8f0ff', sofa: '#3b3f48', rug: '#2c2f36', pillow: '#24508a', chairs: '#7f858f' },
  gallery: { name: 'Gallery', ...LOOK, floor: 'resin', floorC: '#f2f0ec', floor2: 'oak', bays: 'concrete', baysC: '#f4f2ee', stone: 'concrete', stoneC: '#f4f2ee', wood: 'oak', ceil: '#efece6', metal: '#2a2a2c', led: '#fff1dc', sofa: '#8d8a84', rug: '#d8d4cb', pillow: '#c9a15a' },
  neon: { name: 'Neon', ...LOOK, mood: 0.5, floor: 'resin', floorC: '#3a3d46', floor2: 'resin', floor2C: '#3a3d46', bays: 'concrete', baysC: '#4a4d57', stone: 'concrete', stoneC: '#3c3f48', wood: 'plain', woodC: '#1c1d22', ceil: '#26272c', metal: '#c8ccd6', led: '#ff2fb0', light: '#dfe6ff', sofa: '#e6e3df', rug: '#3a2150', pillow: '#ff2fb0', chairs: '#606068' },
  loft: { name: 'Loft', ...LOOK, floor: 'walnut', floor2: 'oak', bays: 'brick', stone: 'brick', wood: 'walnut', ceil: '#4a443e', metal: '#8a6a4a', led: '#ff9a4a', sofa: '#7b4a2e', rug: '#5a4a3c', pillow: '#c9a15a' },
};
// the balconies upstairs: large stone tiles on top of the plain slab
const DECK = `if (gP.y > 5.2 && gP.y < 5.5 && normalize(inverseTransformDirection(normalize(vNormal), viewMatrix)).y > 0.7) { vec2 q = gP.xz / vec2(1.2, 0.6); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 c = floor(q), f = min(fract(q), 1.0 - fract(q)) * vec2(1.2, 0.6), w = max(fwidth(gP.xz), vec2(0.0015));
  float j = min(1.0, (1.0 - smoothstep(0.004, 0.004 + w.x, f.x)) * min(1.0, 0.008 / w.x) + (1.0 - smoothstep(0.004, 0.004 + w.y, f.y)) * min(1.0, 0.008 / w.y)), v = texture2D(uW, (c + 0.5) * 0.137).r, n = texture2D(uW, gP.xz * 0.55 + c * 0.31).g, k = texture2D(uW, gP.zx * vec2(3.1, 1.3)).r;
  diffuseColor.rgb = mix(vec3(0.33, 0.305, 0.27), vec3(0.44, 0.41, 0.37), v) * (0.72 + 0.4 * n + 0.18 * k) * (1.0 - 0.75 * j); }`;
const lin = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);

const BEAM = /* glsl */`uniform vec4 uBp, uBd, uCb; // the headlamps of a car that leaves, and the dark under it
vec3 beam(vec3 p, vec3 n) { if (uBp.w < 0.01) return vec3(0.0); vec3 d = p - uBp.xyz; float l = length(d); d /= l; float c = dot(d, uBd.xyz), up = clamp(1.0 - (d.y - uBd.y) * 9.0, 0.06, 1.0); return vec3(1.0, 0.95, 0.88) * uBp.w * (smoothstep(0.72, 0.985, c) * up + 0.02) * (0.08 + max(0.0, dot(n, -d))) / (1.0 + l * l * 0.035); }
${CAST}
uniform vec3 uFt[3]; uniform float uFy;
float steps(vec3 p) { float c0 = 1.0 - uSk * (1.0 - fall(p + uG, 0.004, 0.13)); if (abs(p.y - uFy) > 0.12) return c0; vec2 a = p.xz - uFt[0].xy, b = p.xz - uFt[1].xy, c = p.xz - uFt[2].xy; return c0 * (1.0 - 0.24 * uFt[0].z * exp(-dot(a, a) * 5.0)) * (1.0 - 0.62 * uFt[1].z * exp(-dot(b, b) * 60.0)) * (1.0 - 0.62 * uFt[2].z * exp(-dot(c, c) * 60.0)); }
float under(vec3 p) { if (uBp.w < 0.01 || p.y > 0.2) return 1.0; vec2 q = p.xz - uCb.xy; q = vec2(q.x * uCb.z - q.y * uCb.w, q.x * uCb.w + q.y * uCb.z); vec2 a = abs(q) - vec2(0.75, 2.05); float d = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0); return 1.0 - 0.93 * smoothstep(0.5, -0.35, d); }`;
const COMMON = /* glsl */`
uniform sampler2D uD; uniform float uLr, uDr, uT; uniform vec3 uLed, uTone, uG; vec3 gP; // gP: this point in the house
${BEAM}
`, BOXED = `uniform vec3 uBox[3]; vec3 boxed(vec3 p, vec3 d) { vec3 a = (uBox[0] - p) / d, b = (uBox[1] - p) / d, m = max(a, b); return p + d * max(min(min(m.x, m.y), m.z), 0.0) - uBox[2]; }\n`, corners = (r) => [new THREE.Vector3(...r.slice(0, 3)), new THREE.Vector3(...r.slice(3, 6)), new THREE.Vector3(...r[6])];
// The house carries its light in pictures, so its surfaces leave out sun and shadow maps. That makes their programs a good deal shorter to prepare.
const UNLIT = THREE.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_(DIR|SPOT|POINT|RECT_AREA)_LIGHTS > 0 \)/g, '#if ( 0 > 0 )');

// a shape without what lies inside the boxes [low corner, high corner]: triangles that cross a side are split there
function without(g, boxes) {
  const A = Object.entries(g.attributes), I = g.index, idx = [], add = A.map(() => []), n0 = g.attributes.position.count; let n = n0; const read = (v) => A.map(([, a]) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(v, k))), pi = A.findIndex(([k]) => k === 'position');
  const mix = (p, q, t) => p.map((a, i) => a.map((x, k) => x + (q[i][k] - x) * t)), clip = (P, ax, at, sg) => { const out = [], inn = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], a = (p[pi][ax] - at) * sg, b = (q[pi][ax] - at) * sg; (a >= 0 ? out : inn).push(p); if (a >= 0 !== b >= 0) { const m = mix(p, q, a / (a - b)); out.push(m); inn.push(m); } } return [out, inn]; };
  for (let i = 0; i < I.count; i += 3) {
    const v = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], p = v.map((k) => [0, 1, 2].map((c) => g.attributes.position.getComponent(k, c))), B = boxes.find(([a, b]) => [0, 1, 2].every((c) => Math.min(p[0][c], p[1][c], p[2][c]) < b[c] && Math.max(p[0][c], p[1][c], p[2][c]) > a[c])); if (!B) { idx.push(...v); continue; }
    let P = v.map(read); for (let c = 0; c < 3 && P.length > 2; c++) for (const [at, sg] of [[B[0][c], -1], [B[1][c], 1]]) { const [out, inn] = clip(P, c, at, sg); if (out.length > 2) { const f = n; for (const q of out) { q.forEach((a, k) => add[k].push(...a)); n++; } for (let k = 1; k < out.length - 1; k++) idx.push(f, f + k, f + k + 1); } P = inn; if (P.length < 3) break; }
  }
  const h = new THREE.BufferGeometry(); A.forEach(([name, a], k) => { const s = a.itemSize, t = new Float32Array(n * s); for (let v = 0; v < n0; v++) for (let c = 0; c < s; c++) t[v * s + c] = a.getComponent(v, c); t.set(add[k], n0 * s); h.setAttribute(name, new THREE.BufferAttribute(t, s)); }); h.setIndex(idx); h.boundingSphere = g.boundingSphere; return h;
}

// The room on its own, for its reflection pictures: with two dark lamps in place of sun and sky light, so the surfaces need no second set of programs.
function roomScene() { const s = new THREE.Scene(); for (let i = 0; i < 2; i++) { const l = new THREE.DirectionalLight('#000', 0); l.castShadow = true; l.shadow.autoUpdate = false; s.add(l, l.target); } return s; }
const dots = {}; function plain(slot) { const n = slot === 'normalMap'; if (dots[slot]) return dots[slot]; const t = (dots[slot] = new THREE.DataTexture(new Uint8Array(n ? [128, 128, 255, 255] : [255, 255, 255, 255]), 1, 1)); if (slot === 'map') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
export class House {
  constructor(scene, env, pos) {
    this.scene = scene; this.pmrem = env.pmrem; this.renderer = env.renderer; this.blank = env.blank; this.pos = pos; this.group = new THREE.Group(); this.group.position.copy(pos); this.group.visible = false; scene.add(this.group);
    this.uG = { value: pos.clone() }; this.uCars = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }; this.uCars.value[0].set(0, 0, 1, 2.3); this.uT = { value: 0 }; this.uB = { uBp: { value: new THREE.Vector4() }, uBd: { value: new THREE.Vector4(0, 0, 1, 0) }, uCb: { value: new THREE.Vector4(0, 0, 1, 0) }, uFt: { value: [new V3(), new V3(), new V3()] }, uFy: { value: 0 }, ...castU }; this.uLed = { value: lin(LOOK.led) }; this.uTone = { value: lin(LOOK.light) }; this.uTone2 = { value: lin(LOOK.light) };
    this.mats = {}; this.lit = []; this.nodes = {}; this.side = []; this.look = { ...LOOK }; this.t = 0; this.door = 0; this.gate = 0; this.env = null; this.ready = false; this.floorU = null; this.level = 0; this.suite = false; this.fires = []; this.floors = []; this.top = false; this.roofCars = [];
    this.lagoon = new Lagoon(this); this.water = new Water(this); this.cab = new THREE.Group(); this.group.add(this.cab, this.lagoon.group, this.water.group); this.lift = this.liftK = 0; this.riding = false; this.cabYaw = 0;
  }
  // ---------- fetching ----------
  prepare() {
    if (this.job) return this.job;
    const get = (n) => fetch(DIR + n, this.fresh ? { cache: 'reload' } : {}).then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); }), part = (n) => model(DIR + n + '.json', this.fresh);
    return (this.job = Promise.all([get('plan.json'), part('hall'), part('out'), part('lift'), this.pic('lift_main', 0, 1), this.pic('hall_main', 0, 1), this.pic('hall_led', 0, 1), this.pic('out_main', 0, 1), ...['nero', 'calacatta', 'travertine', 'walnut'].map((n) => this.pic('tex/' + n))]).then(([plan, hall, out, lift]) => { for (const k of ['hall', 'out', 'lift', 'suite', 'roof']) if (!plan.light[k]) throw new Error('an old plan, without ' + k); this.plan = plan; this.build(hall.scene, out.scene, lift.scene); return this.warm(); }).then(() => { this.ready = true; this.setLook(this.look); this.capture(); if (this.car) this.dressCar(this.car); for (const s of this.side) if (s.mesh) this.dressCar(s.mesh); if (this.want) this.show(this.car, true); this.onready?.(); this.garden(); }).catch((e) => { this.job = null; this.fresh = true; this.empty(); console.warn('the house could not load', e); throw e; }));
  }
  warm() { // the programs of all surfaces, prepared beside the game before the first picture of the room needs them
    const s = roomScene(), rt = this.renderer.getRenderTarget(); s.fog = this.scene.fog; this.warmT ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); this.renderer.setRenderTarget(this.warmT); const done = this.renderer.compileAsync(this.group, new THREE.PerspectiveCamera(), s); this.renderer.setRenderTarget(rt); return done;
  }
  garden(n = 0) { // the lagoon comes when the garage stands. Its programs are prepared before it is shown
    const l = this.lagoon; if (l.job) return l.job; l.group.visible = false; return l.load(n).then(() => { const s = new THREE.Scene(), rt = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.warmT); const done = this.renderer.compileAsync(l.group, new THREE.PerspectiveCamera(), s); this.renderer.setRenderTarget(rt); return done; }).then(() => { l.group.visible = true; this.stale = 1; }).catch(() => { if (n < 3) setTimeout(() => this.garden(n + 1), 4000); });
  }
  empty() { // back to nothing after a load that failed half way, so the next try starts clean
    this.ready = false; this.group.clear(); this.cab.clear(); this.group.add(this.cab, this.lagoon.group, this.water.group); this.group.removeFromParent(); this.scene.add(this.group); this.group.position.copy(this.pos); this.uG.value.copy(this.pos); this.group.visible = false; this.mats = {}; this.lit = []; this.nodes = {}; this.side = []; this.fires = []; this.floors = []; this.floorU = this.plan = this.env = this.carEnv = null;
  }
  prepareUp() { // the rooms upstairs come after the garage, or when the lift is called
    if (this.jobUp) return this.jobUp;
    return (this.jobUp = this.prepare().then(() => Promise.all([model(DIR + 'suite.json'), this.pic('suite_main', 0, 1), this.pic('suite_led', 0, 1), this.pic('tex/art'), this.pic('tex/calacatta')])).then(([g]) => { this.raise('suite', g.scene); this.hole('suiteR|brass', 16.94, 16.99, UP - 0.1, UP + 2.52, -8.88, -7.22); this.openings(['suiteR|wallA']); this.ajar(); this.suite = true; this.flames(this.plan.suite.marks.fire2, 'suiteR'); this.setLevel(this.level); this.setLook(this.look); this.capture(); }).catch((e) => { this.jobUp = null; console.warn('upstairs could not load', e); throw e; }));
  }
  prepareTop() { // the roof comes when somebody goes up there
    if (this.jobTop) return this.jobTop;
    return (this.jobTop = this.prepare().then(() => Promise.all([model(DIR + 'roof.json'), this.pic('roof_main', 0, 1), this.pic('roof_led', 0, 1), ...['pavers', 'oak', 'leaves', 'calacatta'].map((n) => this.pic('tex/' + n))])).then(([g]) => { this.raise('roof', g.scene); this.nodes.roof.position.y = TOP; this.top = true; this.flames(this.plan.roof.marks.fire, 'roof'); this.setLevel(this.level); this.setLook(this.look); this.capture(); }).catch((e) => { this.jobTop = null; console.warn('the roof could not load', e); throw e; }));
  }
  shade(i, box) { // the dark under a car on the roof, and the room it takes up
    const c = Math.abs(Math.cos(box?.yaw || 0)), s = Math.abs(Math.sin(box?.yaw || 0)); this.roofCars[i] = box ? new THREE.Vector4(box.x, box.z, c * box.w + s * box.l, c * box.l + s * box.w) : null; let o = (this.shades ||= [])[i];
    if (!box) { if (o) o.visible = false; return; } if (!o) { o = this.shades[i] = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { b: { value: new THREE.Vector2() } }, vertexShader: 'uniform vec2 b; varying vec2 q; void main(){ q = position.xz * (b + 0.7); gl_Position = projectionMatrix * modelViewMatrix * vec4(q.x, 0.0, q.y, 1.0); }',
      fragmentShader: 'uniform vec2 b; varying vec2 q; void main(){ vec2 a = abs(q) - b + 0.3; float d = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.3; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.93 * smoothstep(0.32, -0.34, d) + 0.36 * smoothstep(0.7, 0.0, d) * (1.0 - smoothstep(0.32, -0.34, d))); }' })); o.renderOrder = 1; this.nodes.roof.add(o); }
    o.visible = true; o.position.set(box.x, 0.022, box.z); o.rotation.y = box.yaw; o.material.uniforms.b.value.set(box.w, box.l);
  }
  setLevel(n) { // which floor you are on: only that one is drawn
    this.level = n; const N = this.nodes, on = (k, v) => N[k] && (N[k].visible = v); for (const k of ['room', 'door', 'doorL', 'doorR']) on(k, !n); on('up', n !== 1); for (const k of ['suiteL', 'suiteR']) on(k, n === 1); on('roof', n === 2); for (const f of this.floors) f.visible = f.userData.level === n; for (const s of this.side) if (s.mesh) s.mesh.visible = n === (s.top ? 2 : 0); const S = this.stop; this.cab.position.set(S.x, this.y0, S.z); this.cab.rotation.y = S.yaw; for (const m of this.lit) if (m.userData.zone === 'doors') m.envMap = this.envOf('doors'); else if (m.userData.zone === 'lift') m.envMapRotation.y = S.yaw;
  }
  get stop() { return STOPS[this.level]; }
  byLift(x, z) { const S = this.stop, c = Math.cos(S.yaw), s = Math.sin(S.yaw); return { x: S.x + x * c + z * s, z: S.z - x * s + z * c }; }
  envOf(zone) { return { hall: this.env, suiteL: this.envL, suiteR: this.envR, lift: this.cabEnv, roof: this.topEnv, doors: [this.env, this.envR, this.topEnv][this.level] }[zone] || this.outEnv; }
  get here() { return [this.plan, this.plan.suite, this.plan.roof][this.level]; } // walls, seats and places of this floor
  get y0() { return [0, UP, TOP][this.level]; }
  envAt(x, z) { const L = this.byLift(0, -0.9); return this.riding && Math.hypot(x - L.x, z - L.z) < 1.05 ? this.cabEnv : this.level > 1 ? this.topEnv || this.outEnv : Math.abs(z) > 10.6 ? this.outEnv : !this.level ? this.env : x < -7 ? this.envL : this.envR; }
  pic(n, linear = 0, once = 0) { // a picture, fetched once; resolves when it is there
    const P = (this.pics ||= {}); if (P[n]) return P[n].job; const p = (P[n] = {}); return (p.job = new THREE.TextureLoader().loadAsync(`${DIR}${n}.webp`).then((t) => { t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = once ? 1 : PHONE ? 4 : 8; if (once) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else t.wrapS = t.wrapT = THREE.RepeatWrapping; return (p.t = t); }).catch((e) => { delete P[n]; throw e; }));
  }
  span(m, slot, n, k, linear = 0) { // lays picture n on material m, k metres to a side
    const key = (m.userData.want ||= {}); key[slot] = n; if (!n) { if (m[slot]) m[slot] = plain(slot); return; } m[slot] ||= plain(slot); // a plain dot until the picture is here, so the surface is prepared only once
   
    this.pic('tex/' + n, linear).then((t) => { if (key[slot] !== n) return; const q = t.clone(); Array.isArray(k) ? q.repeat.set(1 / k[0], 1 / k[1]) : q.repeat.set(1 / k, 1 / k); q.needsUpdate = true; m[slot] = q; }).catch(() => {});
  }
  // ---------- surfaces ----------
  mat(name, part, o = {}, zone = part) { // a surface lit by the baked light. o: three settings plus pic, k, n (bump picture), own (furniture picture set), boxed, water, pool
    const { pic, k = 1, n, own, clear, water, pool, leaf, thru, weave, deck, spec = 1, ...s } = o, m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, vertexColors: true, ...s }); m.name = name; m.map = plain('map');
    m.lightMap = this.pics[part + '_main'].t; m.envMap = this.blank; m.lightMap.channel = 1; const room = ROOM[zone], L = this.plan.light[part], two = room || part === 'roof'; // two: the coloured light strips have a picture of their own
    if (pic) this.span(m, 'map', pic, k); if (n) this.span(m, 'normalMap', n, k, 1); if (own) { this.span(m, 'map', name + '_d', 1); if (own.includes('n')) this.span(m, 'normalMap', name + '_n', 1, 1); if (own.includes('a')) { this.span(m, 'roughnessMap', name + '_a', 1, 1); this.span(m, 'metalnessMap', name + '_a', 1, 1); m.roughness = m.metalness = 1; } }
    if (clear || water) { m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; m.color.set('#000'); m.roughness = water ? 0.06 : 0.02; m.side = THREE.DoubleSide; }
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uD: { value: this.pics[two ? part + '_led' : 'hall_led'].t }, uLr: { value: L.main }, uDr: { value: two ? L.led : 0 }, uT: this.uT, uLed: this.uLed, uTone: part === 'suite' ? this.uTone2 : room ? this.uTone : { value: new THREE.Color(1, 1, 1) }, uG: this.uG, uW: { value: noiseTex() }, uSpec: { value: spec }, uWeave: { value: weave || 0 }, uDeck: { value: deck ? 1 : 0 }, uLeaf: { value: leaf ? 1 : 0 }, uBox: { value: corners(room || OPEN) }, ...this.uB });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uW;\n' + 'uniform float uSpec, uWeave, uDeck, uLeaf;\n' + COMMON + BOXED).replace('#include <color_fragment>', `if (uWeave > 0.0) { vec3 a = abs(inverseTransformDirection(normalize(vNormal), viewMatrix)); vec2 q = a.y > 0.6 ? gP.xz : a.x > a.z ? gP.zy : gP.xy; float f = texture2D(uW, q * 7.0 * uWeave).r, g = texture2D(uW, q * 0.6).g, h = texture2D(uW, q.yx * vec2(17.0, 2.4) * uWeave).r; diffuseColor.rgb *= 0.55 + 0.42 * f + 0.22 * g + 0.26 * h; }\nif (uDeck > 0.5) { ${DECK} }`).replace('void main() {', 'void main() { gP = vFogW + cameraPosition - uG;')
        .replace('#include <shadowmap_pars_fragment>', '').replace('#include <lights_fragment_begin>', UNLIT).replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix ); reflectVec = boxed( gP, reflectVec );`))
        .replace('#include <opaque_fragment>', `{ vec3 wn = inverseTransformDirection(normal, viewMatrix), vn = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix);
          vec3 e = texture2D(lightMap, vLightMapUv).rgb * uLr * uTone + uLed * (texture2D(uD, vLightMapUv).r * uDr);
          e *= vColor.r * mix((0.55 + 0.45 * wn.y + 0.12 * wn.z) / (0.55 + 0.45 * vn.y + 0.12 * vn.z), mix(0.68 + 0.32 * wn.y, 0.55 + 0.45 * abs(wn.y), uLeaf), vColor.g); e = e * under(gP) * (wn.y > 0.5 ? steps(gP) : 1.0) + beam(gP, wn); float lum = dot(e, vec3(0.3333));
          ${pool ? `{ vec2 q = gP.xz * 3.4; q += 0.75 * sin(q.yx * 0.83 + uT * vec2(0.7, -0.6)); q += 0.45 * sin(q.yx * 1.9 + uT * vec2(-0.9, 0.8) + 1.7); vec2 r = mat2(0.8, 0.6, -0.6, 0.8) * q * 1.37 + uT * 0.12; float a = 1.0 - abs(sin(q.x) * sin(q.y)), b = 1.0 - abs(sin(r.x) * sin(r.y)), c = pow(a * b, 5.0) * 1.7; e *= (0.8 + 1.5 * c) * exp(-max(-0.12 - gP.y, 0.0) * vec3(0.55, 0.10, 0.06)); }` : ''}
          reflectedLight.indirectDiffuse = e * diffuseColor.rgb * (1.0 - metalnessFactor); reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3(0.0); reflectedLight.indirectSpecular *= ${clear || water ? '1.0' : `(0.22 + 0.78 * smoothstep(0.0, 0.55, lum)) * uSpec`};
          ${thru ? 'float nv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0); ' : ''}outgoingLight = reflectedLight.indirectDiffuse${thru === 1 ? ' * mix(0.06, 1.1, nv * nv * nv)' : ''} + reflectedLight.indirectSpecular + totalEmissiveRadiance${thru === 1 ? ' * nv * nv * nv * lum * 2.0; outgoingLight += reflectedLight.indirectSpecular * 1.2 + e * 0.10 * smoothstep(0.80, 0.88, nv) * smoothstep(0.97, 0.90, nv)' : thru === 2 ? '; outgoingLight += e * 0.55 * pow(1.0 - nv, 2.5)' : ''}; outgoingLight = all(lessThan(outgoingLight, vec3(60.0))) ? min(outgoingLight, vec3(12.0)) : vec3(0.0); }\n#include <opaque_fragment>`);
      if (water) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec2 q = (vFogW + cameraPosition).xz; vec2 g = vec2(0.0); for (int i = 0; i < 5; i++) { float a = float(i) * 2.4 + 0.4, f = 2.6 + float(i) * 2.3; vec2 d = vec2(cos(a), sin(a)); g += d * cos(dot(q, d) * f * 2.0 + uT * (0.8 + f * 0.35) + a) * 0.0085; } normal = normalize((viewMatrix * vec4(-g.x, 1.0, -g.y, 0.0)).xyz); }`);
    };
    m.customProgramCacheKey = () => 'house' + [!!clear || !!water, !!water, !!pool, thru].join(); m.userData.zone = zone; this.lit.push(m); return m;
  }
  glow(c, i) { return new THREE.MeshBasicMaterial({ color: lin(c, i), fog: false }); }
  surface(name, part, zone = part) {
    name = name.replace(/\.\d+$/, ''); const id = zone + '|' + name; if (this.mats[id]) return this.mats[id]; const M = (o) => this.mat(name, part, o, zone), metal = { color: '#e2b878', metalness: 1, roughness: 0.24 };
    const T = {
      wallA: () => M({ pic: 'travertine', k: 2.4, roughness: 0.5 }), wallB: () => M({ pic: 'calacatta', k: 3, roughness: 0.14 }), wood: () => M({ pic: 'walnut', k: 2, roughness: 0.42, spec: 0.45 }), ceil: () => M({ color: '#d9d2c8', roughness: 0.95, spec: 0.3 }), dark: () => M({ color: '#171514', roughness: 0.6 }), slab: () => M({ pic: 'nero', k: 3.2, roughness: 0.16 }), brass: () => M(metal), frame: () => M({ color: '#191817', metalness: 0.6, roughness: 0.38 }), chrome: () => M({ color: '#e8eaee', metalness: 1, roughness: 0.1 }),
      sofa: () => M({ weave: 1, color: '#cfc6b8', roughness: 0.95, spec: 0.35 }), cord: () => M({ weave: 1, color: '#b3a999', roughness: 0.9, spec: 0.35 }), pillow: () => M({ weave: 1.4, color: '#7a4a2c', roughness: 0.85, spec: 0.4 }), pillow2: () => M({ weave: 1.4, color: '#33343a', roughness: 0.9, spec: 0.4 }), rug: () => M({ weave: 0.6, color: '#8f877b', roughness: 1, spec: 0.1 }), planter: () => M({ color: '#2a2826', roughness: 0.5 }), soil: () => M({ color: '#1d1611', roughness: 1, spec: 0.1 }), leaf: () => M({ color: part === 'out' ? '#4a7436' : '#3c7034', roughness: 0.42, side: THREE.DoubleSide, leaf: 1 }),
      white: () => M({ color: '#e9e6e0', roughness: 0.22 }), red: () => M({ color: '#b01c1c', roughness: 0.16 }), blue: () => M({ color: '#1c46a8', roughness: 0.16 }), visor: () => M({ color: '#050608', roughness: 0.04, metalness: 0.4 }), paper: () => M({ color: '#e6dfd2', roughness: 0.9 }), book1: () => M({ color: '#5b2a22', roughness: 0.6 }), book2: () => M({ color: '#26343c', roughness: 0.6 }), art: () => M({ pic: 'art', k: [3, 1], roughness: 0.35 }),
      paver: () => M({ pic: 'pavers', n: 'pavers_n', k: 4.8, roughness: 0.42 }), coping: () => M({ pic: 'pavers', n: 'pavers_n', k: 4.2, roughness: 0.5 }), pool: () => M({ pic: 'mosaic', k: 1.6, roughness: 0.4, pool: 1, spec: 0.2 }), drive: () => M({ pic: 'setts', n: 'setts_n', k: 2.4, roughness: 0.5 }), brickw: () => M({ pic: 'brick', n: 'brick_n', k: 2, roughness: 0.9 }), lawn: () => M({ pic: 'lawn', k: 3, roughness: 1, spec: 0.15 }), hedge: () => M({ pic: 'leaves', n: 'leaves_n', k: 1.5, roughness: 0.55, spec: 0.6 }), stucco: () => M({ color: '#e6dfd4', roughness: 0.95, spec: 0.3, deck: 1 }), asphalt: () => M({ pic: 'asphalt', k: 5, color: '#8b8b92', roughness: 0.5 }), line: () => M({ color: '#d8a92c', roughness: 0.7 }), iron: () => M({ color: '#101010', metalness: 0.7, roughness: 0.4 }), bark: () => M({ color: '#5a4a3a', roughness: 1, spec: 0.2 }), outsofa: () => M({ weave: 1, color: '#d7d0c4', roughness: 0.95, spec: 0.35 }), outwood: () => M({ pic: 'oak', k: 1.6, roughness: 0.5 }),
      glass: () => M({ clear: 1 }), doorglass: () => M({ clear: 1 }), railglass: () => M({ clear: 1 }), water: () => M({ water: 1 }),
      lamp: () => this.glow('#fff0dd', 6), lampwarm: () => this.glow('#ffc78a', 3.2), led: () => (this.ledM ||= this.glow(this.look.led, 3)), ledlow: () => (this.ledM ||= this.glow(this.look.led, 3)), shade: () => this.glow('#ffdcae', 1.25), fire: () => this.glow('#ff8a30', 6), window: () => new THREE.MeshBasicMaterial({ map: curtains(), color: lin('#ffffff', 1.5), fog: false }),
      linen: () => M({ weave: 1.6, color: '#efeae2', roughness: 0.9, spec: 0.35 }), duvet: () => M({ weave: 1.2, color: '#ded6ca', roughness: 0.95, spec: 0.3 }), throwb: () => M({ weave: 0.6, color: '#6d5644', roughness: 1, spec: 0.2 }), headb: () => M({ weave: 1.4, color: '#a4917c', roughness: 0.9, spec: 0.35 }), towel: () => M({ weave: 0.7, color: '#ece6dc', roughness: 1, spec: 0.2 }), curtain: () => M({ weave: 1.5, color: '#d9d0c2', roughness: 0.95, spec: 0.25, side: THREE.DoubleSide }), felt: () => M({ color: '#1c5c46', roughness: 1, spec: 0.15 }), steel: () => M({ color: '#d2d5d9', metalness: 1, roughness: 0.26 }), ovenb: () => M({ color: '#0a0b0d', roughness: 0.08 }), gloss: () => M({ color: '#08080a', roughness: 0.05 }), ivory: () => M({ color: '#f6f2e8', roughness: 0.2, emissive: '#f2eee2', emissiveIntensity: 0.05 }), label: () => M({ color: '#e6dcc4', roughness: 0.7 }), mirror: () => M({ color: '#f2f4f6', metalness: 1, roughness: 0.02 }), yellow: () => M({ color: '#dda41c', roughness: 0.35 }), fruitr: () => M({ color: '#b02a1c', roughness: 0.3 }), fruitg: () => M({ color: '#7fa038', roughness: 0.35 }),
      botA: () => M({ thru: 1, color: '#6a3810', roughness: 0.05, emissive: '#5a3008', emissiveIntensity: 1 }), botG: () => M({ thru: 1, color: '#16361e', roughness: 0.05, emissive: '#12401e', emissiveIntensity: 0.6 }), botC: () => M({ thru: 1, color: '#6a7678', roughness: 0.04, emissive: '#3c484a', emissiveIntensity: 0.5 }), drinkm: () => M({ color: '#c98a2c', roughness: 0.05, emissive: '#7a4a10', emissiveIntensity: 0.5 }), tumbler: () => M({ clear: 1, thru: 2 }), flame: () => this.glow('#ffb45a', 7), screen: () => { const t = this.pics['tex/art'].t.clone(); t.repeat.set(1 / 3, 1); t.needsUpdate = true; this.tv = t; return new THREE.MeshBasicMaterial({ map: t, color: lin('#ffffff', 1.3), fog: false }); },
      modern_coffee_table_02: () => M({ color: '#7a6248', roughness: 0.34, metalness: 0.7 }),
    }, own = { sofa_02: 'dna', mid_century_lounge_chair: 'dna', coffee_table_round_01: 'dna', marble_bust_01: 'dn', island_tree_01: 'dn', bar_chair_round_01: 'dna', modern_arm_chair_01_legs: 'dna', modern_arm_chair_01_pillow: 'dna' }; if (name === 'Bar Chair') return (this.mats[id] = this.surface('bar_chair_round_01', part, zone));
    const m = T[name] ? T[name]() : /^brass_vase/.test(name) ? M(metal) : name === 'horse_statue_01_base' ? M({ color: '#4a2a1a', roughness: 0.4 }) : M({ own: own[name] || 'd', roughness: /vase|horse/.test(name) ? 0.2 : 0.6, ...(name === 'island_tree_01_leaves' ? { side: THREE.DoubleSide, leaf: 1, color: '#7d9c5c' } : /^island_tree/.test(name) ? { color: '#9a8672', spec: 0.4 } : {}) });
    return (this.mats[id] = m);
  }
  // ---------- putting it up ----------
  raise(part, scene) { // one part of the house: its meshes into their groups, each with its surface
      const list = []; scene.traverse((o) => { if (o.isMesh) list.push(o); });
      for (const o of list) { const [node, mat] = (o.userData.name || o.name).split('|'), g = (this.nodes[node] ||= new THREE.Group()); g.name = node; if (!g.parent) (node.startsWith('cab') ? this.cab : this.group).add(g); o.position.set(0, 0, 0); o.matrixAutoUpdate = false; o.updateMatrix(); if (mat === 'floor' || mat === 'floorup') { this.floor(o, part); continue; } o.material = this.surface(mat, part, ROOM[node] ? node : /^cab[LR]/.test(node) ? 'doors' : part); o.castShadow = o.receiveShadow = false; if (o.material.transparent) o.renderOrder = mat === 'water' ? 3 : 4; g.add(o); }
  }
  hole(name, x0, x1, y0, y1, z0, z1) { // takes the painted doors of the lift away, the real ones come from the cabin
    this.group.traverse((o) => { if (!o.isMesh || (o.userData.name || o.name) !== name) return; const g = o.geometry, P = g.attributes.position, I = g.index, l = []; for (let i = 0; i < I.count; i += 3) { let n = 0; for (let k = 0; k < 3; k++) { const v = I.getX(i + k), x = P.getX(v), y = P.getY(v), z = P.getZ(v); if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) n++; } if (n < 3) l.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); } g.setIndex(l); });
  }
  openings(names) { // the walls the cabin passes through, once whole and once with an opening; the opening is only there during a ride
    const boxes = STOPS.slice(0, 2).map((S, i) => { const y = i ? UP : 0, a = i ? [S.x - 0.1, y - 0.1, S.z - 0.84] : [S.x - 0.84, y - 0.1, S.z - 1.8], b = i ? [S.x + 1.8, y + 2.5, S.z + 0.84] : [S.x + 0.84, y + 2.5, S.z + 0.1]; return [a, b]; });
    this.group.traverse((o) => { if (!o.isMesh || !names.includes(o.userData.name || o.name)) return; const cut = without(o.geometry, boxes); (this.cuts ||= []).push([o, o.geometry, cut]); });
  }
  build(hall, out, lift) {
    this.raise('hall', hall); this.raise('out', out); this.raise('lift', lift); this.hole('room|brass', 12.15, 13.85, -0.1, 2.58, -10.6, -10.5); this.openings(['outB|wallA', 'outB|stucco', 'outB|paver', 'outF|stucco']);
    this.slides(); this.gates();
    let t = 0; this.view = new View(() => { clearTimeout(t); t = setTimeout(() => (this.stale = 1), 300); }); this.dome = this.view.group; this.group.add(this.dome); this.flames(this.plan.marks.fire, 'outB');
  }
  like(node, x, y, z) { // glass and dark metal like the piece that already stands near a place, for doors that are made here
    const find = (n) => { let r = null; this.group.traverse((o) => { if (o.isMesh && (o.userData.name || o.name) === n) r = o; }); return r; }, G = find(node + '|glass'), F = find(node + '|frame') || find('suiteR|frame'); if (!G || !F) return null;
    const from = (o, y) => { const P = o.geometry.attributes.position; let b = 0, bd = 1e9; for (let i = 0; i < P.count; i++) { const d = Math.abs(P.getX(i) - x) + Math.abs(P.getY(i) - y) * 0.3 + Math.abs(P.getZ(i) - z) * 4; if (d < bd) { bd = d; b = i; } } return ['uv1', 'color'].map((k) => { const a = o.geometry.attributes[k]; return [k, Array.from({ length: a.itemSize }, (_, c) => a.getComponent(b, c)), a.itemSize]; }); }, glass = from(G, y), frame = from(F, y);
    const mesh = (g, L, m) => { const n = g.attributes.position.count; for (const [k, v, c] of L) { const a = new Float32Array(n * c); for (let i = 0; i < n; i++) a.set(v, i * c); g.setAttribute(k, new THREE.BufferAttribute(a, c)); } const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = false; if (m.transparent) o.renderOrder = 4; return o; };
    return { to: G.parent, pane: (a, b, y0, y1, z) => mesh(new THREE.PlaneGeometry(b - a, y1 - y0).translate((a + b) / 2, (y0 + y1) / 2, z), glass, G.material), bar: (x0, x1, y0, y1, z, t = 0.022) => mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, t * 2).translate((x0 + x1) / 2, (y0 + y1) / 2, z), frame, F.material) };
  }
  slides() { // two glass doors to the pool in the back wall. They slide aside when somebody comes near
    const Z = -10.5, K = this.like('room', -6, 1.4, Z), top = 4.5; this.doors = []; this.slide = 0; if (!K) return; const pane = (a, b, z) => K.pane(a, b, 0, top, z);
    this.hole('room|glass', -9.1, 6.1, -0.1, top + 0.1, Z - 0.02, Z + 0.02); K.to.add(pane(-9, -6, Z), pane(-3, 6, Z));
    for (const [a, b] of [[-6, -3], [6.02, 8.92]]) { const d = new THREE.Group(), z = Z - 0.075, h = top - 0.1, bar = (x0, x1, y0, y1, t) => d.add(K.bar(x0, x1, y0, y1, z, t)); d.add(pane(a + 0.05, b - 0.05, z)); bar(a, a + 0.06, 0, h); bar(b - 0.06, b, 0, h); bar(a, b, 0.0, 0.07); bar(a, b, h - 0.06, h); bar(b - 0.10, b - 0.075, 0.75, 1.55, 0.045); K.to.add(d); this.doors.push({ d, x: (a + b) / 2, k: 0, way: -(b - a) + 0.12 }); }
    const S = this.plan.solids, i = S.findIndex((q) => q[0] < -8.9 && q[1] > 6 && q[1] < 6.2 && q[2] < Z && q[3] > Z); if (i >= 0) S.splice(i, 1, [-9, -5.97, Z - 0.1, Z + 0.1, 9], [-3.03, 6.05, Z - 0.1, Z + 0.1, 9]);
  }
  ajar() { // upstairs the window beside the big opening is a pair of glass doors too, at the front and at the back; they stand open a little, wide enough to walk through
    const S = this.plan.suite.solids, H = 3.35; for (const s of [-1, 1]) for (const [node, a, b, o0, o1] of [['suiteL', -14.2, -8.6, -11.75, -10.25], ['suiteR', 8.6, 14.2, ...(s < 0 ? [12.9, 14.12] : [10.25, 11.75])]]) {
      const z = s * 10.56, zi = s * 10.47, K = this.like(node, (a + b) / 2, UP + 1.2, z); if (!K) continue; this.hole(node + '|glass', a - 0.03, b + 0.03, UP - 0.1, UP + H + 0.1, z - 0.02, z + 0.02); const add = (...l) => l.forEach((o) => K.to.add(o)), y0 = UP, y1 = UP + H;
      add(K.pane(a, o0, y0, y1, z)); add(K.bar(o0 - 0.05, o0, y0, y1, z, 0.03)); if (b - o1 > 0.1) add(K.pane(o1, b, y0, y1, z)); add(K.bar(o1, o1 + 0.05, y0, y1, z, 0.03));
      for (const [l, r, h] of [[o0 - 1.5, o0 + 0.02, o0 - 0.09], [o1 - 0.02, o1 + 1.5, o1 + 0.07]]) if (r < b) add(K.pane(l, r, y0, y1, zi), K.bar(l, l + 0.06, y0, y1, zi), K.bar(r - 0.06, r, y0, y1, zi), K.bar(l, r, y0, y0 + 0.07, zi), K.bar(l, r, y1 - 0.06, y1, zi), K.bar(h, h + 0.02, y0 + 0.8, y0 + 1.6, zi, 0.05)); // the leaves, slid aside
      const i = S.findIndex((q) => Math.abs(q[0] - a) < 0.05 && Math.abs(q[1] - b) < 0.05 && Math.abs((q[2] + q[3]) / 2 - z) < 0.1); if (i >= 0) { const [, , c, d, h] = S[i]; S.splice(i, 1, [a, o0, c, d, h], ...(b - o1 > 0.1 ? [[o1, b, c, d, h]] : [])); }
    }
  }
  take(name, x0, x1, y0, y1, z0, z1) { // a part of a mesh becomes a piece of its own that can move
    let r = null; this.group.traverse((o) => { if (r || !o.isMesh || (o.userData.name || o.name) !== name) return; const g = o.geometry, P = g.attributes.position, I = g.index, rest = [], mine = []; for (let i = 0; i < I.count; i += 3) { let n = 0; for (let k = 0; k < 3; k++) { const v = I.getX(i + k), x = P.getX(v), y = P.getY(v), z = P.getZ(v); if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) n++; } (n < 3 ? rest : mine).push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); } if (!mine.length) return;
      g.setIndex(rest); const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(mine); q.computeBoundingSphere(); r = new THREE.Mesh(q, o.material); r.renderOrder = o.renderOrder; r.castShadow = r.receiveShadow = false; r.name = name; }); return r;
  }
  gates() { // the glass doors left and right of the middle one go up as well
    this.up3 = []; for (const [n, a, b] of [['doorL', -13, -6.6], ['doorR', 6.6, 13]]) { const g = (this.nodes[n] = new THREE.Group()); g.name = n; for (const m of ['room|frame', 'room|doorglass']) { const o = this.take(m, a - 0.06, b + 0.06, -0.1, 3.4, 10.68, 10.82); if (o) g.add(o); } this.group.add(g); this.up3.push({ n, g, a, b, on: 0 }); }
    this.up3.push({ n: 'door', g: this.nodes.door, a: -3.4, b: 3.4, on: 0 }); for (const q of this.plan.solids) if (q[2] > 10.6 && q[3] < 10.9 && q[4] === 9) q[4] = 1; // 1: open when the door is up
  }
  gapes(x) { return !!this.up3?.some((q) => x > q.a && x < q.b && q.g.position.y > 2); }
  flames([x, y, z, len, across], node) { // len: a long fire that runs along z (across: along x), seen from both sides
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const n = len ? 26 : 11, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([(i / (n - 1) - 0.5) * (len || 0.9), (i * 7 % 3 - 1) * 0.06, 0.34 + (i * 5 % 4) * 0.07, i * 1.7], i * 4); g.setAttribute('i', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.uT }, vertexShader: 'attribute vec4 i; varying vec2 u; varying float s; void main(){ u = uv; s = i.w; vec4 c = modelViewMatrix * vec4(i.x, 0.0, i.y, 1.0); vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; c.xyz += vec3(position.x * i.z * 0.62, 0.0, 0.0) + up * position.y * i.z * 1.25; gl_Position = projectionMatrix * c; }',
      fragmentShader: 'uniform float t; varying vec2 u; varying float s; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main(){ vec2 p = u; float d = n(vec2(p.x * 3.0 + s * 9.0, p.y * 3.0 - t * 2.6)) - 0.5, e = n(vec2(p.x * 7.0 + s, p.y * 6.0 - t * 4.2)) - 0.5; p.x += (d * 0.55 + e * 0.2) * p.y; float w = 0.42 * pow(1.0 - p.y, 0.75) * smoothstep(0.0, 0.12, p.y + 0.06), f = smoothstep(w, w * 0.25, abs(p.x - 0.5)) * smoothstep(1.0, 0.55, p.y + d * 0.5); gl_FragColor = vec4(mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.72, 0.28), f) * f * 1.7, 1.0); }' })); this.fires.push(o); if (len && !across) o.rotation.y = Math.PI / 2;
    o.position.set(x, y, z); o.frustumCulled = false; o.renderOrder = 5; this.nodes[node].add(o);
  }
  floor(o, part) {
    const hall = part === 'hall', L = this.plan.light[part]; if (hall) this.rt = new THREE.WebGLRenderTarget(512, 512, { samples: PHONE ? 0 : 4, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); if (hall) { this.rm = new THREE.Matrix4(); this.eye = new THREE.PerspectiveCamera(); this.eye.layers.enable(3); this.uMetal = { value: lin(LOOK.metal) }; this.uOn = { value: 1 }; } const U = { ...this.uB, uG: this.uG, uC: hall ? this.uCars : { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uP: { value: null }, uN: { value: noiseTex() }, uR: { value: this.rt.texture }, uM: { value: this.rm }, uOn: this.uOn, uL: { value: this.pics[part + '_main'].t }, uD: { value: this.pics[part + '_led'].t }, uLr: { value: L.main }, uDr: { value: L.led }, uLed: this.uLed, uTone: hall ? this.uTone : this.uTone2, uTint: { value: new THREE.Color(1, 1, 1) }, uK: { value: new THREE.Vector4(3.4, 2.4, 0.13, 0) }, uMetal: this.uMetal }; if (hall) this.floorU = U; else this.floorU2 = U;
    const m = new THREE.ShaderMaterial({ defines: hall ? { HALL: 1 } : {}, uniforms: U, vertexShader: 'uniform mat4 uM; attribute vec2 uv1; varying vec2 vL; varying vec3 w; varying vec4 r; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; vL = uv1; r = uM * p; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D uP, uN, uR, uL, uD; uniform vec4 uC[6], uK; uniform float uOn, uLr, uDr; uniform vec3 uG, uLed, uTone, uTint, uMetal; ${BEAM} varying vec2 vL; varying vec3 w; varying vec4 r;
      float sdB(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); } float h1(vec2 i){ return fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5); }
      void main(){ vec3 p = w - uG, v = normalize(cameraPosition - w); vec2 x = p.xz; float R = length(x), c = v.y, aa = length(fwidth(x)), joint = 0.0, sh = 1.0; vec3 a; float k = uK.x, s = uK.y; vec2 dx = dFdx(x) / k, dy = dFdy(x) / k;
        if (uK.w < 0.5 || uK.w > 1.5 && uK.w < 2.5) { vec2 q = x / s + 0.5, id = floor(q), f = fract(q) - 0.5; float h = h1(id); vec2 tu = h < 0.25 ? f : h < 0.5 ? vec2(-f.y, f.x) : h < 0.75 ? -f : vec2(f.y, -f.x); a = textureGrad(uP, tu * s / k + vec2(h * 7.3, h * 3.1), dx, dy).rgb; joint = (1.0 - smoothstep(0.0012, 0.0030 + aa, (0.5 - max(abs(f.x), abs(f.y))) * s)) * mix(1.0, 0.0022 / (0.0022 + aa), 0.8); if (uK.w > 1.5 && mod(id.x + id.y, 2.0) > 0.5) a = vec3(0.030) + 0.05 * pow(a, vec3(3.0)) * 0.6; }
        else if (uK.w < 1.5) { // herringbone: blocks one wide and five long, laid in steps
          vec2 q = mat2(0.7071, 0.7071, -0.7071, 0.7071) * x / s; const float N = 5.0; vec2 i = floor(q); float m = mod(i.x - i.y, 2.0 * N); vec2 o, id; bool up = m >= N; if (!up) { id = vec2(i.x - m, i.y); o = vec2(q.x - id.x, q.y - id.y); } else { float n = m - N; id = vec2(i.x, i.y - (2.0 * N - 1.0 - m)); o = vec2(q.y - id.y, 1.0 - (q.x - id.x)); }
          float h = h1(id + (up ? 31.7 : 0.0)); vec2 tu = vec2(o.y, o.x) * s / k + vec2(h * 5.7, h1(id * 1.7) * 9.0); a = textureGrad(uP, tu, dx, dy).rgb * (0.80 + 0.40 * h1(id + 4.4)); float e = min(min(o.y, 1.0 - o.y), min(o.x, N - o.x)) * s; joint = (1.0 - smoothstep(0.0012, 0.003 + aa, e)) * 0.7; }
        else { a = textureGrad(uP, x / k, dx, dy).rgb; a = mix(vec3(dot(a, vec3(0.333))), a, 0.4) * 1.35; }
        a *= uTint; float brass = 0.0, led = 0.0;
        #ifdef HALL
        if (R < 3.42 && uK.w < 2.5) { a = textureGrad(uP, x / (k * 1.5) + 0.31, dx / 1.5, dy / 1.5).rgb * uTint; if (uK.w < 1.5 && uK.w > 0.5) a *= 0.8; joint = 0.0; }
        brass = 1.0 - smoothstep(0.030, 0.030 + aa, abs(R - 3.45)); brass = max(brass, (1.0 - smoothstep(0.014, 0.014 + aa, abs(abs(x.x) - 9.1))) * step(-6.0, 6.0 - abs(x.y) * 0.0)); led = 1.0 - smoothstep(0.012, 0.012 + aa, abs(R - 3.53));
        #endif
        vec4 n0 = texture2D(uN, x / 5.0), n1 = texture2D(uN, x / 0.9); float o = 1.0; for (int i = 0; i < 6; i++) { vec4 b = uC[i]; if (b.z < 0.1) continue; float cd = sdB(x - b.xy, b.zw - 0.25) - 0.25; o *= (1.0 - 0.95 * smoothstep(0.38, -0.30, cd)) * (1.0 - 0.42 * smoothstep(1.6, 0.0, cd)); }
        vec3 e = (texture2D(uL, vL).rgb * uLr * uTone + uLed * texture2D(uD, vL).r * uDr) * o * steps(p) + beam(p, vec3(0.0, 1.0, 0.0)), col = a * e * (1.0 - joint * 0.8);
        vec2 u = r.xy / r.w + (vec2(n0.g, n0.b) - 0.5) * 0.003; float lod = 0.2 + 1.3 * n0.g * n1.g + uK.w * 0.0; if (uK.w > 0.5 && uK.w < 1.5) lod += 1.6; vec3 m = textureLod(uR, u, lod).rgb * 0.74 + textureLod(uR, u, lod + 3.0).rgb * 0.26; m = all(lessThan(m, vec3(900.0))) ? min(m, vec3(9.0)) : vec3(0.0); if (uOn < 0.5) m = e * 0.25;
        float F = uK.z + (1.0 - uK.z) * pow(1.0 - c, 4.4); F *= (1.0 - joint * 0.7) * (0.88 + 0.12 * n0.g); col += m * F; col = mix(col, uMetal * (m * 0.72 + e * 0.3), brass);
        #ifdef HALL
        col += uLed * (led * 3.0 + 0.10 * exp(-abs(R - 3.53) * 9.0));
        #endif
        gl_FragColor = vec4(col, 1.0); }` });
    const f = new THREE.Mesh(o.geometry, m); f.userData.level = hall ? 0 : 1; this.floors.push(f); this.group.add(f);
  }
  // ---------- the look the player chose ----------
  setLook(l) {
    this.look = { ...LOOK, ...l }; const L = this.look; if (!this.ready) return;
    [[this.floorU, L.floor, L.floorC], [this.floorU2, L.floor2, L.floor2C]].forEach(([U, id, tint]) => { if (!U) return; const F = FLOORS[id] || FLOORS.nero; U.want = F.pic; this.pic('tex/' + F.pic).then((t) => { if (U.want !== F.pic) return; U.uP.value = t; U.uK.value.set(F.k, F.s, F.f, F.pat); U.uTint.value.set(tint); this.stale = 1; }).catch(() => {}); });
    for (const zone of ['hall', 'lift', 'doors', ...(this.suite ? ['suiteL', 'suiteR'] : []), ...(this.top ? ['roof'] : [])]) {
      const part = zone.slice(0, 5) === 'suite' ? 'suite' : zone === 'doors' ? 'lift' : zone, wall = (id, w, c) => { const W = WALLS[w] || WALLS.travertine, m = this.surface(id, part, zone); this.span(m, 'map', w, W.k); this.span(m, 'normalMap', W.n ? w + '_n' : null, W.k, 1); m.roughness = W.r; m.color.set(c); }; wall('wallA', L.stone, L.stoneC); wall('wallB', L.bays, L.baysC); if (zone === 'roof') continue;
      const wd = this.surface('wood', part, zone); this.span(wd, 'map', L.wood === 'plain' ? 'concrete' : L.wood, 2); wd.color.set(L.woodC); if (L.wood === 'plain') wd.color.multiplyScalar(1.4); const S = (n, c) => this.mats[zone + '|' + n]?.color.set(c); S('ceil', L.ceil); if (part === 'suite') this.mats[zone + '|ceil']?.color.lerp(_k.set('#9a968f'), 0.4); /* the light in the coves needs something to fall on */ S('brass', L.metal); S('sofa', L.sofa); S('cord', L.sofa); this.mats[zone + '|cord']?.color.multiplyScalar(0.72); S('rug', L.rug); S('pillow', L.pillow); S('mid_century_lounge_chair', L.chairs); S('sofa_02', L.leather); this.mats[zone + '|lamp']?.color.set(L.light).multiply(_k.set('#fff0dd')).multiplyScalar(6);
    }
    this.uMetal.value.set(L.metal); const led = this.uLed.value.set(L.led), top = Math.max(led.r, led.g, led.b, 0.01); led.multiplyScalar(0.9 / top); this.ledM?.color.copy(led).multiplyScalar(3.6); this.uTone.value.set(L.light); this.uTone2.value.set(L.light).multiply(_k.setRGB(0.90, 1.0, 1.17)).lerp(_k.copy(led).multiplyScalar(1.5), L.mood || 0); /* many small warm lamps upstairs would otherwise add up to orange */ _k.set(L.ceil); this.uTone2.value.multiplyScalar(Math.min(3, Math.max(1, (0.5 / Math.max(0.03, _k.g)) ** 0.42))); /* dark rooms get more light */ this.stale = 1;
  }
  // ---------- the other cars ----------
  park(ids, custom) { // ids: five cars for the garage and three for the roof; each comes as its light copy first, then in full. The roof is filled when you are up there
    this.ids = ids; const B = [...this.bays, ...(this.plan?.roof?.marks.cars || [])]; for (let i = 0; i < 8; i++) {
      if (i > 4 && (!B[i] || !this.top || this.level < 2)) continue; const top = i > 4;
      const s = (this.side[i] ||= { mesh: null, id: null, key: '' }), c = CARS.find((q) => q.id === ids[i]), key = c ? c.id + JSON.stringify(custom(c)) : ''; if (s.key === key) continue; s.key = key; s.id = c?.id || null; s.top = top; this.drop(s); if (top) this.shade(i - 5, null); else this.uCars.value[i + 1].set(0, 0, 0, 0); if (!c) continue;
      const put = (full) => { if (s.key !== key) return; const m = buildCarMesh(c, custom(c)), [x, z, yaw] = B[i]; this.drop(s); m.position.set(x, (top ? TOP : 0) - c.look.g, z); m.rotation.y = yaw; m.userData.full = full; s.mesh = m; m.visible = this.level === (top ? 2 : 0); this.group.add(m); if (this.carEnv) this.dressCar(m, top ? this.topCarEnv : this.carEnv); s.box = { x, z, yaw, l: c.look.l / 2, w: c.look.w / 2 }; if (top) this.shade(i - 5, s.box); else this.uCars.value[i + 1].set(x, z, c.look.l / 2, c.look.w / 2); };
      loadLite(c).then(() => put(modelReady(c))).catch(() => {});
    }
    this.fetchFull();
  }
  drop(s) { if (!s.mesh) return; this.group.remove(s.mesh); if (!s.mesh.userData.shared) s.mesh.traverse((o) => o.geometry?.dispose()); s.mesh = null; }
  fetchFull() { // the detailed cars, one after the other while the garage is open
    if (this.busy || navigator.connection?.saveData) return; const s = this.side.find((q) => q?.mesh && q.mesh.visible && !q.mesh.userData.full && !q.bad); if (!this.group.visible) return; const ahead = (this.ahead ||= {}), up = s ? null : (this.ids || []).slice(5).map((id) => CARS.find((q) => q.id === id)).find((c) => c && !ahead[c.id] && !modelReady(c)); if (up) { ahead[up.id] = 1; /* the ones on the roof as well, before you get there */ this.busy = 1; loadCarModel(up).catch(() => {}).then(() => { this.busy = 0; setTimeout(() => this.fetchFull(), 250); }); }
    if (!s) return; const c = CARS.find((q) => q.id === s.id), key = s.key; this.busy = 1;
    loadCarModel(c).then(() => { if (s.key === key) { s.key = ''; this.repark?.(); } }).catch(() => (s.bad = 1)).then(() => { this.busy = 0; setTimeout(() => this.fetchFull(), 250); });
  }
  get bays() { return this.plan ? this.plan.marks.bays : [[-12.2, -6.6, 1.5708], [-12.2, 0, 1.5708], [-12.2, 6.6, 1.5708], [12.2, 0, -1.5708], [12.2, 6.6, -1.5708]]; }
  // ---------- pictures of the room for the reflections ----------
  capture() {
    const s = roomScene(), g = this.group, vis = g.visible, lv = this.level, old = [this.env, this.carEnv, this.outEnv, this.envL, this.envR, this.cabEnv, this.topEnv, this.topCarEnv], shoot = (at, r = 0.1) => { g.position.set(-at[0], -at[1], -at[2]); this.uG.value.copy(g.position); g.updateMatrixWorld(true); return even(this.pmrem.fromScene(s, 0, r, 1200)).texture; }; s.fog = this.scene.fog; g.removeFromParent(); s.add(g); g.visible = true; this.uOn.value = 0; if (this.lagoon.U) this.lagoon.U.uOn.value = 0; this.setLevel(0); const cars = this.side.map((q) => q?.mesh).filter(Boolean); cars.forEach((m) => (m.visible = false)); this.dome.position.set(0, 0, 0);
    this.env = shoot(EYE);
    const boxes = new THREE.Group(), sb = (w, h, x, y, z, c, i) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.glow(c, i)); o.position.set(x, y, z); o.lookAt(0, 0, 0); boxes.add(o); }; // light boxes only the cars see, like in a photo studio
    for (const k of [-1, 1]) { sb(9, 1.4, k * 8, 2.4, 0.5, k < 0 ? '#e6eaff' : '#fff0e0', 2.0); sb(1.0, 3.2, k * 5, 1.9, 9.0, '#fff4e8', 2.6); sb(1.0, 3.2, k * 5, 1.9, -9.0, '#ffe6cc', 2.0); } s.add(boxes); this.carEnv = shoot(EYE); boxes.removeFromParent(); boxes.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); });
    this.outEnv = shoot([2, 1.6, -14.5]);
    { const N = Object.entries(this.nodes).filter(([k, o]) => !k.startsWith('cab') && k !== 'room' && o.visible); N.forEach(([, o]) => (o.visible = false)); this.nodes.cab.visible = true; this.cabEnv = shoot([13, 1.35, -11.35], 0.02); N.forEach(([, o]) => (o.visible = true)); }
    if (this.suite) { this.setLevel(1); this.envR = shoot(ROOM.suiteR[6], 0.05); this.envL = shoot(ROOM.suiteL[6], 0.05); }
    if (this.top) { this.setLevel(2); cars.forEach((m) => (m.visible = false)); this.topEnv = shoot([2.5, TOP + 1.6, 0.5], 0.03); this.topCarEnv = shoot([-9.1, TOP + 1.0, 5.2], 0.03); }
    this.uOn.value = 1; g.removeFromParent(); this.scene.add(g); g.position.copy(this.pos); this.uG.value.copy(this.pos); g.visible = vis; this.setLevel(lv); g.updateMatrixWorld(true); this.stale = 0;
    for (const m of this.lit) m.envMap = this.envOf(m.userData.zone) || this.env; for (const o of old) o?.dispose?.(); if (this.car) this.dressCar(this.car); for (const q of this.side) if (q.mesh) this.dressCar(q.mesh, q.top ? this.topCarEnv : this.carEnv);
  }
  dressCar(car, env = this.level && car && car.parent !== this.group ? this.outEnv : this.carEnv) { this.car = car && car.parent !== this.group ? car : this.car; if (!env) return; car?.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.isMeshStandardMaterial) { m.envMap = env; if (!m.defines.LOCAL_PROBE) { m.defines.LOCAL_PROBE = 1; m.needsUpdate = true; } } }); }
  beam(k, x = 0, y = 0, z = 0, dx = 0, dy = 0, dz = 1, yaw = 0) { // headlamps of the car that drives out: at x, y, z towards dx, dy, dz
    const B = this.uB, l = Math.hypot(dx, dy, dz); B.uBp.value.set(x, y, z, k); B.uBd.value.set(dx / l, dy / l, dz / l, 0); const c = this.uCars.value[0], h = c.w; B.uCb.value.set(x - dx / l * h, z - dz / l * h, Math.cos(yaw), Math.sin(yaw)); if (k) { c.x = B.uCb.value.x; c.y = B.uCb.value.y; } else c.x = c.y = 0;
  }
  alone(draw) { const off = []; for (const o of this.scene.children) if (o.visible && o !== this.group && o !== this.car && !o.isLight) { o.visible = false; off.push(o); } draw(); for (const o of off) o.visible = true; } // the city rests while you are at home
  // ---------- every frame ----------
  update(dt, cam) {
    if (!this.ready || !this.group.visible) return; this.t += dt; this.uT.value = this.t % 600; if (this.stale && (this.wait = (this.wait || 0) + dt) > 0.35) { this.wait = 0; this.capture(); }
    this.dome.position.copy(cam.position).sub(this.pos); this.lagoon.update(dt, this.dome.position, innerHeight * Math.min(devicePixelRatio, 2) / Math.tan(cam.fov * Math.PI / 360) / 2); this.water.update(dt); this.view.update(dt, innerHeight * Math.min(devicePixelRatio, 2)); const inside = cam.position.z - this.pos.z < 10.6 && cam.position.z - this.pos.z > -10.5; if (this.tv && this.level) this.tv.offset.x = Math.floor(this.t / 7) % 3 / 3;
    if (this.level !== 1) for (const s of this.side) if (s?.mesh?.visible) { s.mesh.getWorldPosition(_t); carLevel(s.mesh, _t.distanceTo(cam.position) * (this.low ? 2.4 : PHONE ? 1.7 : 1.1)); }
    for (const [i, q] of (this.doors || []).entries()) { q.k += Math.max(-dt / 1.1, Math.min(dt / 0.75, (this.slide === i + 1 ? 1 : 0) - q.k)); q.d.position.x = q.way * q.k * q.k * (3 - 2 * q.k); }
    const D = this.nodes.door, G = this.nodes.gate; { const n = this.nodes; this.liftK += Math.max(-dt / 1.15, Math.min(dt / 1.15, this.lift - this.liftK)); const k = this.liftK, e = k * k * (3 - 2 * k) * 0.79; n.cabL.position.x = -e; n.cabR.position.x = e; const on = this.riding || k > 0.001; if (on !== this.cutOn) { this.cutOn = on; n.cab.visible = on; for (const [o, whole, cut] of this.cuts) o.geometry = on ? cut : whole; } }
    for (const q of this.up3) { const go = q.g === D ? this.door || q.on : q.on, p = q.g.position; p.y += ((go ? 3.15 : 0) - p.y) * Math.min(1, dt * (go ? 1.6 : 1.1)); if (!go && p.y < 0.004) p.y = 0; q.g.scale.y = 1 - 0.61 * p.y / 3.15; } // folding together under the lintel G.position.x += ((this.gate ? 7.7 : 0) - G.position.x) * Math.min(1, dt * 1.3); this.inside = inside;
  }
  flip(v, rm, cam, y) { // sets v to look at the mirrored world under height y, and rm to find its picture again
    cam.updateMatrixWorld(); v.position.copy(cam.position); v.position.y = 2 * y - cam.position.y; cam.getWorldDirection(_d); _d.y *= -1; v.up.set(0, 1, 0).applyQuaternion(cam.quaternion); v.up.y *= -1; v.lookAt(_t.copy(v.position).add(_d)); v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1; // seen in the mirror, left and right change place
    rm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    _p.setFromNormalAndCoplanarPoint(_t.set(0, 1, 0), _g.copy(this.pos).setY(y)).applyMatrix4(v.matrixWorldInverse); const P = v.projectionMatrix, e = P.elements, c = _c.set(_p.normal.x, _p.normal.y, _p.normal.z, _p.constant), q = _q; q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - 0.003; e[14] = c.w; v.projectionMatrixInverse.copy(P).invert();
  }
  still(renderer, cam) { // what the water of the lagoon mirrors: the sky, the city and the green banks, and the house where there is power to spare
    const l = this.lagoon, z = cam.position.z - this.pos.z, on = l.ready && this.group.visible && (this.level > 1 || !this.inside) && z < 12; if (l.U) l.U.uOn.value = on ? 1 : 0; if (!on) return; const sz = renderer.getDrawingBufferSize(_s), k = Math.min(this.low ? 0.25 : PHONE ? 0.34 : 0.5, 800 / Math.max(sz.x, sz.y)), w = Math.max(64, Math.round(sz.x * k)), h = Math.max(64, Math.round(sz.y * k)), N = this.nodes; if (l.rt.width !== w || l.rt.height !== h) l.rt.setSize(w, h);
    const by = cam.position.y - this.pos.y, near = this.level ? this.level > 1 && Math.hypot(cam.position.x - this.pos.x + 13.3, z + 8.5) < 7 && by > TUB.wl : z < -11 && z > -27.5 && by > POOL.wl && by < 4.5; this.flip(l.eye, l.rm, cam, this.pos.y + (near ? (this.level ? TUB.wl : POOL.wl) : l.WL) + 0.01); const off = [l.water, this.water.group, ...this.floors, ...this.fires, ...(this.low || PHONE ? Object.values(N) : [N.outF, N.room, N.suiteL, N.suiteR, N.cab])].filter((o) => o?.visible); off.forEach((o) => (o.visible = false)); const side = this.side.map((s) => s.mesh).filter((m) => m?.visible); side.forEach((m) => (m.visible = false)); const old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(l.rt); renderer.clear(); renderer.render(this.scene, l.eye); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh; [...off, ...side].forEach((o) => (o.visible = true));
  }
  reflect(renderer, cam, man) { // the mirror picture for the floor, seen from under it
    this.still(renderer, cam); this.water.draw(renderer, cam, man); if (!this.ready || !this.group.visible || !this.inside || this.level > 1) return; const v = this.eye, y = this.pos.y + this.y0, sz = renderer.getDrawingBufferSize(_s), k = this.low ? 0.3 : Math.min(0.6, 900 / Math.max(sz.x, sz.y)), w = Math.max(64, Math.round(sz.x * k)), h = Math.max(64, Math.round(sz.y * k)); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    this.flip(v, this.rm, cam, y);
    const off = [...this.floors, this.nodes.outF, ...this.fires, ...(this.low || PHONE ? [this.nodes.outB] : [])].filter((o) => o?.visible); off.forEach((o) => (o.visible = false)); const old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh; off.forEach((o) => (o.visible = true));
  }
  show(car, on, look) { this.want = on; if (on && car) this.car = car; if (on && !this.ready) { this.prepare().catch(() => { this.job = null; }); this.group.visible = false; return; } this.group.visible = on; if (!on && this.level) { this.setLevel(0); this.beam(0); } if (!on || !car) return; if (look) this.uCars.value[0].set(0, 0, look.w / 2, look.l / 2); this.dressCar(car); this.fetchFull(); }
}
function curtains() { // a lit room behind thin curtains, for the windows upstairs
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), b = g.createLinearGradient(0, 0, 0, 256); b.addColorStop(0, '#ffe0b4'); b.addColorStop(0.35, '#e9b77c'); b.addColorStop(1, '#8a5a34'); g.fillStyle = b; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 46; i++) { const x = i * 11.13; if ((i % 23) > 8 && (i % 23) < 14) continue; const q = g.createLinearGradient(x, 0, x + 11, 0); q.addColorStop(0, 'rgba(255,244,226,.05)'); q.addColorStop(0.4, 'rgba(255,240,216,.42)'); q.addColorStop(1, 'rgba(120,80,48,.22)'); g.fillStyle = q; g.fillRect(x, 0, 11.2, 256); }
  for (const x of [128, 384]) { const r = g.createRadialGradient(x, 96, 2, x, 96, 70); r.addColorStop(0, 'rgba(255,250,236,.95)'); r.addColorStop(0.2, 'rgba(255,226,176,.5)'); r.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = r; g.fillRect(x - 70, 20, 140, 150); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const _s = new THREE.Vector2(), _d = new V3(), _t = new V3(), _p = new THREE.Plane(), _c = new THREE.Vector4(), _q = new THREE.Vector4(), _k = new THREE.Color(), _g = new V3();
