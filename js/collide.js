// Car against car. Each car is a capsule: two rounded ends along its length, so side-by-side and nose-to-tail contact both feel right.
import * as THREE from 'three';
import { hurt, nod, hardness, ram } from './crumple.js';
const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _n = new V3(), _v = new V3(), _fa = new V3(), _fb = new V3();
const HALF = 0.99, slim = (s) => !!(s && s.bike);
export function touch(a, b, fa, fb, out, sa, sb) { // deepest pair of ends; out.n points from a to b. sa, sb: what kind of car each is, as a motorcycle takes far less room
  const ea = slim(sa) ? 0.62 : 1.25, eb = slim(sb) ? 0.62 : 1.25, R = (slim(sa) ? 0.54 : HALF) + (slim(sb) ? 0.54 : HALF);
  let best = R; for (const i of [1, -1]) for (const j of [1, -1]) { _a.copy(a).addScaledVector(fa, i * ea); _b.copy(b).addScaledVector(fb, j * eb); const d = _a.distanceTo(_b); if (d < best) { best = d; out.n.subVectors(_b, _a).multiplyScalar(1 / Math.max(d, 1e-3)); out.i = i; out.j = j; } }
  if (best >= R) { // ends clear each other but the middles may not
    _a.subVectors(b, a); const d = _a.length(); if (d < R - 0.05 && d > 1e-3) { best = d; out.n.copy(_a).multiplyScalar(1 / d); out.i = out.j = 0; } }
  out.depth = R - best; return out.depth > 0;
}
const T = { n: new V3(), depth: 0, i: 0, j: 0 };
// real cars push each other apart, trade the closing speed and turn a little if struck at one end. onHit(a, b, speed)
export function collideCars(cars, onHit) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; if (a.pos.distanceToSquared(b.pos) > 25) continue; if (!touch(a.pos, b.pos, a.fw(_fa), b.fw(_fb), T, a.spec, b.spec)) continue;
    const ma = a.mass * (a.spec.bike?.heft || 1), mb = b.mass * (b.spec.bike?.heft || 1), ka = mb / (ma + mb), kb = 1 - ka; for (const [c, k] of [[a, -T.depth * ka], [b, T.depth * kb]]) { c.pos.addScaledVector(T.n, k); c.p0.addScaledVector(T.n, k); }
    const rv = _v.subVectors(b.vel, a.vel).dot(T.n); if (rv >= 0) continue; const J = -rv * 1.02, ga = a.vel.dot(T.n) > -b.vel.dot(T.n); /* a ran into b, not b into a */
    a.vel.addScaledVector(T.n, -J * ka); b.vel.addScaledVector(T.n, J * kb); a.shock = b.shock = Math.max(a.shock, 0.5);
    for (const [c, f, e, s] of [[a, _fa, T.i, -1], [b, _fb, T.j, 1]]) { c.up(_a); _b.crossVectors(f, T.n); c.w.addScaledVector(_a, Math.max(-0.5, Math.min(0.5, _b.dot(_a) * e * s * J * 0.05))); }
    if (-rv > 3.5) { const h = hardness(-rv); _v.copy(a.pos).add(b.pos).multiplyScalar(0.5).addScaledVector(_fa, T.i * 0.6).addScaledVector(_fb, T.j * 0.6); nod(a, _fa.dot(T.n), h * 0.7); nod(b, -_fb.dot(T.n), h * 0.7); ram(a, h, ga ? 0.9 : 0.1); ram(b, h, ga ? 0.1 : 0.9); hurt(b, _v, T.n, -rv * 0.7); hurt(a, _v, _n.copy(T.n).negate(), -rv * 0.7); }
    if (-rv > 1.5) onHit?.(a, b, -rv, T.n);
  }
}
