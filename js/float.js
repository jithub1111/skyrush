// How a body lies in the water: on the back with the arms spread, on the lounger that drifts in the pool, and the corrections of the strokes
// (feet that stay under water, a body that leans into its turns). Laid over the recordings after they have been played.
import * as THREE from 'three';
import { POOL } from './pool.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, near = (a, b) => a - Math.PI * 2 * Math.round((a - b) / (Math.PI * 2));
const F = new V3(), S = new V3(), U = new V3(0, 1, 0), D = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3();
export class Afloat {
  constructor(swim) { Object.assign(this, { swim, w: 0, bed: 0, t: 0, kick: 0, next: 5, roll: 0, thrust: 0, was: {} }); }
  reset() { this.w = this.bed = this.kick = this.roll = 0; this.was = {}; }
  // turns a bone so that it points at the next one along f (forward), s (to its own side) and u (up)
  aim(M, bone, to, f, s, u, w) { D.set(0, 0, 0).addScaledVector(F, f).addScaledVector(S, s).addScaledVector(U, u).normalize(); M.at(to, _a).sub(M.at(bone, _b)).normalize(); _q.setFromUnitVectors(_a, D); M.turn(M.b[bone], _p.identity().slerp(_q, w)); }
  // turns the hips so that the back points along Y and the chest along Z
  lay(M, w) { M.at('Neck', _a).sub(M.at('Pelvis', _b)).normalize(); M.at('L_UpperArm', _c).sub(M.at('R_UpperArm', _b)); Z.crossVectors(_c, _a).normalize(); _c.crossVectors(_a, Z).normalize(); _m.makeBasis(_c, _a, Z); X.crossVectors(Y, D).normalize(); D.crossVectors(X, Y); _n.makeBasis(X, Y, D); _q.setFromRotationMatrix(_n.multiply(_m.transpose())); M.turn(M.b.Pelvis, _p.identity().slerp(_q, w)); }
  // the back, the neck and the shoulders as somebody has them who stands at ease: takes the reach of the frozen stroke out of them
  even(M, w) { const T = (M.ease0 ||= M.act.idle.getClip().tracks.map((q) => [q.name.replace(/^Bip01_?/, '').replace('.quaternion', ''), q.values]).filter(([n, v]) => /^(Spine\d?|Neck|Head|[LR]_(Clavicle|Hand))$/.test(n) && M.b[n] && v.length > 3).map(([n, v]) => [M.b[n], new THREE.Quaternion(v[0], v[1], v[2], v[3])])); for (const [o, q] of T) o.quaternion.slerp(q, w); M.root.updateMatrixWorld(true); }
  // the palm up (or down): the fingers side by side show which way it looks
  palm(M, s, up, w) { const A = M.b[s + '_Finger1'], B = M.b[s + '_Finger4'], H = M.b[s + '_Hand']; if (!A || !B) return; const x = A.getWorldPosition(_a).sub(B.getWorldPosition(_b)), y = _c.copy(A.getWorldPosition(X)).add(B.getWorldPosition(Y)).multiplyScalar(0.5).sub(H.getWorldPosition(Y)).normalize(); D.crossVectors(x, y).normalize().multiplyScalar(s === 'L' ? 1 : -1); X.copy(up).addScaledVector(y, -up.dot(y)).normalize(); const a = Math.atan2(Z.crossVectors(D, X).dot(y), D.dot(X)); M.turn(M.b[s + '_Forearm'], _p.setFromAxisAngle(y, a * 0.55 * w)); M.turn(H, _p.setFromAxisAngle(y, a * 0.45 * w)); }
  update(dt) {
    const sw = this.swim, w = sw.walk, M = w.man; if (!M?.b.L_Thigh || !(dt > 0)) return; const on = !!sw.in && sw.float && M.cur === 'back', bed = on && sw.bed; this.w = clamp(this.w + (on && (bed || !sw.stroke) ? dt / 1.3 : -dt / 0.8), 0, 1); this.bed = clamp(this.bed + (bed ? dt / 0.75 : -dt / 0.7), 0, 1); this.t += dt;
    if (!sw.in || w.act?.pose) return; F.set(Math.sin(w.face), 0, Math.cos(w.face)); if (this.w > 0.001) this.rest(M, dt, ease(this.w), ease(this.bed)); if (sw.w > 0.02 && this.w < 0.999) this.stroke(M, dt, sw.w * (1 - ease(this.w)));
  }
  rest(M, dt, w, b) {
    const t = this.t, sin = Math.sin; if (!b) { this.next -= dt; if (this.next < 0) { this.next = 9 + Math.random() * 8; this.kicks = 3.4; } this.kicks = Math.max(0, (this.kicks || 0) - dt); } else this.kicks = 0; this.kick += (Math.min(1, this.kicks * 1.4) - this.kick) * (1 - Math.exp(-dt * 2.5)); const mix = (a, c) => a + (c - a) * b;
    S.crossVectors(F, U); Y.copy(F).multiplyScalar(mix(0.985, 0.94)).addScaledVector(U, mix(0.13, 0.33)).addScaledVector(S, 0.02 * sin(t * 0.7)).normalize(); this.even(M, w); D.copy(U).addScaledVector(S, 0.035 * sin(t * 0.55)); this.lay(M, w);
    for (const [s, k] of [['L', -1], ['R', 1]]) { // the left side of somebody on the back lies on the other side
      S.crossVectors(F, U).multiplyScalar(k); const q = t * 0.95 + (k > 0 ? 0.5 : 0), st = sin(q), kk = this.kick * sin(t * 5.6 + (k > 0 ? Math.PI : 0)), one = k > 0 ? b : 0;
      this.aim(M, s + '_Thigh', s + '_Calf', -1, 0.13 + 0.03 * sin(t * 0.6 + k), -0.12 + 0.17 * kk + 0.02 * sin(t * 0.8 + k) + 0.10 * b + one * 0.62, w); this.aim(M, s + '_Calf', s + '_Foot', -1 + one * 0.25, 0.05, -0.20 - 0.13 * (1 + kk) * (1 - b) * (0.4 + this.kick) + 0.16 * b - one * 1.05, w); if (M.b[s + '_Toe0']) this.aim(M, s + '_Foot', s + '_Toe0', -0.72 + one * -0.25, 0.22, 0.60 * (1 - this.kick * 0.6) - one * 0.62, w * 0.8);
      if (b < 1) { const a = w * (1 - b); this.aim(M, s + '_UpperArm', s + '_Forearm', 0.16 + 0.13 * st, 1, -0.10 - 0.05 * Math.cos(q), a); this.aim(M, s + '_Forearm', s + '_Hand', 0.42 + 0.30 * sin(q - 0.6), 0.9, -0.02 - 0.05 * Math.cos(q - 0.5), a); this.palm(M, s, _q0.copy(U).addScaledVector(F, 0.25 * Math.cos(q)), a); }
      if (b > 0) { const g = (M.ik['hand' + s] ||= { p: new V3(), w: 0, pole: new V3() }), h = M.at('Head', _a); g.p.copy(h).addScaledVector(F, 0.03).addScaledVector(S, 0.10).addScaledVector(U, -0.055); (g.pole ||= new V3()).copy(S).addScaledVector(F, 0.75).addScaledVector(U, -0.1).normalize(); g.w = b * w; } }
    M.at('Head', _a); if (M.b.Head) { S.crossVectors(F, U); M.turn(M.b.Neck, _p.setFromAxisAngle(S, -(b ? 0.16 : 0.05) * w)); } if (b > 0) { M.reach(); M.ik.handL.w = M.ik.handR.w = 0; }
  }
  stroke(M, dt, w) { // the recordings swim in an empty room: here the hips hang a little lower than the shoulders and the feet stay in the water
    const sw = this.swim, W = sw.walk, k = M.cur; S.crossVectors(U, F); const turn = near(W.face, this.face ?? W.face) - (this.face ?? W.face); this.face = W.face; this.roll += (clamp(turn / dt * 0.22, -0.34, 0.34) - this.roll) * (1 - Math.exp(-dt * 3)); const low = k === 'breast' ? 0.20 : k === 'crawl' ? 0.05 : 0;
    M.turn(M.b.Pelvis, _p.setFromAxisAngle(S, low * w * -1)); M.turn(M.b.Pelvis, _p.setFromAxisAngle(F, -this.roll * w * (k === 'back' ? -1 : 1)));
    const wl = sw.in.wl + W.house.pos.y; let v = 0; for (const s of ['L', 'R']) { const f = M.at(s + '_Foot', _a), top = k === 'breast' ? wl - 0.10 : wl + 0.03; if (k !== 'back' && f.y > top) { const h = M.at(s + '_Thigh', _b), kn = M.at(s + '_Calf', _c), l = Math.max(0.25, Math.hypot(f.x - h.x, f.z - h.z)), a = Math.min(0.9, (f.y - top) / l); M.turn(M.b[s + '_Thigh'], _p.setFromAxisAngle(S, -a * 0.45 * w)); const g = M.at(s + '_Foot', _a), m = Math.max(0.2, g.distanceTo(kn)); if (g.y > top) M.turn(M.b[s + '_Calf'], _p.setFromAxisAngle(S, -Math.min(1.1, (g.y - top) / m) * w)); }
      const g = M.at(s + '_Foot', _a).sub(M.at('Pelvis', _b)).dot(F), o = this.was[s] ?? g; v += clamp((o - g) / dt, 0, 3) * 0.5; this.was[s] = g; } this.thrust += (v - this.thrust) * (1 - Math.exp(-dt * (v > this.thrust ? 14 : 3))); // how hard the legs push
  }
}
const _q0 = new V3();
// the lounger: five tubes of air and a pillow, blown up tight, that drift about in the pool and give way when somebody climbs on
const LL = 1.98, LW = 0.84, TU = 6;
function mattress() {
  const nx = 96, nz = 72, pos = [], col = [], uv = [], ix = [], A = new THREE.Color('#ff6a4d'), B = new THREE.Color('#fff4e6'), c = new THREE.Color(); // around the body in x, along it in z
  const h = (u) => { const f = (u * TU) % 1; return 0.052 + 0.040 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)); };
  for (const top of [1, -1]) { const at = pos.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / nz, e = Math.min(1, Math.min(v, 1 - v) * LL / 0.075), round = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)), head = ease((v - 0.80) / 0.03) * (1 - ease((v - 0.985) / 0.015)), crease = 1 - 0.55 * Math.exp(-(((v - 0.80) * LL / 0.016) ** 2)) - 0.30 * Math.exp(-(((v - 0.45) * LL / 0.012) ** 2)), edge = Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - Math.min(u, 1 - u) * LW / 0.05) ** 2));
    let y = h(Math.min(u, 0.99999)) * round * crease; if (top > 0 && head > 0) { const q = Math.sin(Math.PI * clamp((v - 0.80) / 0.20, 0, 1)); y = y * (1 - head) + head * (0.066 + 0.088 * Math.sqrt(q)) * edge; } if (top < 0) y *= 0.8; const slim = 1 - 0.035 * (1 - round);
    pos.push((u - 0.5) * LW * slim, y * top, (v - 0.5) * LL); uv.push(u, v); const stripe = Math.floor(Math.min(u, 0.9999) * TU) % 2; c.copy(head > 0.5 ? B : stripe ? A : B); const ao = 0.62 + 0.38 * Math.min(1, y / 0.085); col.push(c.r * ao, c.g * ao, c.b * ao); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = at + j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; if (top > 0) ix.push(a, d, b, b, d, e); else ix.push(a, b, d, b, e, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export class Lounger {
  constructor(house) { Object.assign(this, { house, x: 3.4, z: -21.2, yaw: 0.7, vx: 0, vz: 0, vy: 0, load: 0, t: 0, tap: 0 }); }
  build() { const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.18, emissive: '#0a3a48', emissiveIntensity: 0.35 }); this.mesh = new THREE.Mesh(mattress(), m); this.mesh.name = 'lounger'; }
  get top() { return POOL.wl + 0.085 - 0.045 * this.load; } // how high somebody lies
  update(dt, w) {
    const H = this.house, b = H.water.here; if (H.level || !b || !H.outEnv) { if (this.mesh) this.mesh.visible = false; return; } if (!this.mesh) this.build(); const M = this.mesh; if (M.parent !== H.group) H.group.add(M); M.visible = true; if (M.material.envMap !== H.outEnv) { M.material.envMap = H.outEnv; M.material.envMapIntensity = 2.2; M.material.needsUpdate = true; }
    const S = w.swim, on = S.in === POOL && S.bed; this.t += dt; const t = this.t; this.load += ((on ? 1 : 0) - this.load) * (1 - Math.exp(-dt * 3));
    if (on) { this.x = w.x; this.z = w.z; this.yaw = w.face; this.vx = w.vx; this.vz = w.vz; } else { // a light wind, and somebody who swims into it pushes it away
      const wind = 0.022; this.vx += (Math.sin(t * 0.05) * wind - this.vx * 0.5) * dt; this.vz += (Math.cos(t * 0.037) * wind - this.vz * 0.5) * dt; this.vy += (0.02 * Math.sin(t * 0.06) - this.vy * 0.4) * dt; if (S.in === POOL && !w.act) { const dx = this.x - w.x, dz = this.z - w.z, d = Math.hypot(dx, dz) || 1; if (d < 0.85) { const k = (0.85 - d) * 7 * dt; this.vx += dx / d * k; this.vz += dz / d * k; this.vy += (Math.sin(this.yaw) * dz - Math.cos(this.yaw) * dx) * k * 0.6; } }
      this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.vy * dt; const r = 1.05; if (this.x < -7.0 || this.x > POOL.x1 - r) { this.vx = -this.vx * 0.4; this.x = clamp(this.x, -7.0, POOL.x1 - r); } if (this.z < POOL.z0 + r || this.z > POOL.z1 - r) { this.vz = -this.vz * 0.4; this.z = clamp(this.z, POOL.z0 + r, POOL.z1 - r); } }
    M.position.set(this.x, POOL.wl + 0.035 - 0.045 * this.load + 0.008 * Math.sin(t * 1.7), this.z); M.rotation.set(0.012 * Math.sin(t * 1.1) - 0.01 * this.load, this.yaw, 0.014 * Math.sin(t * 1.35 + 1), 'YXZ'); this.tap -= dt; if (this.tap < 0) { this.tap = 0.5; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), q = (Math.random() - 0.5) * 1.8, e = Math.random() < 0.5 ? 0.42 : -0.42; b.drop(this.x + s * q + c * e, this.z + c * q - s * e, 0.3, -0.0022 - 0.002 * this.load); }
  }
}
