// On foot in the city. The car stops, the driver gets out, walks the streets with the same thumbs as at home, and gets back in. Walking, looking and the
// buttons come from walk.js; here is what a street needs instead of a house: ground, walls, cars and people in the way, daylight, and the way in and out.
import * as THREE from 'three';
import { Walk } from './walk.js';
import { Enter, Exit } from './enter.js';
import { Mount } from './mount.js';
import * as Land from './land.js';
const V3 = THREE.Vector3, R = 0.3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), _a = new V3(), _b = new V3(), _n = new V3(), _c = new THREE.Color();
const DIRS = [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71]];
const LAND = { speed: (l, run) => (run ? 4.7 : 1.75) * l, in: null, w: 0, sink: 0, frame() {}, rim() {}, wall() {}, skip: () => false, reset() {} }; // no pool here, and longer ways than at home

export class Stroll extends Walk {
  // x: { scene, camera, el, car, world, env, home (the walk of the house, whose person this is), get spec, get mesh, cars(), folk, fade(on), sound(kind), step(out), flash, person(), onout(), onin() }
  constructor(x) {
    const group = new THREE.Group(), foot = [new V3(), new V3(), new V3()]; group.name = 'Street';
    super({ camera: x.camera, el: x.el, step: x.step, spots: () => [], house: { pos: new V3(), group, y0: 0, up3: [], level: 1, here: { solids: [], seats: [], marks: {} }, uB: { uFt: { value: foot }, uFy: { value: 0 } }, envAt: () => null, roofCars: [], uCars: { value: [] }, clear: (from, to) => this.sight(from, to) } });
    this.x_ = x; this.swim = LAND; this.group = group; this.busy = false; this.body_ = { pos: new V3(0, -99, 0), vel: new V3(), foot: true, speed: 0 }; this.shade = 1; this.zoom = 1.35; this.still = 0;
  }
  get can() { // may one get out here? Only from a car that stands on a street
    const c = this.x_.car, y = c.pos.y; return !this.on && !this.busy && c.speed < 1.2 && c.contacts > 2 && c.up(_a).y > 0.96 && y < Land.height(c.pos.x, c.pos.z, null, y) + 1.3 && !!this.x_.mesh?.userData.shared;
  }
  // ---------- out and in ----------
  frameOf(car) { // the metres of the car as a place in the world: on the road under its middle
    const w = car.wheels[0], g = w.local.y - w.len - w.r; this.ground = g; return new THREE.Matrix4().compose(_a.set(0, g, 0).applyQuaternion(car.q).add(car.pos), car.q, _b.set(1, 1, 1));
  }
  room(F) { // is there space beside the driver's door?
    const w = this.x_.spec.look.w / 2; for (const [x, z] of [[w + 0.45, 0.1], [w + 0.6, -0.7], [w + 0.95, 0.4]]) { _b.set(x, 0.9, z).applyMatrix4(F); let hit = false; this.x_.world.contacts(_b, (n, d) => { if (Math.abs(n.y) < 0.5 && d > 0.05) hit = true; }); if (hit) return false; for (const c of this.others()) if (this.touch(c, _b.x, _b.z, 0.25)) return false; } return true;
  }
  async leaveCar() {
    const X = this.x_; if (!this.can) return; const F = this.frameOf(X.car); if (!this.room(F)) { X.flash('No room to open the door', 1.4, 'Move the car a little'); return; } this.busy = true; let man = null; try { man = await X.person(); } catch { /* no connection */ } this.busy = false; if (!man || !this.can && X.car.speed > 1.2) return;
    this.man = man; X.scene.add(this.group); this.inCar(F); const H = this.house, bike = X.spec.bike; super.start(0, 0, 0); this.eye0 = 1; this.lit = null; this.yaw = this.lookY = 0; this.third = true;
    H.frame = F; H.ground = this.ground; const done = () => this.landed(), snd = (k) => X.sound(k), E = bike ? new Mount(this, X.mesh, X.spec, done, snd, true) : new Exit(this, X.mesh, X.spec, done, snd); if (!E.ok) { this.drop(); return; } E.quick = true; this.act = E; this.near = 'busy'; X.onout(); this.dress(true); if (!bike) for (let i = 0; i < 6; i++) { E.inside(); this.body(0.02); }
  }
  inCar(F) { const G = this.group; F.decompose(G.position, G.quaternion, G.scale); G.updateMatrixWorld(true); G.add(this.man.root); this.riding = true; }
  landed() { // from the metres of the car into those of the city
    const G = this.group, p = _a.set(this.x, 0, this.z).applyMatrix4(G.matrix), d = _b.set(Math.sin(this.face), 0, Math.cos(this.face)).transformDirection(G.matrix); this.x = p.x; this.z = p.z; this.face = Math.atan2(d.x, d.z); G.position.set(0, 0, 0); G.quaternion.identity(); G.updateMatrixWorld(true); this.riding = false; this.y = this.level(this.x, this.z, p.y); this.vx = this.vz = 0; this.lift = this.settle = 0;
    const C = this.camera, l = C.getWorldDirection(_b); this.yaw = this.lookY = Math.atan2(l.x, l.z); this.pitch = this.lookP = clamp(Math.asin(l.y), -0.35, 0.1); this.dist = Math.min(4, Math.hypot(C.position.x - this.x, C.position.z - this.z)); this.trail = 0; this.near = '-'; this.house.frame = null; this.x_.mesh.userData.level = undefined; this.man.play('idle', 0.3);
  }
  board() { // back in
    const X = this.x_, F = this.frameOf(X.car); if (!this.room(F)) { X.flash('Something blocks the door', 1.4); return; } const G = this.group, I = F.clone().invert(), p = _a.set(this.x, this.y, this.z).applyMatrix4(I), d = _b.set(Math.sin(this.face), 0, Math.cos(this.face)).transformDirection(I); this.x = p.x; this.z = p.z; this.y = 0; this.face = Math.atan2(d.x, d.z); this.inCar(F); this.house.frame = F; this.house.ground = this.ground;
    const snd = (k) => X.sound(k), done = () => { E.leave(); this.drop(); }, E = X.spec.bike ? new Mount(this, X.mesh, X.spec, done, snd) : new Enter(this, X.mesh, X.spec, done, snd); if (!E.ok) { this.drop(); return; } E.quick = true; this.act = E; this.near = 'busy';
  }
  stop() { } // Enter calls this when the driver sits; what follows is in drop()
  drop() { // back to driving, at once
    if (!this.on && !this.riding) return; const X = this.x_, D = X.mesh?.userData.door; this.on = false; this.act = null; this.riding = false; this.house.frame = null; this.trail = 0; if (D) D.undo(); const M = this.man; if (M) { M.ik = {}; M.lean = 0; M.look = null; M.hide = false; this.dress(false); M.root.visible = false; X.home.house.group.add(M.root); } this.man = null; this.group.removeFromParent(); this.camera.near = 0.3; this.keys = {}; this.box.classList.remove('on'); this.body_.pos.y = -99; X.onin();
  }
  dress(on) { for (const m of this.man?.parts || []) m.castShadow = on; }
  back() { const X = this.x_, c = X.car; X.fade(true); setTimeout(() => { if (this.on) { const F = this.frameOf(c), p = _a.set(X.spec.look.w / 2 + 1.1, 0, -1.2).applyMatrix4(F), f = c.fw(_b); this.x = p.x; this.z = p.z; this.y = this.level(p.x, p.z, p.y); this.vx = this.vz = 0; this.yaw = this.lookY = this.face = Math.atan2(f.x, f.z) - 0.4; this.out(); } X.fade(false); }, 340); }

  // ---------- what stands in the way ----------
  level(x, z, y = this.y) { return Land.height(x, z, null, y + 1); }
  others() { // everything on wheels nearby: { x, z, h, w, l }
    const X = this.x_, L = []; for (const c of X.cars()) { const p = c.pos || c, x = p.x, z = p.z; if (Math.abs(x - this.wx) > 14 || Math.abs(z - this.wz) > 14) continue; let h = c.y ?? c.h ?? 0; if (c.f) h = Math.atan2(c.f.x, c.f.z); else if (c.fw) { c.fw(_n); h = Math.atan2(_n.x, _n.z); } L.push({ x, z, h, w: (c.spec?.look?.w || 1.84) / 2, l: (c.spec?.look?.l || 4.5) / 2, vx: c.vel?.x || 0, vz: c.vel?.z || 0 }); } return L;
  }
  get wx() { return this.riding ? this.x_.car.pos.x : this.x; }
  get wz() { return this.riding ? this.x_.car.pos.z : this.z; }
  touch(c, x, z, r) { const dx = x - c.x, dz = z - c.z, s = Math.sin(c.h), k = Math.cos(c.h), al = dx * s + dz * k, la = dx * k - dz * s, a = clamp(al, 0.3 - c.l, c.l - 0.3), b = clamp(la, 0.3 - c.w, c.w - 0.3), ea = al - a, eb = la - b, d = Math.hypot(ea, eb), m = r + 0.3; if (d >= m) return null; const k1 = d > 1e-4 ? (m - d) / d : 0, pa = d > 1e-4 ? ea * k1 : 0, pb = d > 1e-4 ? eb * k1 : (la > 0 ? c.w - la : -c.w - la) + Math.sign(la || 1) * r; return [pa * s + pb * k, pa * k - pb * s]; } // how far to step aside
  out() {
    if (this.riding) return; const W = this.x_.world, C = (this.near_ = this.others());
    for (let n = 0; n < 2; n++) {
      for (const [dx, dz] of DIRS) { _b.set(this.x + dx * R, this.y + 0.85, this.z + dz * R); W.contacts(_b, (v, d) => { if (Math.abs(v.y) < 0.5 && d > 0) { const l = Math.hypot(v.x, v.z) || 1; this.x += v.x / l * d; this.z += v.z / l * d; _b.set(this.x + dx * R, this.y + 0.85, this.z + dz * R); } }); }
      for (const c of C) { const p = this.touch(c, this.x, this.z, R); if (p) { this.x += p[0]; this.z += p[1]; } }
    }
    for (const l of this.x_.folk?.live || []) for (const p of l) { if (p.px === undefined) continue; const dx = this.x - p.px, dz = this.z - p.pz, d = Math.hypot(dx, dz); if (d < 0.55 && d > 1e-3) { this.x += dx / d * (0.55 - d) * 0.5; this.z += dz / d * (0.55 - d) * 0.5; } }
    const y = this.level(this.x, this.z); if (Math.abs(y - this.y) > 0.9 && this.was) { this.x = this.was[0]; this.z = this.was[1]; } else { this.y += (y - this.y) * 0.5; this.was = [this.x, this.z]; } // not over an edge
  }
  sight(from, to) { // pulls the camera in front of whatever stands between it and the person
    const W = this.x_.world, d = _a.subVectors(to, from), L = d.length(); if (L < 0.2) return; d.divideScalar(L); let far = L; for (let s = 0.3; s <= L; s += 0.22) { _b.copy(from).addScaledVector(d, s); let hit = _b.y < Land.height(_b.x, _b.z, null, _b.y) + 0.12; if (!hit) W.contacts(_b, (n) => { if (Math.abs(n.y) < 0.5) hit = true; }); if (hit) { far = Math.max(0.3, s - 0.3); break; } } if (far < L) to.copy(from).addScaledVector(d, far);
  }
  clear(p, d, max) { const e = _n.copy(p).addScaledVector(d, max + 0.25).clone(), from = p.clone(); this.sight(from, e); let far = Math.min(max, from.distanceTo(e)); for (const c of this.near_ || []) if (p.y + d.y * far < this.y + 1.35) for (let s = 0.4; s < far; s += 0.2) if (p.y + d.y * s < this.y + 1.35 && this.touch(c, p.x + d.x * s, p.z + d.z * s, -0.05)) { far = Math.max(0.35, s - 0.25); break; } return far; }

  // ---------- every frame ----------
  walkFrame(dt) {
    const X = this.x_; if (!this.on) return; if (this.act?.frame && this.riding) { const was = this.act; super.frame(dt); if (this.act !== was && !this.on) return; } else super.frame(dt); if (!this.on) return;
    const B = this.body_; B.pos.set(this.wx, (this.riding ? X.car.pos.y : this.y + 0.55), this.wz); B.vel.set(this.vx, 0, this.vz); this.pos = B.pos; this.group.updateMatrixWorld(true);
  }
  body(dt) { const M = this.man; this.light(dt); super.body(dt); M.root.visible = true; }
  light(dt) { // the sky from all sides, the sun unless a house stands before it
    const E = this.x_.env, p = E.p, M = this.man, s = E.sun, W = this.x_.world; this.st = (this.st || 0) - dt; if (this.st < 0) { this.st = 0.12; let dark = 0; const h = Math.hypot(s.x, s.z) || 1; for (let q = 1.2; q < 170 && !dark; q *= 1.22) { _b.set(this.wx + s.x / h * q, this.y + 1.3 + s.y / h * q, this.wz + s.z / h * q); for (const b of W.near(_b)) if (_b.x > b.x0 && _b.x < b.x1 && _b.z > b.z0 && _b.z < b.z1 && _b.y < b.h && _b.y > (b.y0 || 0)) { dark = 1; break; } } this.dark = dark; }
    this.shade += ((this.dark ? 0.12 : 1) - this.shade) * (1 - Math.exp(-dt * 7)); const night = p.night || 0, env = this.x_.scene.environment; if (this.lit !== env) { this.lit = env; M.env = null; M.light(env, 0, 0.42 * (p.env || 1) * (night > 0.5 ? 1.5 : 1), { c: '#ffffff', i: 1, d: [s.x, Math.max(0.25, s.y), s.z], s: 0.6 }); }
    M.U.uKc.value.copy(_c.set(night > 0.5 ? '#ffd9b0' : p.sun)).multiplyScalar(night > 0.5 ? 1.5 : p.sunI * 0.26 * this.shade); M.keyK = 0.6 * (night > 0.5 ? 0.6 : this.shade); M.U.uRim.value.set(night > 0.5 ? '#7f9cff' : '#cfe0ff').multiplyScalar(night > 0.5 ? 0.9 : 0.12);
  }
  outside() { return 1; }
  use(i) { const n = this.btns.children.length; super.use(Math.min(i, n - 1)); }
  offer() {
    const X = this.x_, c = X.car.pos, d = Math.hypot(c.x - this.x, c.z - this.z), bike = !!X.spec.bike; let best = null; if (d < 3.6) best = { key: 'in', name: X.spec.name, acts: [[bike ? 'Get on' : 'Get in', () => this.board()]] }; else if (d > 45) best = { key: 'far' + Math.round(d / 10), name: '', info: `Your ${bike ? 'bike' : 'car'} is ${Math.round(d / 10) * 10} m away`, acts: [[bike ? 'Back to the bike' : 'Back to the car', () => this.back()]] };
    const key = best ? best.key : ''; if (key === this.near) return; this.near = key; this.box.classList.toggle('on', !!best); if (!best) return; this.name.textContent = best.name; this.info.textContent = best.info || ''; this.btns.replaceChildren(...best.acts.map(([t, f], i) => { const b = document.createElement('button'); b.textContent = t; if (!i) b.className = 'pri'; b.onclick = f; return b; }));
  }
  seats() { return []; }
}
