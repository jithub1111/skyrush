// Camera work outside normal driving: the fly-in before the start, the slow orbit after the finish, and photo mode.
import * as THREE from 'three';
const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _c = new V3(), _l = new V3(), UP = new V3(0, 1, 0);
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const INTRO = 6.0;
export class Director {
  constructor(camera) { this.cam = camera; this.from = new V3(); this.fromL = new V3(); this.a = 0; this.yaw = 2.4; this.pitch = 0.18; this.dist = 6.5; }
  set(p, l, fov) { const c = this.cam; c.position.copy(p); c.up.copy(UP); c.lookAt(l); c.fov = fov * (c.aspect < 0.8 ? 1.35 : 1); c.updateProjectionMatrix(); }
  // t: seconds since the fly-in began
  intro(t, path, idx, car) {
    const S = path.samples, n = S.length, wrap = (i) => (path.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))); car.fw(_c); const L = _l.set(0, 0, 0).crossVectors(UP, _c).normalize();
    if (t < 2.4) { // over the road ahead, sinking towards the grid
      const k = ease(t / 2.4), s = S[wrap(Math.round(idx + 190 - 120 * k))]; _a.copy(s.p).addScaledVector(UP, 34 - 24 * k).addScaledVector(s.R, 16 - 10 * k); _b.copy(car.pos).addScaledVector(UP, 3 - 2 * k); this.set(_a, _b, 52);
    } else if (t < 4.2) { // low along the side of the cars
      const k = (t - 2.4) / 1.8; _a.copy(car.pos).addScaledVector(L, -3.6).addScaledVector(_c, 5.2 - 7.4 * k).addScaledVector(UP, 0.25); _b.copy(car.pos).addScaledVector(_c, 1.2 - 1.2 * k).addScaledVector(UP, 0.12); this.set(_a, _b, 40);
    } else { // the nose of the car, then over the roof to the driving view
      const k = ease((t - 4.2) / 1.8), th = Math.PI * k; _a.copy(car.pos).addScaledVector(_c, Math.cos(th) * (5.4 + 2.2 * k)).addScaledVector(L, Math.sin(th) * 4.6).addScaledVector(UP, 0.35 + 1.4 * k); _b.copy(car.pos).addScaledVector(UP, 0.2 + 0.8 * k).addScaledVector(_c, 4 * k); this.set(_a, _b, 42 + 18 * k);
    }
  }
  startOrbit() { this.a = 0; this.from.copy(this.cam.position); }
  orbit(dt, car, s, W) { // blends out of the driving view and circles the car; s, W: the road here and its width, so that it does not end up among the spectators
    this.a += dt; const k = ease(this.a / 1.4), th = 0.25 + this.a * 0.32; car.fw(_c); _c.y = 0; if (_c.lengthSq() < 0.01) _c.set(0, 0, 1); _c.normalize(); const L = _l.crossVectors(UP, _c), r = this.cam.aspect < 0.8 ? 9.4 : 6.4; _a.copy(car.pos).addScaledVector(_c, -Math.cos(th * k) * r).addScaledVector(L, Math.sin(th * k) * r).addScaledVector(UP, 1.7 - 0.6 * k);
    if (s && !s.pipe && Math.abs(car.pos.y - s.p.y) < 6) { const lat = _b.subVectors(_a, s.p).dot(s.R), lim = W / 2 - 0.8, off = Math.max(0, Math.abs(lat) - lim); if (off && off < 12) { _a.addScaledVector(s.R, -Math.sign(lat) * off); _b.subVectors(_a, car.pos); const al = _b.dot(s.T), x = _b.dot(s.R), need = Math.sqrt(Math.max(0, (r * 0.8) ** 2 - x * x)); if (Math.abs(al) < need) _a.addScaledVector(s.T, (al < 0 ? -need : need) - al); } }
    _b.copy(car.pos).addScaledVector(UP, 0.3); this.set(_a, _b, 58 - 14 * k);
  }
  photo(car) { const cp = Math.cos(this.pitch); _a.copy(car.pos).add(_b.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.dist)); if (_a.y < car.pos.y - 0.3) _a.y = car.pos.y - 0.3; this.set(_a, _b.copy(car.pos).addScaledVector(UP, 0.2), 42); }
  bindPhoto(el, active) { // drag to turn, pinch or wheel to move closer
    const pts = new Map(); let gap = 0; el.addEventListener('pointerdown', (e) => { if (active()) pts.set(e.pointerId, [e.clientX, e.clientY]); }); const up = (e) => { pts.delete(e.pointerId); gap = 0; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p || !active()) return; if (pts.size === 1) { this.yaw -= (e.clientX - p[0]) * 0.007; this.pitch = Math.max(-0.05, Math.min(1.3, this.pitch + (e.clientY - p[1]) * 0.005)); } p[0] = e.clientX; p[1] = e.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.dist = Math.max(3.2, Math.min(26, this.dist * gap / d)); gap = d; } });
    el.addEventListener('wheel', (e) => { if (active()) this.dist = Math.max(3.2, Math.min(26, this.dist * (1 + e.deltaY * 0.001))); }, { passive: true });
  }
}
