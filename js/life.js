// What goes on in the open city: car meets, roadworks and crash scenes that come and go, police chases that tear past, gang racers who cruise
// through their areas and take on anybody, and the small things: pigeons, steam from the street, hydrants. The scenes that stand somewhere follow the clock, so friends find the same ones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as Land from './land.js';
import { CARS, buildCarMesh, syncCarMesh, loadLite, carLevel } from './cars.js';
import { Car } from './physics.js';
import { policeKit, flashKit } from './livery.js';
import { touch } from './collide.js';
import { standIn, dress } from './fleet.js';
import { CAR_COLORS } from './props.js';
import { rng } from './citymats.js';
import { Puffs, softTex } from './effects.js';
import { HOMES } from './estate.js';
import { turfSpots, turfKnown, zones, outline, GANGS } from './turf.js';
import { ZONES, lineOf } from './drift.js';
import { seg } from './streets.js';

import { recoil, showWing } from './crumple.js';
const V3 = THREE.Vector3, PHONE = matchMedia('(pointer:coarse)').matches, B = 100, _a = new V3(), _b = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color(), UP = new V3(0, 1, 0), X1 = new V3(1, 0, 0), ONE = new V3(1, 1, 1), T = { n: new V3(), depth: 0, i: 0, j: 0 };
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), floor = (x, z) => Land.height(x, z) - (Land.at(x, z) ? 0 : 0.05);
export const KIND = {
  meet: { name: 'Car meet', color: '#ff5fd2', text: 'Street racers show their cars. Drift in front of the crowd for credits.' },
  works: { name: 'Roadworks', color: '#ffb02e', text: 'The street is closed to traffic. Nobody minds a few cones.' },
  crash: { name: 'Accident', color: '#ff6a4a', text: 'The police have closed the street.' },
  chase: { name: 'Police chase', color: '#5aa2ff', text: 'Ram the runaway car until it stops, before it gets away.' },
  rival: { name: 'Gang racer', color: '#b6ff3d', text: 'Catch up with them and press RACE. The goal is somewhere in the city, first one there wins.' },
};
// where scenes stand: seven places in the city and one in each district, each with its own rhythm
const STATIONS = [['meet', 0], ['works', 0], ['crash', 0], ['meet', 0], ['works', 0], ['crash', 0], ['meet', 0], ['works', 1], ['crash', 1], ['works', 1]], SLOT = 420;
const SHOW = ['toro', 'fiamma', 'ronin', 'lynx', 'shiden', 'pocket', 'vortex', 'wasp', 'comet', 'brio', 'notte', 'aurora', 'brute', 'argent', 'kurier', 'falke', 'baron', 'kanzler'], PAINTS = ['#e01f2d', '#ff7a00', '#ffd000', '#12b76a', '#0a84ff', '#6d3bff', '#ff2f92', '#f4f4f2', '#1a1c20', '#00b8c4'], MATES = ['Rico', 'Suki', 'Bolt', 'Tess'], RUNAWAY = ['toro', 'fiamma', 'lynx', 'vortex', 'wasp', 'comet', 'brute'], COPS = ['summit', 'outlaw', 'tormenta'];

// a place beside the middle of a street: o metres along it, lat metres to the right of dir
function at(ax, line, o, lat = 0, dir = 1) {
  const f = (u) => { const x = ax ? u : line * B - dir * lat, z = ax ? line * B + dir * lat : u; return Land.at(x, z) ? Land.toLane(x, z) : [x, z]; }, [x, z] = f(o), [x1, z1] = f(o + dir * 2); return { x, z, h: Math.atan2(x1 - x, z1 - z) };
}

// ---------- shapes ----------
const tint = (g, c, lit = 0) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3), e = new Float32Array(n).fill(lit); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('lit', new THREE.BufferAttribute(e, 1)); g.deleteAttribute('uv'); return g; };
const box = (w, h, d, x, y, z, c, lit) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, lit), cyl = (a, b, h, n, x, y, z, c, lit) => tint(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c, lit), join = (l) => mergeGeometries(l);
const SHAPES = {
  cone: () => join([box(0.42, 0.04, 0.42, 0, 0.02, 0, '#15171a'), cyl(0.11, 0.16, 0.2, 14, 0, 0.14, 0, '#ff5a12'), cyl(0.08, 0.11, 0.13, 14, 0, 0.305, 0, '#f4f6f8'), cyl(0.055, 0.08, 0.13, 14, 0, 0.435, 0, '#ff5a12'), cyl(0.035, 0.055, 0.1, 14, 0, 0.55, 0, '#f4f6f8'), cyl(0.025, 0.035, 0.1, 14, 0, 0.65, 0, '#ff5a12')]),
  fence: () => join([...[-0.85, 0.85].flatMap((x) => [box(0.07, 1.0, 0.07, x, 0.5, 0, '#c9ced4'), box(0.12, 0.07, 0.6, x, 0.035, 0, '#23262a')]), ...[0.88, 0.5].flatMap((y) => Array.from({ length: 6 }, (_, i) => box(0.335, 0.22, 0.045, -0.84 + i * 0.335, y, 0.02, i % 2 ? '#f6f7f8' : '#e3261b'))), cyl(0.075, 0.075, 0.16, 12, -0.85, 1.08, 0, '#ffa51f', 1)]),
  sign: () => join([box(0.07, 1.7, 0.07, 0, 0.85, 0, '#aeb4bb'), box(0.9, 0.06, 0.5, 0, 0.03, 0, '#23262a'), tint(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 3).rotateX(Math.PI / 2).translate(0, 1.75, 0.05), '#e3261b'), tint(new THREE.CylinderGeometry(0.44, 0.44, 0.03, 3).rotateX(Math.PI / 2).translate(0, 1.75, 0.062), '#ffd21c'), box(0.07, 0.26, 0.02, 0, 1.8, 0.085, '#111'), box(0.07, 0.07, 0.02, 0, 1.6, 0.085, '#111')]),
  mast: () => join([box(1.5, 0.75, 1.1, 0, 0.62, 0, '#f0b323'), ...[-0.72, 0.72].map((x) => tint(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14).rotateZ(Math.PI / 2).translate(x, 0.3, 0), '#15171a')), box(0.14, 5.2, 0.14, 0, 3.4, 0, '#8d949c'), box(1.9, 0.1, 0.1, 0, 5.95, 0, '#8d949c'), ...[-0.72, -0.24, 0.24, 0.72].map((x) => box(0.42, 0.34, 0.1, x, 5.78, 0.14, '#fff6df', 2))]),
  heap: () => { const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, r = rng(5); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(x * 9 + z * 7) * Math.sin(y * 8 + x * 4) + (r() - 0.5) * 0.035; p.setXYZ(i, x * 1.9 * k, Math.max(0, y * 0.95 * k), z * 1.5 * k); } g.computeVertexNormals(); const t = tint(g, '#6d5b48'), a = t.attributes.color.array; for (let i = 0; i < a.length; i += 9) { const k = 0.75 + r() * 0.5; for (let q = 0; q < 9; q++) a[i + q] *= k; } return t; },
  pit: () => join([box(3.1, 0.02, 8.4, 0, 0.07, 0, '#3b342d'), box(2.6, 0.02, 7.9, 0, 0.082, 0, '#241f1b'), ...[-1, 1].map((s) => box(0.09, 0.12, 8.4, s * 1.55, 0.12, 0, '#c9a14a')), tint(new THREE.CylinderGeometry(0.2, 0.2, 5.4, 14).rotateX(Math.PI / 2).translate(0.35, 0.24, 0.6), '#3f6f9e')]),
  shard: () => tint(new THREE.TetrahedronGeometry(0.1).scale(1, 0.18, 1), '#cfe2ea'),
  hydrant: () => join([cyl(0.17, 0.19, 0.08, 14, 0, 0.04, 0, '#8f1410'), cyl(0.115, 0.125, 0.5, 14, 0, 0.33, 0, '#d8261c'), cyl(0.15, 0.15, 0.05, 14, 0, 0.58, 0, '#b81d15'), tint(new THREE.SphereGeometry(0.125, 14, 8, 0, 6.283, 0, 1.57).translate(0, 0.6, 0), '#d8261c'), cyl(0.035, 0.035, 0.07, 6, 0, 0.75, 0, '#d9dde2'), tint(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10).rotateZ(Math.PI / 2).translate(0, 0.43, 0), '#d9dde2'), tint(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 10).rotateX(Math.PI / 2).translate(0, 0.36, 0.13), '#d9dde2')]),
  grate: () => join([tint(new THREE.CylinderGeometry(0.44, 0.44, 0.012, 24).translate(0, 0.012, 0), '#26282b'), ...[-0.24, -0.12, 0, 0.12, 0.24].map((x) => box(0.05, 0.012, 0.62 - Math.abs(x), x, 0.018, 0, '#0a0b0c'))]),
};
function bird() { // body, head and tail, and two wings that beat in the shader (flap: how far out on the wing)
  const body = tint(new THREE.IcosahedronGeometry(0.085, 1).scale(0.8, 0.85, 1.75).translate(0, 0.13, 0), '#8b93a0'), head = tint(new THREE.IcosahedronGeometry(0.042, 1).translate(0, 0.225, 0.135), '#4d5868'), beak = tint(new THREE.ConeGeometry(0.012, 0.045, 5).rotateX(Math.PI / 2).translate(0, 0.22, 0.19), '#d9a08a'), tail = tint(new THREE.BoxGeometry(0.075, 0.014, 0.13).translate(0, 0.12, -0.2), '#3b424e'), legs = box(0.05, 0.07, 0.012, 0, 0.035, 0.02, '#c8604e'), L = [body, head, beak, tail, legs]; for (const g of L) g.setAttribute('flap', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(), p = [[0.05, 0.06], [0.05, -0.1], [0.2, 0.08], [0.2, -0.09], [0.36, 0.0], [0.33, -0.09]], P = [], F = []; for (const i of [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]) { P.push(s * p[i][0], 0.165, p[i][1]); F.push(s * (p[i][0] - 0.05)); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const t = tint(g, '#a3abb6'); t.setAttribute('flap', new THREE.Float32BufferAttribute(F, 1)); L.push(t); }
  return join(L);
}

// ---------- cars that stand about or drive by themselves ----------
let wall = null; // is a car inside a building? (main.js)
class Body {
  constructor(o) { Object.assign(this, { x: 0, z: 0, h: 0, g: 0, roll: 0, pitch: 0, pos: new V3(), vel: new V3(), f: new V3(0, 0, 1), wy: 0, mass: 1500, hit: 0, rest: true, spin: 0 }, o); this.put(); }
  put() { this.g = floor(this.x, this.z); this.f.set(Math.sin(this.h), 0, Math.cos(this.h)); this.pos.set(this.x, this.g + 0.55, this.z); }
  fw() { return this.f; }
  slide(dt) { // after a knock: it slides, turns and comes to rest
    if (this.rest) return; const v = this.vel; v.multiplyScalar(Math.max(0, 1 - 1.5 * dt)); const l = v.length(), k = Math.max(0, l - 3 * dt); if (l > 0) v.multiplyScalar(k / l); this.wy *= Math.max(0, 1 - 2.2 * dt); this.x += v.x * dt; this.z += v.z * dt; this.h += this.wy * dt; this.put(); if (wall?.(this)) { v.multiplyScalar(-0.3); this.x += v.x * 0.1; this.z += v.z * 0.1; } if (k < 0.05 && Math.abs(this.wy) < 0.03) this.rest = true;
  }
  knock(n, dv, j = 0) { this.rest = false; this.hit ||= 0.001; this.vel.addScaledVector(n, dv); this.vel.y = 0; this.wy += _a.crossVectors(this.f, n).y * (j || 1) * Math.min(3, dv * 0.35); }
  against(car, onHit) { // the player's car, or a friend's
    if (car.pos.distanceToSquared(this.pos) > 30 || !touch(car.pos, this.pos, car.fw(_b), this.f, T, car.spec)) return 0; const rv = _a.subVectors(this.vel, car.vel).dot(T.n); T.n.y *= 0.2; T.n.normalize(); car.pos.addScaledVector(T.n, -T.depth * 0.6); car.p0.addScaledVector(T.n, -T.depth * 0.6); if (rv >= 0) return 0;
    const J = -rv, k = this.mass / (this.mass + car.mass); recoil(car, T.n, J, k, T.i); this.knock(T.n, J * (1 - k) * 0.9, T.j); onHit?.(car, this, J, T.n); return J;
  }
}
// a car that follows a line through the streets, slows down for corners, slides through them and goes round the traffic
class Runner extends Body {
  drive(line, o = {}) { Object.assign(this, { line, i: 0, u: 0, v: 20, top: 36, lat: 2.4, want: 2.4, home: 2.4, yaw: 0, look: 0, limit: 99, rest: true, on: true, still: false }, o); this.along(); }
  get left() { return this.line.at(-1).d - this.u; }
  along() { const L = this.line; while (this.i < L.length - 2 && L[this.i + 1].d < this.u) this.i++; const a = L[this.i], b = L[Math.min(L.length - 1, this.i + 1)], t = clamp((this.u - a.d) / Math.max(0.01, b.d - a.d), 0, 1), h = a.h + wrap(b.h - a.h) * t; this.dir = h; this.x = a.x + (b.x - a.x) * t - Math.cos(h) * this.lat; this.z = a.z + (b.z - a.z) * t + Math.sin(h) * this.lat; this.h = h + this.yaw; this.put(); if (Land.at(this.x, this.z)) { const s = Math.sin(h) * 1.4, c = Math.cos(h) * 1.4; this.pitch = Math.atan2(floor(this.x + s, this.z + c) - floor(this.x - s, this.z - c), 2.8); } else this.pitch = 0; }
  go(dt, cars, others) {
    if (!this.on) { this.slide(dt); return; } const L = this.line; if (this.still) { this.v = 0; this.along(); return; }
    if ((this.look -= dt) <= 0) { this.look = 0.12; let m = this.top; this.turn = 0; for (let k = this.i; k < L.length - 6 && L[k].d < this.u + 75; k += 2) { const a = wrap(L[k + 5].h - L[k].h) / Math.max(1, L[k + 5].d - L[k].d); if (Math.abs(a) > 0.012) { const v = Math.sqrt(13 / Math.abs(a)), d = Math.max(0, L[k].d - this.u - 4); m = Math.min(m, Math.sqrt(v * v + 2 * 9 * d)); if (L[k].d < this.u + 7 && !this.turn) this.turn = a; } } if (!this.loop) m = Math.min(m, Math.sqrt(2 * 7 * Math.max(0, this.left - 2)) + 1); this.limit = m;
      // who is in the way: go where it is free
      const s = Math.sin(this.dir), c = Math.cos(this.dir), full = []; const add = (x, z, v) => { const dx = x - this.x, dz = z - this.z, al = dx * s + dz * c; if (al < 1 || al > 14 + Math.max(0, this.v - v) * 1.7) return; full.push([this.lat - dx * c + dz * s, al, v]); }; for (const q of cars) if (!q.dead && Math.abs(q.x - this.x) + Math.abs(q.z - this.z) < 100) add(q.x, q.z, (q.v || 0) * (Math.sin(q.y) * s + Math.cos(q.y) * c)); for (const q of others) if (q !== this) add(q.pos.x, q.pos.z, q.vel.x * s + q.vel.z * c);
      const base = this.turn ? this.home * 0.4 : this.home; let best = base, bc = 1e9; for (const l of [base, 5.6, 2, -1.8, -5.6]) { let cost = Math.abs(l - this.lat) * 0.25 + Math.abs(l - base) * 0.3; for (const [q, al] of full) if (Math.abs(q - l) < 2.35) cost += 60 / (al + 4) + 4; if (cost < bc) { bc = cost; best = l; } } this.want = best; for (const [q, al, v] of full) if (Math.abs(q - this.lat) < 1.9) this.limit = Math.min(this.limit, Math.max(3, v + (al - 5.5) * 1.6)); }
    this.v = Math.max(0, this.v + clamp(this.limit - this.v, -14 * dt, (this.v < 20 ? 11 : 7) * dt)); this.u += this.v * dt; const side = clamp(this.want - this.lat, -1, 1) * Math.min(5.5, this.v * 0.3); this.lat += side * dt; const y = clamp((this.turn || 0) * this.v * 1.5 * 0.55, -0.62, 0.62) - Math.atan2(side, Math.max(6, this.v)); this.yaw += (y - this.yaw) * Math.min(1, dt * 5); this.along(); this.vel.set(Math.sin(this.dir) * this.v, 0, Math.cos(this.dir) * this.v); this.spin += this.v * dt / 0.34; if (this.u >= L.at(-1).d - 0.5) this.over = true;
  }
  wreck(n, dv) { this.on = false; this.rest = false; this.knock(n, dv); }
}

export class Life {
  // x: { scene, car, city, streets, folk, skills, fx, glow, kerb, prepare(mesh), get roam, get race, get crew, time(), pay(n), flash, pop, cue, buzz, fade(fn), hit(car, body, v, n), party() }
  constructor(x) {
    this.x = x; wall = (c) => x.streets.wall?.(c); this.on = false; this.t = 0; this.live = new Map(); this.stars = []; this.actors = []; this.loose = []; this.duel = null; this.chase = null; this.racers = []; this.broken = new Set(); this.jets = []; this.flocks = []; this.n = 0; this.seed = Math.floor(Math.random() * 1e6);
  }
  build() { // made when the city is driven for the first time
    if (this.mesh) return; const S = this.x.scene, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }); mat.onBeforeCompile = (sh) => { sh.uniforms.uBlink = this.blink = { value: 0 }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vLit; varying float vPh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit; vPh = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23);'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit; varying float vPh; uniform float uBlink;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vLit > 1.5 ? 1.6 * uFogP.z : vLit * (0.2 + 7.0 * step(0.55, fract(uBlink + vPh))));'); }; mat.customProgramCacheKey = () => 'life';
    this.mesh = {}; const cap = { cone: 60, fence: 24, sign: 6, mast: 3, heap: 3, pit: 3, shard: 60, hydrant: 26, grate: 14 }; for (const k in SHAPES) { const m = (this.mesh[k] = new THREE.InstancedMesh(SHAPES[k](), mat, cap[k])); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = !['pit', 'shard', 'grate'].includes(k); m.receiveShadow = true; S.add(m); }
    const bm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }); bm.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float flap; attribute vec2 beat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float o = abs(flap); transformed.x *= mix(o > 0.0 ? 0.42 : 1.0, 1.0, beat.y); transformed.z -= o * 0.55 * (1.0 - beat.y); transformed.y += o * beat.y * (sin(beat.x) * 0.95 + 0.15) - o * (1.0 - beat.y) * 0.18; }'); }; bm.customProgramCacheKey = () => 'bird';
    const n = PHONE ? 34 : 60, g = bird(); this.beat = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('beat', this.beat); this.birds = new THREE.InstancedMesh(g, bm, n); this.birds.frustumCulled = false; this.birds.count = 0; this.birds.visible = false; S.add(this.birds);
    this.puffs = new Puffs(S, PHONE ? 110 : 220, softTex()); this.puffs.o.visible = false;
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#b6ff3d', transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.ring.visible = false; this.ring.renderOrder = 5; S.add(this.ring);
  }
  get now() { return this.x.time(); }
  open() { this.close(); this.build(); this.on = true; this.t = 0; this.next = 30 + Math.random() * 20; this.nextR = 4; this.nextC = 35 + Math.random() * 30; this.broken.clear(); this.scan = 0; this.last = null; }
  close() {
    this.stopDuel(); for (const e of [...this.live.values()]) this.drop(e); this.endChase(); for (const q of this.racers) this.free(q.b); this.racers.length = 0; this.call = null; this.on = false; this.stars.length = 0; this.jets.length = 0; this.flocks.length = 0; this.loose.length = 0; for (const a of this.actors) { a.used = false; if (a.mesh) a.mesh.visible = false; } if (this.mesh) { for (const k in this.mesh) { this.mesh[k].visible = false; } this.birds.visible = this.puffs.o.visible = this.ring.visible = false; this.puffs.clear(); }
  }

  // ---------- cars ----------
  actor(id, color, cop = false) { // a real car out of the pool; its body arrives a little later
    let a = this.actors.find((q) => !q.used && q.id === id && q.cop === cop && (cop || q.color === color)); if (!a) { a = this.actors.find((q) => !q.used && q.id === id && q.cop === cop); if (a && a.mesh) { this.x.scene.remove(a.mesh); this.actors.splice(this.actors.indexOf(a), 1); a = null; } }
    if (a) { a.used = true; return a; } const spec = CARS.find((c) => c.id === id) || CARS[0]; a = { id, color, cop, spec, used: true, mesh: null, kit: null }; this.actors.push(a);
    const rest = (ms) => new Promise((r) => setTimeout(r, ms)); // one car after the other with pauses between: a chase brings three at once
    this.making = (this.making || Promise.resolve()).then(() => loadLite(spec)).then(() => rest(60)).then(async () => { const c = new Car(spec), m = buildCarMesh(spec, cop ? { color: '#e9edf2', accent: '#0c1220', rims: '#c9ced6', finish: 'gloss', neonOn: false, spoiler: true } : { color, accent: '#101216', rims: '#c9ced6', finish: 'metallic', neon: '#00e5ff', neonOn: false, spoiler: true, tint: 0.85 }); c.pos.set(0, 0, 0); c.q.identity(); for (const w of c.wheels) w.len = w.rest * 0.55; syncCarMesh(m, c); a.up = c.wheels[0].r + c.wheels[0].len - c.wheels[0].local.y; if (cop) { await rest(60); a.kit = policeKit(m, spec, this.x.glow); await rest(60); } m.visible = false; this.x.scene.add(m); await this.x.prepare(m); a.mesh = m; }).catch(() => {}); return a;
  }
  plain(k, color) { // an everyday car
    const key = 'k' + k; let a = this.actors.find((q) => !q.used && q.id === key); if (!a) { const m = new THREE.InstancedMesh(standIn(k, 'full'), this.x.city.mats.prop, 1); dress(m, k, false); m.setColorAt(0, _c.set(color)); m.setMatrixAt(0, _m.identity()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; this.x.scene.add(m); a = { id: key, mesh: m, up: 0, plain: true }; this.actors.push(a); } a.used = true; a.mesh.setColorAt(0, _c.set(color)); a.mesh.instanceColor.needsUpdate = true; return a;
  }
  free(b) { if (!b?.a) return; b.a.used = false; if (b.a.mesh) b.a.mesh.visible = false; }
  show(b, eye, now, k) { const a = b.a, m = a?.mesh; if (!m) return; const d = Math.hypot(b.x - eye.x, b.z - eye.z); m.visible = d < (a.plain ? 420 : 380); if (!m.visible) return; m.position.set(b.x, b.g + (a.up || 0), b.z); m.quaternion.setFromAxisAngle(UP, b.h); if (b.pitch) m.quaternion.multiply(_q.setFromAxisAngle(X1, -b.pitch)); if (b.roll) m.quaternion.multiply(_q.setFromAxisAngle(_a.set(0, 0, 1), b.roll)); if (a.plain) return; showWing(m, b.still ? 0 : b.v); carLevel(m, Math.max(d, PHONE ? 9 : 0)); const W = m.userData.wheels; if (W && b.line) for (let i = 0; i < W.length; i++) if (W[i]) { W[i].spin.rotation.x = b.spin; if (i < 2) W[i].piv.rotation.y = clamp((b.turn || 0) * 3 - b.yaw * 0.8, -0.5, 0.5); } if (a.kit) flashKit(a.kit, now + k * 0.23, !b.off, clamp(0.35 + 0.035 * d, 0.55, 2.6)); }

  // ---------- scenes that stand on a street ----------
  // which scene stands where at this time: the same for everybody
  plan() {
    const now = this.now, S = this.x.streets, out = []; STATIONS.forEach(([kind, far], n) => { const k = Math.floor((now + n * SLOT / STATIONS.length) / SLOT), id = `&${n}.${k}`; let e = (this.known ||= new Map()).get(id); if (!e) { e = this.choose(kind, far, rng(n * 7919 + (k % 100000) * 31 + 7), S); if (e) { e.id = id; e.end = (k + 1) * SLOT - n * SLOT / STATIONS.length; } this.known.set(id, e); if (this.known.size > 60) this.known.delete(this.known.keys().next().value); } if (e && S.free(e.ax, e.line, e.k, true)) out.push(e); });
    // two never stand on the same street
    return out.filter((e, i) => !out.some((q, j) => j < i && Math.hypot(q.x - e.x, q.z - e.z) < 130));
  }
  choose(kind, far, r, S) {
    const T0 = far ? turfSpots().filter((s) => Land.at(s.street.x, s.street.z)) : null; for (let q = 0; q < 60; q++) {
      let ax, line, k; if (far) { const s = T0[Math.floor(r() * T0.length)].street, g = Land.snap(s.x, s.z); if (!g) continue; ax = r() < 0.5 ? g.ax : 1 - g.ax; const [gx, gz] = Land.toGrid(s.x, s.z); line = Math.round((ax ? gz : gx) / B) + Math.round((r() - 0.5) * 6); k = Math.floor((ax ? gx : gz) / B) + Math.round((r() - 0.5) * 6); if (Land.street(ax, line, k) < 2 || Land.street(ax, line, k) > 2) continue; }
      else { ax = r() < 0.5 ? 1 : 0; const z0 = 2; line = Math.round((r() + r() - 1) * 9) + (ax ? z0 : 0); k = Math.round((r() + r() - 1) * 9) + (ax ? 0 : z0); if (Math.abs(line) > 13 || Math.abs(k) > 13) continue; }
      if (!S.free(ax, line, k, true)) continue; const dir = r() < 0.5 ? 1 : -1, p = at(ax, line, k * B + 50, 0, dir); if (far && Land.onCanyon(p.x, p.z, 30) || !this.clear(p, 62)) continue;
      return { kind, ax, line, k, dir, x: p.x, z: p.z, h: p.h, name: kind === 'meet' ? ['Night Owls', 'Chrome Club', 'Low and Loud', 'Redline Social', 'Garage Kings'][Math.floor(r() * 5)] : KIND[kind].name, seed: Math.floor(r() * 1e6) + 1 };
    } return null;
  }
  clear(p, d) { // away from houses, gang races, drift zones and the way into the track
    if (HOMES.some((h) => Math.hypot(h.cx - p.x, h.cz - p.z) < d + 40 || Math.hypot(h.street.x - p.x, h.street.z - p.z) < d) || turfSpots().some((s) => Math.hypot(s.street.x - p.x, s.street.z - p.z) < d)) return false; const R = this.x.roam.road; if (R && [R.in, R.out].some((q) => q && Math.hypot(q.x - p.x, q.z - p.z) < d + 60)) return false;
    this.zones ||= ZONES.filter((z) => !z.road).map(lineOf); return !this.zones.some((l) => l.some((q, i) => i % 5 === 0 && Math.hypot(q.x - p.x, q.z - p.z) < d));
  }
  hold(e, on) { // no traffic and no parked cars there
    const S = this.x.streets, id = seg(e.ax, e.line, e.k), K = this.x.kerb; if (on) { S.hold.add(id); const P = this.x.car.pos; for (const c of S.all || []) if (c.pos && !c.turn && !!c.ax === !!e.ax && c.ln === e.line && Math.floor(c.o / B) === e.k) S.renew(c, P, true); } else S.hold.delete(id);
    if (K?.clear) { if (on) K.clear.push((e.ring = { x: e.x, z: e.z, r: 50 })); else { const i = K.clear.indexOf(e.ring); if (i >= 0) K.clear.splice(i, 1); } K.refresh?.(e.x, e.z, 50); }
  }
  spot(e, s, lat) { return at(e.ax, e.line, e.k * B + 50 + s * e.dir, lat, e.dir); }
  thing(e, k, s, lat, turn = 0, y = 0) { const p = this.spot(e, s, lat); const t = { k, x: p.x, y: floor(p.x, p.z) + y, z: p.z, h: p.h + turn, v: new V3(), w: 0, tilt: 0, ax: 0, fly: false, sc: 1 }; e.things.push(t); return t; }
  person(e, s, lat, face, r, act = 'idle', rgb = null) { if (e.far || !this.x.folk.kit) return; const p = this.spot(e, s, lat), n = this.x.folk.kit.who.length; e.folk.push({ who: Math.floor(r() * n), rgb: rgb || [[1, 1, 1], [0.7, 0.74, 0.8], [1.08, 0.9, 0.84], [0.85, 0.95, 1.1]][Math.floor(r() * 4)], k: 0.95 + r() * 0.1, ph: r(), cx: Math.floor(p.x / B) * B + 50, cz: Math.floor(p.z / B) * B + 50, dx: 0, dz: 0, ln: 0, run: 0, back: 0, face: null, do: act, x: p.x, z: p.z, y: face == null ? p.h + r() * 6.28 : p.h + face }); }
  raise(e) {
    Object.assign(e, { things: [], cars: [], folk: [], far: !!Land.at(e.x, e.z), score: 0, was: null }); this.live.set(e.id, e); this.hold(e, true); const r = rng(e.seed), car = (a, s, lat, turn, o = {}) => { const p = this.spot(e, s, lat); const b = new Body({ a, x: p.x, z: p.z, h: p.h + turn, spec: a.spec, ...o }); e.cars.push(b); return b; };
    const ends = (side) => { for (const s of [-1, 1]) for (const l of side) this.thing(e, 'fence', s * 40, l * s, s > 0 ? 0 : Math.PI); };
    if (e.kind === 'meet') { // two rows of cars, noses to the middle, and people between them
      const n = PHONE ? 7 : 9, ids = SHOW.slice().sort(() => r() - 0.5); for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, s = -24 + Math.floor(i / 2) * (PHONE ? 13 : 12) + (i % 2) * 5, k = side * 7.2; const b = car(this.actor(ids[i % ids.length], PAINTS[Math.floor(r() * PAINTS.length)]), s, k, side > 0 ? Math.PI / 2 - 0.55 + Math.PI * 0 : -Math.PI / 2 + 0.55); b.glow = PAINTS[Math.floor(r() * PAINTS.length)]; }
      for (let i = 0; i < (PHONE ? 18 : 30); i++) { const side = r() < 0.5 ? 1 : -1; this.person(e, -32 + r() * 64, side * (10.4 + r() * 2.2), side * -Math.PI / 2 + (r() - 0.5) * 0.9 + Math.PI, r, r() < 0.4 ? 'look' : 'idle'); }
      for (const s of [-1, 1]) for (const l of [-8.6, 8.6]) this.thing(e, 'cone', s * 37, l);
    } else if (e.kind === 'works') { // one half of the street is dug up, the other half stays open
      this.thing(e, 'pit', 0, 4.6); this.thing(e, 'heap', -11, 5.2, 0.4); this.thing(e, 'mast', 10.5, 6.8, Math.PI + 0.5); this.thing(e, 'sign', -40, 8.2, Math.PI); this.thing(e, 'sign', 36, -8.2, 0); ends([7, 4.6, 2.2]); for (let i = 0; i < 13; i++) this.thing(e, 'cone', -34 + i * 5.6, 1.1 + 0.25 * Math.sin(i * 2)); for (let i = 0; i < 4; i++) this.thing(e, 'fence', -5 + i * 3.4, 2.5, Math.PI / 2);
      car(this.plain(3, '#f0b323'), -19, 5.4, 0.06, { mass: 2600 }); for (const [s, l] of [[4.8, 7], [6.2, 6.1], [-7, 6.8]]) this.person(e, s, l, null, r, r() < 0.5 ? 'look' : 'idle', [1.35, 0.72, 0.24]);
    } else { // two cars that ran into each other, the police and a few people
      const c = () => CAR_COLORS[Math.floor(r() * CAR_COLORS.length)], a = car(this.plain(r() < 0.5 ? 0 : 6, c()), -1.6, 1.2, 0.5, { roll: 0.02 }), b = car(this.plain(r() < 0.5 ? 1 : 5, c()), 2.6, -0.7, 2.35); a.smoke = b.dentN = 1; car(this.actor('summit', '', true), -17, 3.6, -0.5); for (let i = 0; i < 26; i++) this.thing(e, 'shard', -2 + r() * 7, -3 + r() * 6, r() * 6, 0.02).sc = 0.5 + r() * 1.1;
      for (let i = 0; i < 6; i++) { this.thing(e, 'cone', -27 + i * 1.2, -7.4 + i * 2.9); this.thing(e, 'cone', 22 - i * 1.2, -7.4 + i * 2.9); } this.thing(e, 'sign', -31, 7.6, Math.PI); this.person(e, -5.4, 5.6, 0.6, r); this.person(e, -6.1, 6.5, 2.6, r, 'look'); this.person(e, 5.2, -6.6, null, r); for (let i = 0; i < 6; i++) this.person(e, -9 + r() * 20, (r() < 0.5 ? -1 : 1) * (10.8 + r() * 1.6), null, r, 'look');
    }
    for (const t of e.things) if (t.k === 'heap' || t.k === 'mast' || t.k === 'pit') t.fast = true; if (e.folk.length) { (this.x.folk.extra ||= []).push(e.folk); this.x.folk.scan = 0; }
  }
  drop(e) { this.live.delete(e.id); this.hold(e, false); for (const b of e.cars) this.free(b); const X = this.x.folk.extra, i = X ? X.indexOf(e.folk) : -1; if (i >= 0) X.splice(i, 1); this.x.folk.scan = 0; }
  scenes(first) {
    if (!turfKnown()) return; // the scenes keep away from the races of the gangs
    const P = this.x.car.pos, L = (this.list = this.plan()); for (const e of L) { if (this.live.has(e.id)) continue; const d = Math.hypot(e.x - P.x, e.z - P.z); if (d < 430 && (d > 175 || first) && this.live.size < 4) this.raise(e); }
    for (const e of [...this.live.values()]) { const d = Math.hypot(e.x - P.x, e.z - P.z), old = !L.includes(e); if (d > 520 || old && d > 260 || !this.x.streets.free(e.ax, e.line, e.k, true) && d > 120) this.drop(e); }
  }
  // cones, fences and the like: they fly off when a car runs into them
  strike(e, dt) {
    const c = this.x.car, P = c.pos; for (const t of e.things) {
      if (t.fly) { if (t.done) continue; t.v.y -= 9.8 * dt; t.x += t.v.x * dt; t.y += t.v.y * dt; t.z += t.v.z * dt; t.tilt += t.w * dt; const g = floor(t.x, t.z); if (t.y < g + 0.1) { t.y = g + 0.1; if (t.v.y < 0) { t.v.y *= -0.3; t.v.x *= 0.72; t.v.z *= 0.72; t.w *= 0.6; } if (t.v.lengthSq() < 0.3) { t.done = true; t.tilt = Math.PI / 2; } } continue; }
      if (t.k === 'shard' || t.k === 'pit' || c.speed < 1.2) continue; const dx = t.x - P.x, dz = t.z - P.z, w = t.k === 'fence' ? 1.7 : t.fast ? 2.4 : 1.35; if (dx * dx + dz * dz > 14 || Math.abs(t.y - P.y) > 2.4) continue; c.fw(_a); const al = dx * _a.x + dz * _a.z, la = Math.abs(dx * _a.z - dz * _a.x); if (Math.abs(al) > 2.6 || la > w) continue;
      if (t.fast) { if (t.k === 'heap') { if (c.speed > 3) { c.vel.multiplyScalar(Math.max(0, 1 - 2.5 * dt)); } continue; } const n = _b.set(dx, 0, dz).normalize(), v = c.vel.dot(n); if (v > 0) { c.vel.addScaledVector(n, -v * 1.2); this.x.hit(c, null, v, n); } continue; }
      t.fly = true; t.v.copy(c.vel).multiplyScalar(0.75 + Math.random() * 0.35); t.v.y = 1.5 + c.speed * 0.13; t.v.x += (Math.random() - 0.5) * 4; t.v.z += (Math.random() - 0.5) * 4; t.w = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 7); if (t.k === 'fence') c.vel.multiplyScalar(0.985); this.x.cue([t.k === 'fence' ? 170 : 320], 0.05, 0.09); this.smashed = (this.smashed || 0) + 1; this.x.skills.add(t.k === 'fence' ? 'Barrier' : 'Cone', t.k === 'fence' ? 40 : 20, 0.1);
    }
  }
  near(e, dt) { // what happens to somebody who is there
    const P = this.x.car.pos, d = Math.hypot(e.x - P.x, e.z - P.z), cars = this.x.race.crew ? [this.x.car, ...this.x.mates()] : [this.x.car]; if (d < 80) { for (const b of e.cars) { b.slide(dt); for (const c of cars) b.against(c, this.x.hit); } this.strike(e, dt); }
    if (e.kind === 'crash') { for (const b of e.cars) if (b.smoke && d < 260 && (e.puff = (e.puff || 0) - dt) < 0) { e.puff = 0.16; this.puffs.emit(_a.set(b.x + b.f.x * 1.7, b.g + 1.0, b.z + b.f.z * 1.7), _b.set(0.5 + Math.random() * 0.4, 1.3, 0.2), { life: 3.6, s0: 0.5, s1: 3.4, a: 0.22, c: [0.55, 0.55, 0.58], drag: 0.3 }); } }
    if (e.kind === 'meet') { const s = this.x.skills.s, v = s.driftTotal; if (d < 52) { if (!e.told) { e.told = true; this.x.flash(e.name, 1.8, 'Drift for the crowd'); } if (e.was != null && v > e.was && !e.won) { e.score += v - e.was; if (e.score >= 1500) { e.won = true; this.x.pay(900, 'The crowd loves it', `${e.name}: +900 credits`); this.x.party(); } } } e.was = v; e.close = d < 52; }
  }

  // ---------- a police chase ----------
  line(from, to) { const l = Land.wayTo(from, to, this.x.streets.bar, { R: 18 }); return l && l.length > 30 ? l : null; }
  ahead(d, side = 0) { const c = this.x.car, v = c.speed > 5 ? _a.copy(c.vel).normalize() : c.fw(_a); return { x: c.pos.x + v.x * d + v.z * side, z: c.pos.z + v.z * d - v.x * side, h: Math.atan2(v.x, v.z) }; }
  startChase() {
    const P = this.x.car.pos, s = Math.random() < 0.5 ? 1 : -1, from = this.ahead(430, s * 260), via = this.ahead(210), to = this.ahead(1300, -s * 300); from.h = Math.atan2(via.x - from.x, via.z - from.z); const a = this.line(from, via); if (!a) return false; const e = a.at(-1), b = this.line({ x: e.x, z: e.z, h: e.h }, { ...to, h: null }); if (!b) return false; const l = a.concat(b.slice(1).map((q) => ({ ...q, d: q.d + e.d }))); if (l.at(-1).d < 500 || Math.hypot(l[0].x - P.x, l[0].z - P.z) < 170) return false;
    const mk = (act, u, o) => { const r = new Runner({ a: act, spec: act.spec }); r.drive(l, { u, loop: true, ...o }); return r; }, C = (this.chase = { t: 0, line: l, hurt: 0, run: null, cops: [], id: '&chase', touch: 0 }); C.run = mk(this.actor(RUNAWAY[Math.floor(Math.random() * RUNAWAY.length)], PAINTS[Math.floor(Math.random() * 8)]), 48, { top: 35, home: 2.2 }); C.cops = [0, 1].map((i) => mk(this.actor(COPS[i], '', true), 26 - i * 13, { top: 36, home: i ? 4.6 : 0.6 })); this.x.pop('Police chase', 'close by'); return true;
  }
  endChase() { const C = this.chase; if (!C) return; this.chase = null; for (const b of [C.run, ...C.cops]) this.free(b); }
  runChase(dt) {
    const C = this.chase, R = C.run, P = this.x.car.pos, S = this.x.streets, all = [R, ...C.cops], d = Math.hypot(R.x - P.x, R.z - P.z); C.t += dt; C.d = d; if ((C.gone = d > 620 ? (C.gone || 0) + dt : 0) > 2 || C.t > 260) { if (C.joined && !C.out) this.x.flash('They got away', 1.4); this.endChase(); return; }
    if (!C.out && R.left < 260) { const e = C.line.at(-1), q = this.ahead(900, (Math.random() - 0.5) * 900), n = this.line({ x: e.x, z: e.z, h: e.h }, { x: e.x + (q.x - P.x), z: e.z + (q.z - P.z), h: null }); if (n) for (const p of n.slice(1)) C.line.push({ ...p, d: p.d + e.d }); else if (R.left < 20) { this.endChase(); return; } }
    R.top = (d < 90 ? 37 : 31) * (1 - 0.35 * C.hurt); for (let i = 0; i < C.cops.length; i++) { const c = C.cops[i], gap = R.u - c.u - (C.out ? 7 + i * 7 : 11 + i * 9); c.top = C.out ? (gap < 1 ? 0 : 14) : clamp(R.v + gap * 0.5, 12, 41); if (C.out && gap < 2) c.still = true; c.go(dt, S.all, all); } R.go(dt, S.all, all.concat(this.x.car));
    for (const b of all) { if (!b.on && b !== R) continue; for (const c of S.all) { if (c.dead || !c.near || !c.pos || b.pos.distanceToSquared(c.pos) > 24 || !touch(b.pos, c.pos, b.f, c.f, T)) continue; if (!c.hit) { const J = Math.max(3, _a.subVectors(b.vel, c.vel).dot(T.n)); S.toss(c, T.n, J * 0.6 + 1, T.j); b.v *= 0.8; } } }
    if (d < 400) for (const b of all) if (b.on && Math.abs(b.yaw) > 0.2 && b.v > 9 && Math.random() < dt * 26) this.puffs.emit(_a.set(b.x - b.f.x * 1.4, b.g + 0.25, b.z - b.f.z * 1.4), _b.copy(b.vel).multiplyScalar(0.12), { life: 1.5, s0: 0.7, s1: 3.2, a: 0.3, c: [0.85, 0.86, 0.9], drag: 1 });
    if (d < 70 && !C.out && !C.joined) { C.joined = true; this.x.flash('Police chase', 1.8, 'Ram the runaway car to stop it'); }
    if (this.x.race.crew) return; const v = R.against(this.x.car, this.x.hit); C.touch -= dt; if (v > 0 && !C.out) { if (R.on) { R.rest = true; R.vel.set(0, 0, 0); R.wy = 0; R.v *= 0.9; R.lat += clamp((T.n.x * -Math.cos(R.dir) + T.n.z * Math.sin(R.dir)) * v * 0.12, -1.2, 1.2); } if (v > 1.5 && C.touch <= 0) { C.touch = 0.5; C.hurt = Math.min(1, C.hurt + 0.1 + v * 0.022); this.x.buzz(60); if (C.hurt >= 1) { C.out = C.t; R.vel.copy(R.f).multiplyScalar(R.v * 0.8); R.wreck(T.n, v * 0.6 + 2); R.wy = (Math.random() < 0.5 ? -1 : 1) * 2.6; R.smoke = 1; this.x.pay(1500, 'Runaway stopped', 'The police thank you: +1,500 credits'); this.x.skills.add('Runaway stopped', 500, 1); } else this.x.pop('Hit', `${Math.round(C.hurt * 100)}%`); } }
    for (const c of C.cops) if (c.against(this.x.car, this.x.hit) && c.on) { c.rest = true; c.vel.set(0, 0, 0); c.wy = 0; } if (C.out) { if (C.t - C.out > 30 && d > 90) this.endChase(); else if (Math.random() < dt * 6) this.puffs.emit(_a.set(R.x + R.f.x * 1.6, R.g + 0.9, R.z + R.f.z * 1.6), _b.set(0.4, 1.4, 0.2), { life: 3, s0: 0.5, s1: 3, a: 0.28, c: [0.4, 0.4, 0.43], drag: 0.3 }); }
  }

  // ---------- gang racers: they cruise through their areas, and take on whoever asks or whoever they like ----------
  area(x, z) { this.lands ||= zones.map((q) => ({ z: q, p: outline(q) })); const inside = (p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }; return this.lands.find((q) => inside(q.p))?.z || null; }
  street(a) { const n = Land.snap(a.x, a.z, a.h); if (!n || !Land.exists(n.ax, n.line, n.k) || !this.x.streets.free(n.ax, n.line, n.k)) return null; const p = at(n.ax, n.line, n.k * B + 50); return Land.water(p.x, p.z) ? null : p; }
  startRacer() {
    const P = this.x.car.pos, r = Math.random, a = this.ahead(280 + r() * 160, (r() - 0.5) * 420), p = this.street(a); if (!p || Math.hypot(p.x - P.x, p.z - P.z) < 170 || this.racers.some((q) => Math.hypot(q.b.x - p.x, q.b.z - p.z) < 150)) return false;
    const to = this.street(this.ahead(60, (r() - 0.5) * 120)) || this.street(this.ahead(-200)), l = to && this.line({ ...p, h: Math.atan2(P.x - p.x, P.z - p.z) }, { ...to, h: null }); if (!l) return false; const z = this.area(p.x, p.z) || this.area(P.x, P.z), G = z && this.x.turf?.d.me && this.x.turf.mine(z) ? { ...GANGS[z.gang], ...this.x.turf.me, crew: MATES } : GANGS[z ? z.gang : 'voltage'], used = this.racers.map((q) => q.name), name = G.crew.filter((n) => !used.includes(n))[Math.floor(r() * 2)] || G.crew[0];
    const act = this.actor(G.cars[Math.floor(r() * G.cars.length)], G.color), b = new Runner({ a: act, spec: act.spec, x: p.x, z: p.z }); b.drive(l, { u: 1, loop: true, top: 16, home: 2.2, v: 12 }); this.racers.push({ id: '&racer' + ++this.n, b, G, name, t: 0 }); return true;
  }
  bodies() { return [...[...this.live.values()].flatMap((e) => e.cars), ...this.racers.map((q) => q.b), ...(this.chase ? [this.chase.run, ...this.chase.cops] : [])].filter((b) => b.a?.mesh?.visible); } // what a walker bumps into
  runRacers(dt) {
    const P = this.x.car.pos, S = this.x.streets, bs = this.racers.map((q) => q.b); for (const q of [...this.racers]) {
      if (this.duel?.R === q) continue; const b = q.b, d = (q.d = Math.hypot(b.x - P.x, b.z - P.z)); q.t += dt; if (b.on && b.left < 140) { const e = b.line.at(-1), h = e.h + (Math.random() - 0.5) * 3, to = this.street({ x: e.x + Math.sin(h) * 420, z: e.z + Math.cos(h) * 420 }), n = to && this.line({ x: e.x, z: e.z, h: e.h }, { ...to, h: null }); if (n) for (const p of n.slice(1)) b.line.push({ ...p, d: p.d + e.d }); else if (b.left < 20) q.off = true; }
      b.top = this.call?.q === q ? 24 : 16; b.go(dt, S.all, [this.x.car, ...bs]); if (d < 60) { const v = b.against(this.x.car, this.x.hit); if (v > 6) b.wreck(T.n, 0); else if (v && b.on) { b.rest = true; b.hit = 0; b.vel.set(0, 0, 0); b.v *= 0.9; } } if (!b.on && b.rest && (q.stop = (q.stop || 0) + dt) > 4) { if (d > 60) q.off = true; else if (b.line) { b.i = 0; const l = this.line({ x: b.x, z: b.z, h: b.h }, { ...b.line.at(-1), h: null }); if (l) { b.drive(l, { u: 0.5, loop: true, top: 16, home: 2.2, v: 0 }); q.stop = 0; } else q.off = true; } }
      if (d < 45 && !q.told && this.told !== q.name) { q.told = true; this.told = q.name; this.x.pop(q.name, q.G.name); } if (d > 640 || q.off && d > 60) { this.racers.splice(this.racers.indexOf(q), 1); this.free(b); if (this.call?.q === q) this.call = null; } }
    const race = this.x.race, calm = !race.live && !race.zone && !this.duel && !this.quiet; if (this.racers.length < (PHONE ? 2 : 3) && (this.nextR -= dt) <= 0) this.nextR = this.startRacer() ? 9 : 1.5;
    if (this.call) { this.call.t -= dt; if (this.call.t <= 0 || !calm || this.call.q.d > 260) this.call = null; } else if (calm && (this.nextC -= dt) <= 0) { const q = this.racers.filter((o) => o.d < 170 && o.b.on && o.b.a.mesh).sort((a, b) => a.d - b.d)[0]; this.nextC = q ? 80 + Math.random() * 60 : 3; if (q && this.level) { this.call = { q, t: 12 }; this.x.flash(`${q.name} challenges you`, 2.6, `${q.G.name}. Press RACE to take it`); this.x.cue([523, 659, 523], 0.12, 0.14, 0.09); this.x.buzz(60); } }
  }
  get level() { const P = this.x.car.pos; return this.x.car.contacts > 2 && P.y < floor(P.x, P.z) + 2.2 && !this.x.roam.onRoad; } // down on the streets, where a race can start
  get target() { if (this.duel || this.x.race.live || this.x.race.zone || !this.level) return null; if (this.call) return this.call.q; let n = null; for (const q of this.racers) if (q.d < 30 && q.b.on && q.b.a.mesh && (!n || q.d < n.d)) n = q; return n; }
  challenge(R) { // the goal lies about a mile away; both start side by side
    if (!R) return; const S = this.x.streets, r = Math.random, c = this.x.car, v = this.ahead(6); let line = null, goal = null; for (let q = 0; q < 24 && !line; q++) { const a = v.h + (r() - 0.5) * 2.2, d = 900 + r() * 700, p = this.street({ x: v.x + Math.sin(a) * d, z: v.z + Math.cos(a) * d }); if (!p || Math.hypot(p.x - v.x, p.z - v.z) < 600) continue; const l = this.line(v, { x: p.x, z: p.z, h: null }); if (l && l.at(-1).d > 1000 && l.at(-1).d < 2700) { line = l; goal = p; } } if (!line) { this.x.flash('No free road right now', 1.2); return; }
    this.call = null; this.x.fade(() => { if (!this.on || !this.racers.includes(R)) return; const s = line[2]; for (const q of S.all) if (q.pos && Math.hypot(q.x - s.x, q.z - s.z) < 75) S.renew(q, c.pos, true); R.b.hit = 0; R.b.drive(line, { u: s.d, lat: 5.6, want: 5.6, home: 3.6, v: 0, top: 39, loop: true }); this.x.roam.put({ x: s.x, z: s.z, h: s.h, side: 1.6 }); this.x.roam.guide(line.map((p) => ({ ...p }))); this.duel = { R, line, goal, total: line.at(-1).d, t: 0, left: line.at(-1).d }; this.x.start(); this.x.flash(`Race against ${R.name}`, 2.4, 'First through the ring of light wins'); });
  }
  stopDuel(why) { const D = this.duel; if (!D) return; this.duel = null; this.x.roam.guide(null); if (why) this.x.flash(why, 1.4); D.R.b.top = 16; D.R.b.home = 2.2; this.nextC = 90; this.ring.visible = false; }
  runDuel(dt) {
    const D = this.duel, b = D.R.b, c = this.x.car, roam = this.x.roam, g = roam.gps, P = c.pos; D.t += dt; b.go(dt, this.x.streets.all, [c]); if (g) { D.left = g.at(-1).d - g[roam.at].d; D.off = roam.off > 32 ? (D.off || 0) + dt : 0; if (D.off > 0.8 && P.y < floor(P.x, P.z) + 4) { D.off = -1; const l = this.line(this.ahead(4), { x: D.goal.x, z: D.goal.z, h: null }); if (l) roam.guide(l); } } const lead = b.left - D.left; b.top = 41 * clamp(1 - lead / -520, 0.74, 1.32); D.lead = lead;
    const v = b.against(c, this.x.hit); if (v) { b.rest = true; b.hit = 0; b.vel.set(0, 0, 0); b.v *= 0.94; } D.still = c.speed < 2 ? (D.still || 0) + dt : 0;
    if (Math.hypot(P.x - D.goal.x, P.z - D.goal.z) < 13) { this.stopDuel(); c.earn(3000); this.x.pay(1200, 'You win', `${D.R.name} of ${D.R.G.name} is beaten: +1,200 credits`); this.x.skills.add('Street race won', 400, 1); this.x.party(); } else if (b.left < 12) { this.stopDuel(); this.x.flash(`${D.R.name} was first`, 2, 'There is always another race'); } else if (D.still > 9 && D.t > 12) this.stopDuel('Race over');
  }

  // ---------- every step while cruising ----------
  step(dt) {
    if (!this.on) return; const { car, race, streets: S } = this.x, P = car.pos; if (!S.all) return; this.t += dt; if ((this.scan -= dt) <= 0) { this.scenes(this.t < 1); this.scan = 0.6; this.corners(P); }
    for (const e of [...this.live.values()]) this.near(e, dt); if (this.chase) this.runChase(dt); if (this.duel) this.runDuel(dt);
    if (!race.crew) this.runRacers(dt);
    if ((this.zoneT = (this.zoneT || 0) - dt) <= 0 && turfKnown()) { this.zoneT = 1; const z = this.area(P.x, P.z), T = this.x.turf; if (z && z !== this.zone && !race.live && !this.duel) T.mine(z) ? this.x.pop(T.me.name, z.name) : this.x.pop(z.name, GANGS[z.gang].name); this.zone = z || this.zone; } // whose streets these are
    // something new every minute or two
    if (!race.live && !race.zone && !this.duel && !race.crew && !this.quiet && (this.next -= dt) <= 0) this.next = !this.chase && P.y < floor(P.x, P.z) + 3 && this.startChase() ? 110 + Math.random() * 80 : 6;
    this.wet(dt); this.pigeons(dt);
  }
  // the button on the display: { name, go }
  act() { const q = this.on && this.target; return q ? { name: `RACE ${q.name.toUpperCase()}`, hot: !!this.call, go: () => this.challenge(q) } : null; }
  siren() { const C = this.chase; return this.on && C && !(C.out && C.t - C.out > 6) ? clamp(1 - (C.d ?? 999) / 230, 0, 1) * 0.8 : 0; }
  status() { // the read-out at the top of the display
    const D = this.duel; if (D) return { label: D.R.name, value: `${Math.abs(Math.round(D.lead || 0))} m`, sub: D.lead >= 0 ? 'behind you' : 'ahead of you', bar: 1 - D.left / D.total, hot: D.lead < 0 }; const C = this.chase; if (C?.joined && !C.out && C.d < 260) return { label: 'Runaway car', value: `${Math.round(C.d)} m`, sub: 'Ram it to stop it', bar: C.hurt, hot: C.hurt > 0.6 };
    for (const e of this.live.values()) if (e.kind === 'meet' && e.close && !e.won && e.score > 0) return { label: e.name, value: '', sub: 'Drift for the crowd', bar: e.score / 1500 }; return null;
  }
  // for the maps: { id, kind, x, z, name }
  spots() { if (!this.on || !turfKnown()) return []; const l = (this.list ||= this.plan()).map((e) => e); for (const e of this.live.values()) if (!l.includes(e)) l.push(e); const C = this.chase; if (C && !C.out) l.push({ id: C.id, kind: 'chase', x: C.run.x, z: C.run.z, h: C.run.dir, name: KIND.chase.name, moves: true }); for (const q of this.racers) l.push({ id: q.id, kind: 'rival', color: q.G.color, x: q.b.x, z: q.b.z, h: q.b.dir ?? q.b.h, name: q.name, gang: q.G.name, moves: true }); return l; }
  find(id) { const e = this.spots().find((q) => q.id === id) || this.known?.get(id); return e ? { id, e, name: e.name, street: { x: e.x, z: e.z, h: e.h } } : null; }
  before(id) { const e = this.known?.get(id); if (!e) { const f = this.find(id); return f && { ...f.street, x: f.street.x - Math.sin(f.street.h) * 30, z: f.street.z - Math.cos(f.street.h) * 30 }; } const p = this.spot(e, -47, 0); return { x: p.x, z: p.z, h: p.h }; }

  // ---------- the small things ----------
  corners(P) { // hydrants and steaming grates round the player, on the streets of the old city
    const H = [], G = [], i0 = Math.round(P.x / B), j0 = Math.round(P.z / B), pave = this.x.city.pave; for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) { if (Math.abs(i) > 14 || Math.abs(j) > 14) continue; const r = rng((i + 60) * 733 + (j + 60) * 57 + 3); for (const [sx, sz] of [[1, 1], [-1, -1]]) { const x = i * B + sx * 10.9, z = j * B + sz * (23 + r() * 5), k = `${i},${j},${sx}`; if (r() < 0.75 && !this.broken.has(k) && (!pave || pave.free(x, z))) H.push({ x, z, k, h: sx > 0 ? -Math.PI / 2 : Math.PI / 2 }); } const x = i * B + (r() < 0.5 ? 1 : -1) * 3.7, z = j * B + (r() < 0.5 ? 1 : -1) * (17 + r() * 14); if (r() < 0.5 && this.x.streets.free(0, i, z > j * B ? j : j - 1)) G.push({ x, z, d: Math.hypot(x - P.x, z - P.z), t: r() }); }
    this.hyd = H.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, 26); this.vents = G.sort((a, b) => a.d - b.d).slice(0, 14); this.set('hydrant', this.hyd); this.set('grate', this.vents);
  }
  set(k, l) { const m = this.mesh[k]; m.count = Math.min(l.length, m.instanceMatrix.count); for (let i = 0; i < m.count; i++) { const t = l[i]; _q.setFromAxisAngle(UP, t.h || 0); m.setMatrixAt(i, _m.compose(_a.set(t.x, floor(t.x, t.z), t.z), _q, ONE)); } m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  wet(dt) {
    const c = this.x.car, P = c.pos; for (const [n, v] of (this.vents || []).entries()) if (n < (PHONE ? 2 : 4) && v.d < 150 && (v.t -= dt) < 0) { v.t = PHONE ? 0.34 : 0.22; this.puffs.emit(_a.set(v.x, 0.1, v.z), _b.set(0.25 + Math.random() * 0.3, 1.5 + Math.random() * 0.5, 0.1), { life: 3.4, s0: 0.5, s1: 3.6, a: 0.17, c: [0.92, 0.94, 0.98], drag: 0.25 }); }
    if (P.y < 2.5 && c.speed > 3.5) for (const h of this.hyd || []) { const dx = h.x - P.x, dz = h.z - P.z; if (dx * dx + dz * dz > 7) continue; c.fw(_a); if (Math.abs(dx * _a.x + dz * _a.z) > 2.5 || Math.abs(dx * _a.z - dz * _a.x) > 1.2) continue; this.broken.add(h.k); this.jets.push({ x: h.x, z: h.z, t: 16, e: 0 }); c.vel.multiplyScalar(0.94); this.scan = 0; this.x.skills.add('Hydrant', 80, 0.5); this.x.cue([210, 150], 0.09, 0.14, 0.04); this.x.buzz(40); break; }
    for (const j of this.jets) { j.t -= dt; j.e += dt * (PHONE ? 26 : 48) * Math.min(1, j.t / 4); while (j.e > 1) { j.e--; const a = Math.random() * 6.28, q = Math.random() * 1.1, k = Math.min(1, j.t / 5); this.puffs.emit(_a.set(j.x, 0.1, j.z), _b.set(Math.cos(a) * q, (9.5 + Math.random() * 2.2) * k, Math.sin(a) * q), { life: 1.9, s0: 0.22, s1: 1.15, a: 0.42, g: 9.8, c: [0.82, 0.92, 1], drag: 0.12 }); } if (Math.hypot(P.x - j.x, P.z - j.z) < 3 && c.contacts > 2) c.vel.y += 6 * dt; } this.jets = this.jets.filter((j) => j.t > 0);
  }
  pigeons(dt) {
    const c = this.x.car, P = c.pos, F = this.flocks, city = !Land.at(P.x, P.z) && Math.max(Math.abs(P.x), Math.abs(P.z)) < 1350; if (city && F.length < (PHONE ? 2 : 3) && (this.flockT = (this.flockT || 0) - dt) < 0) { this.flockT = 1.2; const v = this.ahead(60 + Math.random() * 90, (Math.random() - 0.5) * 160), i = Math.round(v.x / B), j = Math.round(v.z / B), sx = Math.random() < 0.5 ? 1 : -1, sz = Math.random() < 0.5 ? 1 : -1, road = Math.random() < 0.4, x = i * B + sx * (road ? 5 : 12), z = j * B + sz * (road ? 34 : 12), pave = this.x.city.pave; if (Math.hypot(x - P.x, z - P.z) > 48 && (!pave || pave.free(x, z)) && !F.some((f) => Math.hypot(f.x - x, f.z - z) < 60)) F.push({ x, z, up: 0, b: Array.from({ length: PHONE ? 9 : 14 }, () => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 3.2; return { x: x + Math.cos(a) * r, y: Land.height(x, z) - 0.03, z: z + Math.sin(a) * r, h: Math.random() * 6.28, t: Math.random() * 3, w: Math.random() * 6, a: 0, vx: 0, vy: 0, vz: 0, wait: Math.random() * 0.35 }; }) }); }
    for (const f of F) { const d = Math.hypot(f.x - P.x, f.z - P.z); if (!f.up && (d < 7 + c.speed * 0.42 && c.speed > 2.5 && P.y < 6)) { f.up = 0.001; } if (f.up) f.up += dt;
      for (const b of f.b) { if (f.up > b.wait) { if (!b.a) { const a = Math.atan2(b.x - P.x, b.z - P.z) + (Math.random() - 0.5) * 1.3, s = 5 + Math.random() * 4; b.vx = Math.sin(a) * s; b.vz = Math.cos(a) * s; b.vy = 4.5 + Math.random() * 3; b.w = Math.random() * 6; } b.a = Math.min(1, b.a + dt * 6); b.vy += (2.4 - b.vy) * dt * 0.6; b.vx *= 1 + dt * 0.12; b.vz *= 1 + dt * 0.12; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.h = Math.atan2(b.vx, b.vz); b.w += dt * 34; } else if ((b.t -= dt) < 0) { b.t = 0.5 + Math.random() * 2.6; b.h += (Math.random() - 0.5) * 2.2; b.go = Math.random() < 0.5 ? 0.4 : 0; } else if (b.go > 0) { b.go -= dt; b.x += Math.sin(b.h) * 0.5 * dt; b.z += Math.cos(b.h) * 0.5 * dt; } } }
    this.flocks = F.filter((f) => f.up < 7 && Math.hypot(f.x - P.x, f.z - P.z) < 230);
  }
  // ---------- each picture ----------
  draw(dt, eye, night, h, light) {
    if (!this.on) return; const now = performance.now() / 1000; if (this.blink) this.blink.value = now * 0.9 % 64; let k = 0; const L = { cone: [], fence: [], sign: [], mast: [], heap: [], pit: [], shard: [] }; for (const e of this.live.values()) { for (const b of e.cars) this.show(b, eye, now, k++); for (const t of e.things) L[t.k].push(t); }
    for (const n in L) { const m = this.mesh[n]; m.count = Math.min(L[n].length, m.instanceMatrix.count); m.visible = m.count > 0; for (let i = 0; i < m.count; i++) { const t = L[n][i]; _q.setFromAxisAngle(UP, t.h); if (t.tilt) _q.multiply(_qt.setFromAxisAngle(X1, t.tilt)); m.setMatrixAt(i, _m.compose(_a.set(t.x, t.y, t.z), _q, _b.setScalar(t.sc))); } if (m.visible) m.instanceMatrix.needsUpdate = true; }
    if (this.chase) for (const b of [this.chase.run, ...this.chase.cops]) this.show(b, eye, now, k++); for (const q of this.racers) this.show(q.b, eye, now, k++);
    const D = this.duel, tg = D ? null : this.target, r = this.ring; r.visible = !!(D || tg); if (r.visible) { const p = D ? D.goal : tg.b, s = D ? 9 : 3.1, u = 1 + 0.05 * Math.sin(now * 3); r.position.set(p.x, floor(p.x, p.z) + (D ? 2 : 0.35), p.z); r.scale.set(s * u, D ? 4 : 0.6, s * u); r.material.color.set((D ? D.R : tg).G.color); r.material.opacity = 0.2 + 0.2 * night; }
    const m = this.birds; let n = 0; if (night < 0.98) for (const f of this.flocks) for (const b of f.b) { if (n >= m.instanceMatrix.count) break; _q.setFromAxisAngle(UP, b.h); if (!b.a && b.t < 0.4) _q.multiply(_qt.setFromAxisAngle(X1, 0.55 * Math.abs(Math.sin(b.t * 14)))); m.setMatrixAt(n, _m.compose(_a.set(b.x, b.y, b.z), _q, ONE)); this.beat.setXY(n++, b.w, b.a); } m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = this.beat.needsUpdate = true; }
    this.puffs.m.uniforms.h.value = h / 2; this.puffs.m.uniforms.light.value.copy(light); this.puffs.update(dt);
  }
}
const _qt = new THREE.Quaternion();

// ---------- on the maps ----------
export function mark(g, x, y, r, kind, on, col) {
  const c = col || KIND[kind].color; g.save(); g.translate(x, y); g.fillStyle = on ? '#fff' : '#05080f'; g.beginPath(); g.arc(0, 0, r + 3, 0, 7); g.fill(); g.fillStyle = kind === 'chase' && Math.floor(performance.now() / 280) % 2 ? '#ff4a4a' : c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = '#05080f'; g.lineWidth = r * 0.2; g.lineCap = g.lineJoin = 'round'; const k = r / 10; g.scale(k, k); g.lineWidth = 2;
  if (kind === 'meet') { g.beginPath(); g.moveTo(-6.5, 2.5); g.lineTo(-6.5, 0); g.lineTo(-3.5, -0.8); g.lineTo(-1.6, -3.4); g.lineTo(2.4, -3.4); g.lineTo(4.4, -0.6); g.lineTo(6.5, 0.4); g.lineTo(6.5, 2.5); g.closePath(); g.fill(); for (const o of [-3.6, 3.6]) { g.beginPath(); g.arc(o, 2.8, 1.9, 0, 7); g.fill(); } } else if (kind === 'works') { g.beginPath(); g.moveTo(-1.3, -6); g.lineTo(1.3, -6); g.lineTo(4, 3.6); g.lineTo(-4, 3.6); g.closePath(); g.fill(); g.fillRect(-6, 3.8, 12, 1.9); } else if (kind === 'crash') { g.fillRect(-1.3, -6, 2.6, 7.6); g.beginPath(); g.arc(0, 4.4, 1.7, 0, 7); g.fill(); } else if (kind === 'chase') { g.beginPath(); g.moveTo(0, -6.2); g.lineTo(5.2, -4); g.lineTo(4.6, 2); g.lineTo(0, 6.2); g.lineTo(-4.6, 2); g.lineTo(-5.2, -4); g.closePath(); g.fill(); } else { g.beginPath(); g.moveTo(-4, 6); g.lineTo(-4, -6); g.stroke(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) g.fillRect(-3.4 + i * 3, -6 + j * 2.6, 3, 2.6); } g.restore();
}
