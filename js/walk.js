// On foot at home. A thumb on the left walks (pushed further: runs) and a thumb on the right looks around; the keyboard, the mouse and a gamepad work too.
// Seen from behind the person or through their eyes. The house says where the walls and the seats are (plan.json); what can be done at a place comes from main.js.
import * as THREE from 'three';
// the main light on a person: colour, strength, where it comes from, how dark the shadow it throws on the floor is
const INDOOR = { c: '#ffe9cf', i: 0.95, d: [0.45, 0.85, 0.55], s: 0.5 }, DUSK = { c: '#ffd9bd', i: 0.7, d: [-0.4, 0.85, 0.2], s: 0.42 }, CABIN = { c: '#fff0dd', i: 0.7, d: [0.1, 1, 0.15], s: 0.4 };
const TAU = Math.PI * 2, R = 0.27, EYE = 1.66, near = (a, b) => a - TAU * Math.round((a - b) / TAU), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t), V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _c = new V3(), _q = new THREE.Quaternion();

// Keys on a computer: a key that is let go outside the game never tells us. So all keys count as let go when the game loses the keyboard (also checked
// for every picture, because that message can be missed), when a right-click menu opens, and with the command key, which swallows the others on a Mac.
export const keysLost = () => !document.hasFocus();
export const mayPress = (e) => !e.metaKey && !/^Meta/.test(e.code) && !keysLost();
export function onKeysLost(clear) {
  addEventListener('blur', clear); addEventListener('pagehide', clear); document.addEventListener('visibilitychange', clear); addEventListener('contextmenu', (e) => { if (!e.defaultPrevented) clear(); });
  for (const n of ['keydown', 'keyup']) addEventListener(n, (e) => { if (/^Meta/.test(e.code)) clear(); });
}
export class Walk {
  constructor({ camera, house, el, spots, step }) {
    Object.assign(this, { camera, house, el, spots, step, on: false, x: 0, z: 0, y: 0, yaw: 0, pitch: 0, lookY: 0, lookP: 0, vx: 0, vz: 0, eye: EYE, face: 0, seat: null, keys: {}, near: '', gone: 0, padB: false, third: true, dist: 2.6, man: null, act: null, drink: null, piano: null, swim: null });
    const q = (s) => el.querySelector(s), pad = (this.pad = q('#wpad')), stick = (this.stick = q('#wstick')), knob = stick.firstElementChild; this.name = q('#wName'); this.info = q('#wInfo'); this.btns = q('#wBtns'); this.box = q('#wdo'); this.hint = q('#wHint');
    const T = (this.t = { walk: null, look: null, ox: 0, oy: 0, mx: 0, my: 0, run: 0, lx: 0, ly: 0 });
    const place = (x, y) => { stick.style.left = x + 'px'; stick.style.top = y + 'px'; stick.classList.add('held'); };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (keysLost()) window.focus(); pad.setPointerCapture?.(e.pointerId); // a click back into the game brings the keyboard back
      if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && T.walk === null) { T.walk = e.pointerId; T.ox = clamp(e.clientX, 62, innerWidth); T.oy = clamp(e.clientY, 62, innerHeight - 62); T.mx = T.my = T.run = 0; place(T.ox, T.oy); return; }
      if (T.look === null) { T.look = e.pointerId; T.lx = e.clientX; T.ly = e.clientY; }
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId === T.walk) { let dx = (e.clientX - T.ox) / 46, dy = (e.clientY - T.oy) / 46; const l = Math.hypot(dx, dy); T.run = l > 1.75 ? 1 : l < 1.45 ? 0 : T.run; stick.classList.toggle('run', !!T.run); if (l > 1) { dx /= l; dy /= l; } T.mx = dx; T.my = -dy; const k = T.run ? 52 : 34; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
      else if (e.pointerId === T.look) { if (e.pointerType === 'mouse' && !e.buttons) { T.look = null; return; } const k = 2.3 / Math.max(420, Math.min(innerWidth, innerHeight * 1.4)); this.turn((e.clientX - T.lx) * k * 1.25, (e.clientY - T.ly) * k); T.lx = e.clientX; T.ly = e.clientY; }
    });
    const up = (e) => { if (e.pointerId === T.walk) { T.walk = null; T.mx = T.my = T.run = 0; knob.style.transform = ''; stick.classList.remove('held', 'run'); stick.style.left = stick.style.top = ''; } if (e.pointerId === T.look) T.look = null; };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
    pad.addEventListener('contextmenu', (e) => e.preventDefault()); pad.addEventListener('wheel', (e) => { this.zoom = clamp((this.zoom || 1) + e.deltaY * 0.001, 0.6, 1.6); }, { passive: true });
    addEventListener('keydown', (e) => { if (!this.on || this.held || e.target.matches?.('input,select,textarea') || !mayPress(e)) return; this.keys[e.code] = true; if (/^Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'KeyE' || e.code === 'Enter') this.use(0); if (e.code === 'KeyF') this.use(1); if (e.code === 'KeyV' || e.code === 'KeyC') this.view(); });
    addEventListener('keyup', (e) => (this.keys[e.code] = false)); onKeysLost(() => { this.keys = {}; if (keysLost()) T.look = null; });
  }
  turn(dx, dy) { if (dx || dy) this.trail = 0; this.lookY -= dx; this.lookP = clamp(this.lookP - dy, -1.1, 0.95); }
  view(third = !this.third) { this.third = third; this.onview?.(third); }
  start(x, z, yaw) { this.swim?.reset(); Object.assign(this, { on: true, x, z, y: this.house.y0, vx: 0, vz: 0, seat: null, act: null, eye: EYE, keys: {}, near: '-', pitch: -0.1, lookP: -0.1, yaw, lookY: yaw, face: yaw, dist: 2.6 }); this.hint.classList.remove('off'); this.gone = 0; this.camera.near = 0.08; this.show(); }
  stop() { if (!this.on) return; this.on = false; this.trail = 0; this.piano?.stop(); this.act = null; this.house.door = this.house.slide = 0; for (const q of this.house.up3 || []) q.on = 0; this.house.riding = false; this.house.lift = 0; this.camera.near = 0.3; this.camera.updateProjectionMatrix(); this.show(); }
  move(x, z, yaw) { this.piano?.stop(); this.swim?.reset(); Object.assign(this, { x, z, y: this.house.y0, vx: 0, vz: 0, seat: null, act: null, near: '-', yaw, lookY: yaw, face: yaw, pitch: -0.1, lookP: -0.1 }); if (this.man) { this.man.ik = {}; this.man.lean = 0; this.man.play('idle', 0); } } // to another floor
  put(man) { this.drink?.gone(); if (this.man && this.man !== man) { this.man.dispose(); } this.man = man; if (man) { this.house.group.add(man.root); man.root.position.set(this.x, this.y, this.z); this.show(); } }
  show() { if (this.man) this.man.root.visible = this.on; const F = this.house.uB.uFt.value; if (!this.on) for (const f of F) f.z = 0; }
  use(i) { const b = this.btns.children[i]; if (b && this.on) b.click(); }

  // ---------- sitting ----------
  sit(s) {
    const top = s[1] - 0.44, sn = Math.sin(s[3]), cs = Math.cos(s[3]); this.seat = s; this.near = '-'; this.vx = this.vz = 0; if (!this.third) { this.lookY = near(this.lookY, s[3]); this.lookY = s[3] + (this.lookY - s[3]) * 0.15; this.lookP = -0.04; } this.gone = 0;
    if (!this.man) return; const M = this.man, back = 0.55; this.act = { k: 'to', t: 0, x: s[0] + sn * back, z: s[2] + cs * back, yaw: s[3], x0: this.x, z0: this.z, f0: this.face, top, d: Math.hypot(s[0] + sn * back - this.x, s[2] + cs * back - this.z) }; M.ik = {};
  }
  stand() { const s = this.seat; if (!s) return; this.near = '-'; if (this.man) { if (this.act?.k !== 'sit') return; const a = this.man.play('up', 0.25); a.timeScale = a.getClip().duration / 1.7; this.act = { ...this.act, k: 'up', t: 0 }; return; } this.seat = null; this.x = s[0] + Math.sin(s[3]) * 0.8; this.z = s[2] + Math.cos(s[3]) * 0.8; this.out(); }
  seated(dt) { // walk to the seat, turn round, sit down; later up again
    const A = this.act, M = this.man; A.t += dt;
    if (A.k === 'to') { const T = Math.max(0.35, A.d / 1.5), u = Math.min(1, A.t / T), e = u, dir = Math.atan2(A.x - A.x0, A.z - A.z0); this.x = A.x0 + (A.x - A.x0) * e; this.z = A.z0 + (A.z - A.z0) * e; const goal = u < 0.6 && A.d > 0.5 ? dir : A.yaw; this.face += (near(goal, this.face) - this.face) * Math.min(1, dt * 9); M.go(u < 1 ? A.d / T : 0, dt); if (u >= 1) { M.v = 0; A.k = 'turn'; A.t = 0; } }
    else if (A.k === 'turn') { this.face += (near(A.yaw, this.face) - this.face) * Math.min(1, dt * 11); M.go(0, dt); if (Math.abs(near(A.yaw, this.face) - this.face) < 0.12) { const a = M.play('down', 0.3); a.timeScale = a.getClip().duration / 1.9; A.k = 'down'; A.t = 0; } }
    else if (A.k === 'down') { this.face += (near(A.yaw, this.face) - this.face) * Math.min(1, dt * 11); A.s = ease(clamp((A.t - 0.55) / 0.9, 0, 1)); if (M.done) { M.play('sit', 0.45, Math.random() * 20); A.k = 'sit'; } }
    else if (A.k === 'up') { A.s = 1 - ease(clamp((A.t - 0.35) / 0.8, 0, 1)); if (M.done) { M.play('idle', 0.3); this.act = null; this.seat = null; M.ik = {}; this.near = '-'; const n = this.swim?.then; if (n) { this.swim.then = null; if (n === 'out') this.swim.leave(); else this.sit(n); } } }
    // the recording sat on a chair of its own height: the body goes down to this seat and the feet stay on the floor
    A.s ??= 0; const end = M.sitY ??= this.seatY(); this.lift = (A.top + 0.15 - end) * A.s;
    for (const f of ['footL', 'footR']) { const g = (M.ik[f] ||= { p: new V3(), w: 0 }); g.w = 0; } this.settle = A.s;
  }
  seatY() { const M = this.man, a = M.act.sit, w = a.getEffectiveWeight(), r = M.root.position.y; const t = a.time, clip = a.getClip(), tr = clip.tracks.find((q) => /root|Bip01\.position/.test(q.name)); return tr ? tr.values[1] * 0.01 : 0.5; } // how high the hips sit in the recording

  // ---------- walls ----------
  out() {
    const S = this.solids(), sw = this.swim;
    for (let n = 0; n < 2; n++) {
      for (const q of S) {
        if (sw?.skip(q)) continue; const [a, b, c, d, h] = q;
        if (h === 1 && Math.abs((c + d) / 2 - 10.75) < 0.5 && this.house.gapes?.((a + b) / 2)) continue; const px = clamp(this.x, a, b), pz = clamp(this.z, c, d), dx = this.x - px, dz = this.z - pz, l = Math.hypot(dx, dz); if (l >= R) continue;
        if (l > 1e-5) { this.x = px + dx / l * R; this.z = pz + dz / l * R; } else { const m = [this.x - a, b - this.x, this.z - c, d - this.z], i = m.indexOf(Math.min(...m)); if (i === 0) this.x = a - R; else if (i === 1) this.x = b + R; else if (i === 2) this.z = c - R; else this.z = d + R; }
      }
      for (const c of this.cars()) { const hx = c.z - 0.35, hz = c.w - 0.45, px = clamp(this.x, c.x - hx, c.x + hx), pz = clamp(this.z, c.y - hz, c.y + hz), dx = this.x - px, dz = this.z - pz, l = Math.hypot(dx, dz) || 1, r = R + 0.4; if (l < r) { this.x = px + dx / l * r; this.z = pz + dz / l * r; } } // cars: a box with round corners
    }
    if (!sw?.free?.() && !this.house.shore?.holds(this)) { this.x = clamp(this.x, !this.house.level && Math.abs(this.z) < 10.4 ? -27.2 : -18.6, 18.6); /* on the left the garage goes on */ this.z = clamp(this.z, -25.6, 26.8); } sw?.wall();
  }
  solids() { return this.house.here.solids; }
  cars() { return this.house.level === 1 ? [] : this.house.level ? this.house.roofCars.filter(Boolean) : this.house.uCars.value.filter((c) => c.z > 0.1); }
  clear(p, d, max) { // how far back from p the camera can go along d before something is in the way
    let far = max; const hit = (a, b, c, e, h) => { let t0 = 0, t1 = far; for (const [o, v, lo, hi] of [[p.x, d.x, a, b], [p.y, d.y, -1, h], [p.z, d.z, c, e]]) { if (Math.abs(v) < 1e-6) { if (o < lo || o > hi) return; continue; } let u = (lo - o) / v, w = (hi - o) / v; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return; } if (t0 > 0) far = Math.min(far, t0); };
    const m = 0.16, y = this.y; for (const q of this.solids()) { if (this.swim?.in && this.swim.skip(q)) continue; const [a, b, c, e, h] = q; hit(a - m, b + m, c - m, e + m, y + (h < 1 ? h + 0.45 : h > 1 && h < 2 ? h + 0.1 : 9)); } for (const c of this.cars()) hit(c.x - c.z - m, c.x + c.z + m, c.y - c.w - m, c.y + c.w + m, y + 1.25); if (d.y < 0) far = Math.min(far, Math.max(0.3, (p.y - (this.swim?.in ? this.swim.in.wl + 0.04 : y) - 0.18) / -d.y)); else if (d.y > 0.01 && this.house.level === 1) far = Math.min(far, (3.2 - (p.y - y)) / d.y); return far;
  }

  // ---------- every frame ----------
  frame(dt) {
    if (keysLost()) this.keys = {}; const T = this.t, k = this.keys, gp = navigator.getGamepads?.()[0], dz = (v) => (Math.abs(v) < 0.14 ? 0 : v), M = this.man; let mx = T.mx, my = T.my;
    if (k.KeyW || k.ArrowUp) my += 1; if (k.KeyS || k.ArrowDown) my -= 1; if (k.KeyD) mx += 1; if (k.KeyA) mx -= 1; if (k.ArrowRight) this.lookY -= dt * 2; if (k.ArrowLeft) this.lookY += dt * 2;
    if (gp) { mx += dz(gp.axes[0] || 0); my -= dz(gp.axes[1] || 0); this.turn(dz(gp.axes[2] || 0) * dt * 2.6, dz(gp.axes[3] || 0) * dt * 1.8); const b = gp.buttons[0]?.pressed; if (b && !this.padB) this.use(0); this.padB = b; }
    const l = Math.min(1, Math.hypot(mx, my)), run = T.run || k.ShiftLeft || k.ShiftRight || gp?.buttons[10]?.pressed, max = this.swim?.speed(Math.min(1, Math.hypot(mx, my)), run) || (run ? 3.3 : 1.62); if (Math.hypot(mx, my) > 1) { const q = Math.hypot(mx, my); mx /= q; my /= q; }
    const soft = 1 - Math.exp(-dt * 16); this.yaw += (this.lookY - this.yaw) * soft; this.pitch += (this.lookP - this.pitch) * soft; let want = 0; this.lift = 0; this.settle = 0;
    if (this.act?.frame) this.act.frame(dt); else if (this.seat && this.act) { this.seated(dt); if (l > 0.6 && this.act?.k === 'sit' && this.gone > 0.8) { this.piano?.stop(); this.stand(); } this.gone += dt; }
    else if (this.seat) { if (l > 0.6 && this.gone > 0.5) this.stand(); this.gone += dt; }
    else {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), e = 1 - Math.exp(-dt * (this.swim?.in ? 2.2 : 8)), wx = (s * my - c * mx) * max, wz = (c * my + s * mx) * max; this.vx += (wx - this.vx) * e; this.vz += (wz - this.vz) * e; const ox = this.x, oz = this.z;
      this.x += this.vx * dt; this.z += this.vz * dt; this.out(); const d = Math.hypot(this.x - ox, this.z - oz); want = d / Math.max(dt, 1e-4); if (l > 0.1) { const f = Math.atan2(wx, wz); this.face += (near(f, this.face) - this.face) * (1 - Math.exp(-dt * (this.swim?.w > 0.3 ? 3.2 : 9))); } if (d > 0.001) { this.gone += dt; if (this.gone > 5) this.hint.classList.add('off'); }
      this.follow(dt, l, wx, wz, want, run); if (M) { if (this.swim?.in) this.swim.go(want, dt, l, run); else { M.v = want; M.go(want, dt); } } else { this.walked = (this.walked || 0) + d; if (this.walked > 0.76) { this.walked = 0; this.step?.(this.outside()); } }
    }
    const D = this.house; D.door = 0; for (const q of D.up3 || []) q.on = !D.level && this.z > 0 && (D.keep || this.x > q.a - 1.2 && this.x < q.b + 1.2 && Math.abs(this.z - 10.75) < 2.6) ? 1 : 0; D.slide = D.level || Math.abs(this.z + 10.5) > 2.4 ? 0 : Math.abs(this.x + 4.5) < 2.3 ? 1 : Math.abs(this.x - 7.45) < 2.2 ? 2 : 0; this.onplace?.(D.level ? -1 : D.shore?.out || this.swim?.away ? 2 : this.z < -10.7 ? 1 : 0); const g = 1 - Math.exp(-dt * 5), S = this.seat; if (S && !M) { this.x += (S[0] - this.x) * g; this.z += (S[2] - this.z) * g; }
    this.swim?.frame(dt); this.swim?.rim(dt); this.swim?.lounger?.update(dt, this); this.house.shore?.update(dt, this); this.swim?.view?.(dt, this.t.look === null && !this.keys.ArrowLeft && !this.keys.ArrowRight); if (M) this.body(dt); this.look(dt, g); if (this.act?.fin) return this.act.finish(); if (!this.act?.frame) this.offer(); else if (this.near !== 'busy') { this.near = 'busy'; this.box.classList.remove('on'); }
    this.el.classList.toggle('scene', !!this.act?.frame);
  }
  follow(dt, l, wx, wz, v, run) { // after a second on the way the camera swings round behind you by itself; a finger that looks around takes it over again
    if (!this.third || !this.man || l < 0.1 || this.t.look !== null || this.keys.ArrowLeft || this.keys.ArrowRight) { this.trail = 0; return; } this.trail = Math.min(4, (this.trail || 0) + dt);
    const k = ease(clamp((this.trail - 1) / 0.9, 0, 1)) * Math.min(1, v / 0.7), a = near(Math.atan2(wx, wz) - this.yaw, 0); this.lookY += Math.sin(a) * k * (run ? 1.5 : 0.95) * dt; this.lookP += (-0.1 - this.lookP) * k * (1 - Math.exp(-dt * 0.9)); // coming towards the camera it stays where it is
  }
  outside() { return this.house.riding ? 0 : this.house.level > 1 ? 1 : this.z < -10.6 || this.z > 10.8 ? 1 : 0; }
  body(dt) { // the person, with feet that stay on the floor and a shadow under them
    const M = this.man, r = M.root, F = this.house.uB.uFt.value; r.position.set(this.x, this.y + (this.lift || 0), this.z); r.rotation.y = this.face; this.act?.pose?.(); this.piano?.update(dt); this.drink?.update(dt); M.update(dt); this.swim?.pose?.update(dt);
    if (this.settle > 0 && Math.abs(this.lift) > 0.004) { r.updateMatrixWorld(true); for (const [k, b] of [['footL', 'L_Foot'], ['footR', 'R_Foot']]) { const i = (M.ik[k] ||= { p: new V3(), w: 0 }); M.at(b, i.p); i.p.y -= this.lift; i.w = 1; } M.reach(); M.ik.footL.w = M.ik.footR.w = 0; }
    const P = this.house.pos, a = M.at('L_Foot', _a), b = M.at('R_Foot', _b), on = (p) => clamp(1 - (p.y - P.y - this.y - 0.1) / 0.16, 0, 1); F[0].set(this.x, this.z, 1); F[1].set(a.x - P.x, a.z - P.z, on(a)); F[2].set(b.x - P.x, b.z - P.z, on(b)); this.house.uB.uFy.value = this.y;
    for (const [i, v] of [[1, F[1].z], [2, F[2].z]]) { const was = this['f' + i]; if (v > 0.86 && was < 0.86 && !this.seat && M.v > 0.3) this.step?.(this.outside()); this['f' + i] = v; } // a step sounds when the foot comes down
    const env = this.house.envAt(this.x, this.z); { const H = this.house, out = env === H.outEnv || env === H.topEnv; M.light?.(env, out ? 0.75 : 1, env === H.cabEnv ? 2.3 : out ? 1.5 : 1, out ? DUSK : env === H.cabEnv ? CABIN : INDOOR); } this.drink?.light(env);
  }
  look(dt, g) {
    if (this.act?.view) return this.act.view(this.camera, dt);
    const C = this.camera, P = this.house.pos, M = this.man, S = this.seat, cp = Math.cos(this.pitch), tall = innerHeight > innerWidth, third = this.third && M && !this.act?.eyes; const d = _c.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    this.eye += ((S ? S[1] + 0.22 : EYE) - this.eye) * g; const head = _a.set(this.x, this.y + this.eye + (this.swim?.sink || 0) * 0.55, this.z);
    if (third) {
      this.mid ??= 1.42; this.mid += ((S ? S[1] + 0.12 : 1.42) - this.mid) * g; const sx = -Math.cos(this.yaw), sz = Math.sin(this.yaw), side = tall ? 0.12 : 0.38; head.set(this.x + sx * side, this.y + this.mid + (this.swim?.sink || 0), this.z + sz * side); if (M.root.visible === false) M.root.visible = true;
      const max = (tall ? 3.0 : 2.55) * (this.zoom || 1), can = Math.max(0.35, this.clear(_b.copy(head), _q3.copy(d).negate(), max)); this.dist += (can - this.dist) * (can < this.dist ? 1 - Math.exp(-dt * 22) : 1 - Math.exp(-dt * 3)); C.position.copy(head).addScaledVector(d, -this.dist);
    } else { if (M && this.swim?.float) { M.at('Head', _b).sub(P); head.lerp(_b.set(_b.x, _b.y + 0.12, _b.z), ease(this.swim.pose.w)); } else if (M && this.act?.k && !this.act.eyes) { M.at('Head', _b).sub(P); head.set(_b.x, _b.y + 0.1, _b.z).addScaledVector(d, 0.12); } C.position.copy(head); }
    if (M) M.hide = !third && !this.act?.eyes; C.position.add(P); C.up.set(0, 1, 0); C.lookAt(_b.copy(C.position).add(d)); if (C.view?.enabled) C.clearViewOffset(); C.fov = tall ? 72 : clamp(72 - (C.aspect - 1.3) * 12, 52, 72); C.updateProjectionMatrix();
  }
  offer() { // what can be done here: the closest thing the player looks at
    let best = null, bs = 9; const head = this.third && this.man ? this.face : this.yaw, at = (s, r, w = 1) => { const dx = s.x - this.x, dz = s.z - this.z, d = Math.hypot(dx, dz); if (d > r) return; const a = Math.min(Math.abs(near(Math.atan2(dx, dz) - this.yaw, 0)), Math.abs(near(Math.atan2(dx, dz) - head, 0)) + 0.1); if (a > 1.25 && d > 0.9) return; const v = d / r + a * w; if (v < bs) { bs = v; best = s; } };
    const G = this.drink, glass = G?.held ? [...(G.full > 0.02 ? [['Take a sip', () => { G.drink(); this.near = '-'; }]] : [])] : [];
    if (this.seat) best = !this.act || this.act.k === 'sit' ? { key: 'up' + glass.length, name: '', acts: [...(this.piano?.here(this.seat) && !G?.held && this.act ? [this.piano.on ? ['Stop playing', () => { this.piano.stop(); this.near = '-'; }] : ['Play the piano', () => { this.piano.start(this.house.here.marks.piano); this.near = '-'; }]] : []), ...(this.swim?.in ? [['Get out', () => { this.swim.then = 'out'; this.stand(); }], ['Next seat', () => this.swim.next()]] : [['Stand up', () => { this.piano?.stop(); this.stand(); }]]), ...glass] } : null;
    else { for (const s of this.seats()) at({ x: s[0], z: s[2], key: 'seat', name: '', acts: [['Sit down', () => this.sit(this.free())]] }, 1.75, 1.3); for (const s of this.spots()) at(s, s.r, 0.8); if (G?.held) { if (!best) best = { key: 'glass' + glass.length, name: glass.length ? 'Whisky on ice' : 'Empty glass', info: glass.length ? '' : 'The bar has more', acts: glass }; else if (glass.length && best.acts.length < 2) best = { ...best, acts: [...best.acts, ...glass], key: best.key + 'g' }; } }
    const key = best ? best.key : ''; if (key === this.near) return; this.near = key; this.box.classList.toggle('on', !!best); if (!best) return; this.name.textContent = best.name || ''; this.info.textContent = best.info || ''; this.btns.replaceChildren(...best.acts.map(([t, f], i) => { const b = document.createElement('button'); b.textContent = t; if (!i) b.className = 'pri'; b.onclick = f; return b; }));
  }
  seats() { return this.house.here.seats; }
  free() { let b = null, d = 1e9; for (const q of this.seats()) { const e = Math.hypot(q[0] - this.x, q[2] - this.z); if (e < d) { d = e; b = q; } } return b; } // the closest place on the couch at the moment of sitting down
}
const _q3 = new V3();

// Looking around at the wheel: a thumb across the free part of the screen on the right (or the mouse, held down) turns the camera round the car, or the head
// inside it. A thumb that holds GAS can slide off the button and look too, the gas stays on. Let go, and on the move the view swings back behind the car.
const LOOK = { side: 0.45, off: 14, wait: 1.1, back: 2.6, roll: 3, up: 0.32, down: -1.05, low: 0.35 }; // where a thumb counts, metres per second that count as moving, limits up and down, lowest camera above the middle of the car
export class Look {
  constructor({ canvas, gas, may }) {
    Object.assign(this, { may, id: null, gas: false, x: 0, y: 0, ty: 0, tp: 0, yaw: 0, pitch: 0, idle: 0 });
    canvas.addEventListener('pointerdown', (e) => { if (this.id !== null || !may() || (e.pointerType === 'mouse' ? e.button !== 0 : e.clientX < innerWidth * LOOK.side)) return; this.take(e, false); });
    gas?.addEventListener('pointerdown', (e) => { if (this.id === null && may()) this.take(e, true); });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.id) return; if (!may() || e.pointerType === 'mouse' && !e.buttons) { this.id = null; return; }
      if (this.gas) { const r = gas.getBoundingClientRect(), o = LOOK.off; if (e.clientX > r.left - o && e.clientX < r.right + o && e.clientY > r.top - o && e.clientY < r.bottom + o) return; this.gas = false; this.x = e.clientX; this.y = e.clientY; return; } // still on the button
      const k = 2.3 / Math.max(420, Math.min(innerWidth, innerHeight * 1.4)); this.ty -= (e.clientX - this.x) * k * 1.25; this.tp = clamp(this.tp - (e.clientY - this.y) * k, LOOK.down, LOOK.up); this.x = e.clientX; this.y = e.clientY; this.idle = 0;
    });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (e.pointerId === this.id) this.id = null; }); addEventListener('blur', () => (this.id = null));
  }
  take(e, gas) { this.id = e.pointerId; this.gas = gas; this.x = e.clientX; this.y = e.clientY; }
  stick(x, y, dt) { if (!x && !y || !this.may()) return; this.ty -= x * dt * 2.8; this.tp = clamp(this.tp - y * dt * 1.9, LOOK.down, LOOK.up); this.idle = 0; } // the right stick of a controller, as on foot
  reset() { this.ty = this.tp = this.yaw = this.pitch = 0; }
  get on() { return Math.abs(this.yaw) + Math.abs(this.pitch) > 1e-4; }
  step(dt, speed, most) { // most: how far the head turns (inside the car); none round the car
    if (most) this.ty = clamp(this.ty, -most, most);
    if (this.id !== null && !this.gas) this.idle = 0; else if ((this.idle += dt) > LOOK.wait && speed > LOOK.roll) { const t = near(this.ty, 0); this.yaw += t - this.ty; const k = Math.exp(-dt * LOOK.back); this.ty = t * k; this.tp *= k; if (Math.abs(this.ty) + Math.abs(this.tp) < 0.002) this.ty = this.tp = 0; }
    const k = 1 - Math.exp(-dt * 16); this.yaw += (this.ty - this.yaw) * k; this.pitch += (this.tp - this.pitch) * k; if (!this.ty && !this.tp && Math.abs(this.yaw) + Math.abs(this.pitch) < 1e-3) this.yaw = this.pitch = 0;
  }
  spin(camera, up) { return _q.setFromAxisAngle(up, this.yaw).multiply(_q2.setFromAxisAngle(_a.set(1, 0, 0).applyQuaternion(camera.quaternion), this.pitch)); }
  head(camera) { if (!this.on) return; camera.quaternion.premultiply(this.spin(camera, _b.copy(camera.up).normalize())); camera.updateMatrixWorld(); }
  orbit(camera, mid, up, clear) { // round a point above the car, in front of whatever stands in the way
    if (!this.on) return; const q = this.spin(camera, up); _b.subVectors(camera.position, mid).applyQuaternion(q); camera.quaternion.premultiply(q); const h = _b.dot(up) + 1; if (h < LOOK.low) _b.addScaledVector(up, LOOK.low - h);
    camera.position.copy(mid).add(_b); clear(mid, camera.position); camera.updateMatrixWorld();
  }
}
const _q2 = new THREE.Quaternion();
