// What the camera and the sharp shadow map can see. Street furniture, parked cars and traffic are single big batches that the
// graphics chip can not sort out by itself, so everything behind the camera is left out before it is sent.
import * as THREE from 'three';
const TURN = 0.14, MOVE = 12; // how far the camera may turn and move before the choice is made again; the view is taken that much wider
const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _d = new THREE.Vector3();

export class Sight {
  constructor() { this.n = new Float32Array(12); this.p = new THREE.Vector3(); this.f = new THREE.Vector3(); this.u = new THREE.Vector3(); this.fov = 0; this.asp = 0; this.off = ''; this.on = false; this.lit = { on: false, x: new THREE.Vector3(), y: new THREE.Vector3(), a: 0, b: 0, w: 0 }; }
  // has the camera moved enough for a new choice?
  stale(cam) {
    _f.set(0, 0, -1).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion); const c = Math.cos(TURN), v = cam.view?.enabled ? cam.view.offsetX + ',' + cam.view.offsetY : '';
    return !this.on || _f.dot(this.f) < c || _u.dot(this.u) < c || cam.position.distanceToSquared(this.p) > MOVE * MOVE || Math.abs(cam.fov - this.fov) > 5 || cam.aspect !== this.asp || v !== this.off;
  }
  // four planes through the camera, opened wider than the picture
  aim(cam) {
    this.on = true; this.p.copy(cam.position); this.f.set(0, 0, -1).applyQuaternion(cam.quaternion); this.u.set(0, 1, 0).applyQuaternion(cam.quaternion); _r.set(1, 0, 0).applyQuaternion(cam.quaternion); this.fov = cam.fov; this.asp = cam.aspect; this.off = cam.view?.enabled ? cam.view.offsetX + ',' + cam.view.offsetY : '';
    const t = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1), V = cam.view?.enabled ? cam.view : null, sx = V ? 2 * Math.abs(V.offsetX) / V.fullWidth : 0, sy = V ? 2 * Math.abs(V.offsetY) / V.fullHeight : 0;
    const h = Math.min(1.5, Math.atan(t * cam.aspect * (1 + sx)) + TURN + 0.05), v = Math.min(1.5, Math.atan(t * (1 + sy)) + TURN + 0.05), P = this.n;
    [[_r, h, 1], [_r, h, -1], [this.u, v, 1], [this.u, v, -1]].forEach(([a, w, s], i) => { _d.copy(a).multiplyScalar(s * Math.cos(w)).addScaledVector(this.f, Math.sin(w)); P[i * 3] = _d.x; P[i * 3 + 1] = _d.y; P[i * 3 + 2] = _d.z; });
  }
  // is a thing of about `r` metres standing at x, y, z in the picture?
  sees(x, y, z, r) { const P = this.n, a = x - this.p.x, b = y - this.p.y, c = z - this.p.z, k = -r - MOVE; return a * P[0] + b * P[1] + c * P[2] > k && a * P[3] + b * P[4] + c * P[5] > k && a * P[6] + b * P[7] + c * P[8] > k && a * P[9] + b * P[10] + c * P[11] > k; }
  // the square of the city that the sharp shadow map covers, seen from the sun
  light(sun, target, half) { const L = this.lit; L.on = true; L.x.set(sun.z, 0, -sun.x).normalize(); L.y.crossVectors(sun, L.x); L.a = target.dot(L.x); L.b = target.dot(L.y); L.w = half + 26; }
  lights(x, y, z) { const L = this.lit; return L.on && Math.abs(x * L.x.x + z * L.x.z - L.a) < L.w && Math.abs(x * L.y.x + y * L.y.y + z * L.y.z - L.b) < L.w; }
}
// a batch of things keeps those that throw a sharp shadow first; the shadow picture then draws only these
export function shadowFirst(m) { m.onBeforeShadow = function () { this._n = this.count; this.count = Math.min(this.count, this.cast ?? this.count); }; m.onAfterShadow = function () { this.count = this._n; }; return m; }
// Its own handle on shared geometry. The graphics chip remembers per handle where all corner data lies; a shared handle has to be set up again for every batch.
export function own(g) { const o = new THREE.BufferGeometry(); o.index = g.index; for (const k in g.attributes) o.attributes[k] = g.attributes[k]; for (const q of g.groups) o.addGroup(q.start, q.count, q.materialIndex); o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; o.lent = true; return o; }
export function release(o) { if (o.lent) { o.index = null; o.attributes = {}; } o.dispose(); }
