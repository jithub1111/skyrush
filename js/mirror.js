// The picture in the mirrors of the car: a small camera looking out of the back. One narrow picture serves all three mirrors, each shows its own part of it
// (see js/cabin.js). It is redrawn only every second or third frame. The big batches of the city hold only what the driver sees ahead, so the houses, trees and
// parked cars behind stand in small batches of their own, in their plain shapes; they are drawn in this picture alone.
import * as THREE from 'three'; import { Sight, own, release, send } from './cull.js'; import { dress } from './fleet.js';
export const VIEW = [0.34, 0.14]; // half the width and height of the picture, as tangents
const SETS = /^(trunk|leaf|lamp|signal|shelter|car\d|fuel|kiosk|awn)/, FAR = 420, PROPS = 170, MOST = 700;

export class Mirror {
  constructor(renderer, city, phone) {
    this.r = renderer; this.city = city; this.phone = phone; this.on = false; this.n = 0; this.b = {}; this.src = null; this.texture = null; this.group = new THREE.Group(); this.group.visible = false; this.group.name = 'mirror'; city.group.add(this.group);
    this.cam = new THREE.PerspectiveCamera(Math.atan(VIEW[1]) * 360 / Math.PI, VIEW[0] / VIEW[1], 0.8, 9000); this.sight = new Sight(); this.sight.hz.skip = true;
  }
  // places the camera; at: the mirror, q: how the car lies. A camera looks along its own -z, so this one looks straight back
  aim(at, q) {
    if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(this.phone ? 384 : 512, this.phone ? 158 : 211, { type: THREE.HalfFloatType, samples: 2 }); this.texture = this.rt.texture; }
    const c = this.cam, E = this.city.sight; c.position.copy(at); c.quaternion.copy(q); c.updateMatrixWorld(); if (!this.on) { this.on = true; this.n = 0; E.back = this.sight; this.sight.on = false; }
    if (this.sight.stale(c) || this.src !== this.city.sets) { this.sight.aim(c); E.on = false; this.fill(); } // what is ahead is chosen anew with it, since cars and trees outside the old city follow both
  }
  off() { if (!this.on) return; this.on = false; this.city.sight.back = null; this.city.sight.on = false; }
  // a batch with room for n things
  batch(k, geo, mat, n) {
    let m = this.b[k]; if (m && m.room >= n) return m; if (m) { this.group.remove(m); release(m.geometry); m.dispose(); } n = Math.min(MOST, Math.ceil(n * 1.4) + 8);
    m = this.b[k] = new THREE.InstancedMesh(own(geo), mat, n); m.room = n; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.receiveShadow = true; m.frustumCulled = false; if (k.startsWith('bld')) m.geometry.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); if (/^car\d/.test(k)) dress(m, +k.slice(3), true); this.group.add(m); return m;
  }
  fill() {
    const C = this.city, S = C.stock, E = this.sight, P = this.cam.position; this.src = C.sets; for (const k in this.b) { this.b[k].count = 0; this.b[k].visible = false; }
    const lay = (k, geo, mat, L, M, K, B) => { const n = Math.min(MOST, L.length); if (!n) return; const m = this.batch(k, geo, mat, n), A = m.instanceMatrix.array, c = m.instanceColor.array, b = B && m.geometry.attributes.aB.array;
      for (let o = 0; o < n; o++) { const i = L[o]; if (M.length === K.length * 2) { const p = i * 6, q = o * 16; A[q] = M[p]; A[q + 5] = M[p + 1]; A[q + 10] = M[p + 2]; A[q + 12] = M[p + 3]; A[q + 13] = M[p + 4]; A[q + 14] = M[p + 5]; A[q + 15] = 1; } else for (let q = 0; q < 16; q++) A[o * 16 + q] = M[i * 16 + q]; for (let q = 0; q < 3; q++) c[o * 3 + q] = K[i * 3 + q]; if (b) for (let q = 0; q < 4; q++) b[o * 4 + q] = B[i * 4 + q]; }
      m.count = n; m.visible = true; send(m, n); };
    if (S.d) { const L = {}; for (const c of S.d.cells) { if (Math.hypot(c.x - P.x, c.z - P.z) > FAR + c.r || !E.faces(c.x, c.top / 2, c.z, Math.hypot(c.r, c.top / 2))) continue;
      for (const o of c.l) { const e = Math.max(0, Math.hypot(o.x - P.x, o.z - P.z) - o.r); if (e > FAR || !E.faces(o.x, o.top / 2, o.z, Math.hypot(o.r, o.top / 2))) continue; for (const [k, [a, b]] of o.k) { const D = S.d.all[k], l = (L[k] ||= []); for (let i = a; i < b; i++) if (D.s[i] >= e / 130) l.push(i); } } }
      for (const k in L) { const D = S.d.all[k]; lay(k, S.lo[k] || S.geo[k], S.mats[S.matOf[k]], L[k], D.m, D.c, D.b); } }
    for (const k in C.sets) { if (!SETS.test(k)) continue; const s = C.sets[k], R = k[0] === 'l' && k[1] === 'e' || k[0] === 't' ? PROPS * 1.4 : PROPS, L = [], M = s.mat; for (const c of s.cells) { if (Math.hypot(c.x - P.x, c.z - P.z) > R + c.r || !E.faces(c.x, c.top / 2, c.z, Math.hypot(c.r, c.top / 2))) continue; for (const i of c.l) { const x = M[i * 16 + 12], y = M[i * 16 + 13], z = M[i * 16 + 14]; if (Math.hypot(x - P.x, z - P.z) < R && E.faces(x, y + 3, z, 7)) L.push(i); } }
      lay(k, s.mesh[1].geometry, s.mesh[1].material, L, M, s.col); }
  }
  // is it time for a new picture? every: how many frames one lasts
  due(every) { return this.on && this.n++ % every === 0; }
  // hide: what does not belong into it (the car itself, its cabin, rain, grass); the old shadow maps are used as they are
  draw(scene, hide) {
    const r = this.r, C = this.city, l = [...hide, ...C.ahead()].filter((o) => o?.visible), au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate, t = r.getRenderTarget(); for (const o of l) o.visible = false; this.group.visible = true; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false;
    try { r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.cam); } finally { r.setRenderTarget(t); r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu; this.group.visible = false; for (const o of l) o.visible = true; }
  }
}
