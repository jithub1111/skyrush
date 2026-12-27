// A drink at the bar: walk up, take the glass off the counter, sip it, carry it through the rooms, sit down with it, put it back.
// The arm follows the recorded drinking movement; the hand is led to the glass on the counter by inverse kinematics.
import * as THREE from 'three';
const V3 = THREE.Vector3, ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, near = (a, b) => a - Math.PI * 2 * Math.round((a - b) / (Math.PI * 2)), _a = new V3(), _b = new V3();
const lathe = (p, n = 24) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
export class Drink {
  constructor(walk, sound) {
    Object.assign(this, { walk, sound, full: 0, held: false, sip: 0, sips: 0 }); const g = (this.glass = new THREE.Group()), clear = new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.03, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, envMapIntensity: 2.2 }), ice = new THREE.MeshStandardMaterial({ color: '#c8b8a0', roughness: 0.12, transparent: true, opacity: 0.45, fog: false }), amber = new THREE.MeshStandardMaterial({ color: '#c06a14', roughness: 0.05, emissive: '#7a3204', emissiveIntensity: 0.55, fog: false });
    const cup = new THREE.Mesh(lathe([[0, 0], [0.036, 0], [0.0385, 0.004], [0.0405, 0.092], [0.0385, 0.092], [0.0355, 0.012], [0, 0.012]]), clear), w = (this.fill = new THREE.Mesh(lathe([[0, 0], [0.0352, 0], [0.0372, 0.045], [0, 0.045]]), amber)); w.position.y = 0.0125; cup.renderOrder = 6; g.add(w, cup); this.ice = [[0.009, 0.040, 0.008, 0.5], [-0.012, 0.046, -0.007, 1.3]].map(([x, y, z, r]) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.021, 0.021), ice); o.position.set(x, y, z); o.rotation.set(r, r * 2, r); o.renderOrder = 5; g.add(o); return o; }); this.mats = [clear, ice, amber]; g.visible = false;
  }
  level(v) { this.full = v; this.fill.visible = v > 0.02; this.fill.scale.set(1, Math.max(0.02, v), 1); this.ice.forEach((o, i) => (o.position.y = 0.0125 + 0.0105 + Math.max(0, v * 0.045 - 0.008) * (i ? 1 : 0.8))); }
  grip(M) { // where the glass sits in this person's hand: upright between thumb and fingers in the recorded pose
    if (M.grip) return M.grip; const keep = M.all?.map((o) => o.quaternion.clone()); M.pose('hold', 0, 1); M.root.updateMatrixWorld(true); const q = new THREE.Quaternion(), hand = M.b.R_Hand, tip = (n, o) => { const k = Object.keys(M.b).filter((b) => b.startsWith('R_Finger' + n)).sort().pop(); return k ? M.at(k, o) : null; };
    const t = tip(0, _a), c = new V3(); let n = 0; for (const f of [1, 2, 3]) { const p = tip(f, _b); if (p) { c.add(p); n++; } } c.multiplyScalar(1 / Math.max(1, n)); if (t) c.lerp(t, 0.5); const m = new THREE.Matrix4().compose(c.setY(c.y - 0.05), q.identity(), new V3(1, 1, 1)).premultiply(new THREE.Matrix4().copy(hand.matrixWorld).invert()); if (keep) M.all.forEach((o, i) => o.quaternion.copy(keep[i])); return (M.grip = m);
  }
  hold(M) { this.man = M; const g = this.glass; M.b.R_Hand.add(g); this.grip(M).decompose(g.position, g.quaternion, g.scale); g.visible = true; this.held = true; M.extra = g; M.hide = M.hid; }
  place(x, y, z) { const g = this.glass; this.walk.house.group.add(g); g.position.set(x, y, z); g.quaternion.identity(); g.scale.setScalar(1); g.visible = true; this.held = false; g.traverse((o) => o.layers.set(0)); if (this.man) this.man.extra = null; }
  gone() { this.glass.visible = false; this.held = false; this.sip = 0; this.glass.removeFromParent(); if (this.man) { this.man.arm.w = 0; this.man.extra = null; } this.man = null; }
  drink() { if (!this.held || this.sip || this.full < 0.02) return; this.sip = 1e-4; }
  // one sip in the recording: from where the arm starts up to where it is down again, in seconds
  // every frame while the glass is in the hand
  update(dt) {
    const M = this.man; if (!M || !this.held) return; const A = M.arm, [s0, s1] = M.who.g === 'f' ? [1.5, 9.4] : [2.7, 10.4], S = s1 - s0; A.w += (1 - A.w) * (1 - Math.exp(-dt * 7)); A.t += dt;
    if (this.sip) { const was = this.sip; this.sip += dt * 1.45; const top = S * 0.55; A.d = Math.min(ease(this.sip / 0.45), ease((S - this.sip) / 0.5)); A.s = s0 + this.sip; if (was < top && this.sip >= top) { this.level(Math.max(0, this.full - 0.26)); this.sound?.('sip'); } if (this.sip >= S) { this.sip = 0; A.d = 0; this.walk.near = '-'; } }
  }
  light(env) { for (const m of this.mats) if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true; } }
}
// up to the counter, and the glass into the hand
export class Pour {
  constructor(drink, [x, z, yaw], back) {
    const w = drink.walk; Object.assign(this, { drink, walk: w, x, z, yaw, back, k: 'go', t: 0, frame: this.frame, x0: w.x, z0: w.z, d: Math.hypot(x - w.x, z - w.z) }); w.vx = w.vz = 0; const s = Math.sin(yaw), c = Math.cos(yaw), r = -0.16; this.G = [x + s * 0.47 - c * -r, 1.092, z + c * 0.44 + s * -r]; w.box.classList.remove('on'); w.near = 'busy';
    if (!back) { drink.level(1); drink.place(this.G[0], w.house.y0 + this.G[1], this.G[2]); }
  }
  frame(dt) {
    const w = this.walk, M = w.man, D = this.drink, P = w.house.pos; this.t += dt; const t = this.t, g = (M.ik.handR ||= { p: new V3(), w: 0, pole: null }); g.p.set(this.G[0] - Math.sin(this.yaw) * 0.03, w.y + this.G[1] + 0.055, this.G[2] - Math.cos(this.yaw) * 0.03).add(P); // the hand comes in over the edge, a little behind the glass w.lift = w.settle = 0;
    if (this.k === 'go') { const T = Math.max(0.3, this.d / 1.45), u = Math.min(1, t / T); w.x = this.x0 + (this.x - this.x0) * u; w.z = this.z0 + (this.z - this.z0) * u; const goal = this.d > 0.45 && u < 0.65 ? Math.atan2(this.x - this.x0, this.z - this.z0) : this.yaw; w.face += (near(goal, w.face) - w.face) * (1 - Math.exp(-dt * 9)); M.go(u < 1 ? this.d / T : 0, dt); if (u >= 1 && Math.abs(near(this.yaw, w.face) - this.yaw) < 0.06) { this.k = 'reach'; this.t = 0; } }
    else if (this.k === 'reach') { M.go(0, dt); w.face += (near(this.yaw, w.face) - w.face) * Math.min(1, dt * 8); const e = ease(t / 0.55); g.w = e; g.p.y += Math.sin(e * Math.PI) * 0.16; M.lean = 0.2 * e; if (this.back) M.arm.w = 1 - e; if (t > 0.62) { if (this.back) { D.place(this.G[0], w.y + this.G[1], this.G[2]); D.man = null; } else { M.arm.w = 0; M.arm.t = 0; D.hold(M); } D.sound?.('clink'); this.k = 'take'; this.t = 0; } }
    else { M.go(0, dt); const e = ease(t / 0.75), s = Math.sin(this.yaw), c = Math.cos(this.yaw); g.p.x -= s * 0.17 * e; g.p.z -= c * 0.17 * e; g.p.y += Math.sin(e * Math.PI) * 0.10 + 0.04 * e; g.w = 1 - ease((t - 0.4) / 0.4); M.lean = 0.2 * (1 - e); if (!this.back) M.arm.w = ease(t / 0.35); if (t > 0.82) { g.w = 0; M.lean = 0; w.act = null; w.near = '-'; } }
  }
}
