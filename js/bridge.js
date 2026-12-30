// Draws the bridge over the bay (bay.js): deck, rails, lamps and piers in stretches of 240 m, and the two towers with their cables.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { theBridge } from './land.js';
import { WIDE, EDGE, TOWER, SPAN } from './bay.js';
import { box, paint } from './outland.js';
import { haloMaterial } from './props.js';
const STEEL = '#c3c9cd', DARK = '#6f777c', CON = '#a5a29b', BLUE = '#22d8ff', WARM = '#ffc27a';
const spot = (p, s, dy = 0) => [p.x + Math.cos(p.h) * s, p.y + dy, p.z - Math.sin(p.h) * s], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), D = new THREE.Vector3(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
const on = (g, p, s, dy = 0) => g.applyMatrix4(M.makeRotationY(p.h).setPosition(...spot(p, s, dy))); // a piece built round nought, put beside the road
const beam = (a, b, w, h, col, e = 0) => { D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = D.length(); Q.setFromEuler(E.set(-Math.asin(D.y / l), Math.atan2(D.x, D.z), 0, 'YXZ')); return paint(new THREE.BoxGeometry(w, h, l).applyMatrix4(M.compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q, one)), col, 0, e); };

function deck(R, i0, i1) { // the road itself, with a kerb on either side; drawn with the material of the land
  const P = [], N = [], A = [], I = [], X = [[-EDGE, 0.16], [-WIDE - 0.02, 0.16], [-WIDE, 0], [0, 0], [WIDE, 0], [WIDE + 0.02, 0.16], [EDGE, 0.16]], w = X.length; let n = 0;
  for (let i = i0; ; i = Math.min(i1, i + 6)) { const p = R[i]; for (const [s, y] of X) { P.push(...spot(p, s, y)); N.push(0, 1, 0); A.push(0, s, 20000 + i); } n++; if (i === i1) break; }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); return g;
}
function frame(R, i0, i1, mid) { // what is seen from afar: girders, piers and walls
  const T = []; for (let i = i0; i < i1; i += 12) { const a = R[i], b = R[Math.min(i1, i + 12)], low = Math.min(a.y - a.g, b.y - b.g) < 5; for (const sd of [-1, 1]) { const h = low ? 7 : 1.7; T.push(beam(spot(a, sd * (EDGE - 0.15), 0.1 - h / 2), spot(b, sd * (EDGE - 0.15), 0.1 - h / 2), 0.3, h, low ? CON : DARK), beam(spot(a, sd * (EDGE + 0.02), -0.35), spot(b, sd * (EDGE + 0.02), -0.35), 0.06, 0.14, BLUE, 2)); } T.push(beam(spot(a, 0, -1.3), spot(b, 0, -1.3), EDGE * 2 - 0.6, 0.3, DARK)); }
  for (let i = i0; i < i1; i += 80) { const p = R[i]; if (Math.abs(i - mid) < TOWER + SPAN - 20 || p.y - p.g < 5) continue; const h = p.y - p.g + 4; for (const s of [-6, 6]) T.push(on(box(2.4, h, 2.4, 0, -h - 1.4, 0, CON), p, s)); T.push(on(box(18, 1.6, 3, 0, -3, 0, CON), p, 0), on(box(18, 2.4, 5, 0, -p.y - 1, 0, CON), p, 0)); }
  return mergeGeometries(T);
}
function fine(R, i0, i1) { // rails and lamps, near at hand
  const T = []; for (const sd of [-1, 1]) for (let i = i0; i < i1; i += 4) { const a = R[i], b = R[Math.min(i1, i + 4)]; if (!a.r || !b.r) continue; for (const [y, h] of [[0.55, 0.26], [0.95, 0.12], [1.25, 0.12]]) T.push(beam(spot(a, sd * 9.45, y), spot(b, sd * 9.45, y), 0.1, h, STEEL)); T.push(on(box(0.14, 1.3, 0.2, 0, 0.1, 0, DARK), a, sd * 9.6)); if (i % 12 < 4) T.push(on(box(0.1, 0.12, 0.12, 0, 0.72, 0, sd > 0 ? '#ffb347' : '#ffffff', 0, 2), a, sd * 9.42)); }
  for (let i = Math.ceil((i0 - 30) / 50) * 50 + 30; i < i1; i += 50) { const p = R[i]; if (p.r) for (const sd of [-1, 1]) T.push(on(box(0.2, 9, 0.2, 0, 0.1, 0, DARK), p, sd * 10), on(box(3, 0.14, 0.16, -sd * 1.4, 9, 0, DARK), p, sd * 10), on(box(1, 0.1, 0.34, -sd * 2.6, 8.9, 0, WARM, 0, 2), p, sd * 10)); }
  return T.length ? mergeGeometries(T) : null;
}
function towers(R, mid) { // two gates of steel, 150 m high, and the cables that carry the deck
  const T = [], top = 150, at = (k) => R[Math.round(mid + k)]; for (const k of [-TOWER, TOWER]) {
    const p = at(k), base = -p.y - 2; for (const sd of [-1, 1]) { for (const [a, b, w] of [[base, 6 - p.y, 11], [6 - p.y, -2, 7], [-2, 45, 6], [45, top - p.y, 5]]) T.push(on(box(w * 0.62, b - a, w, 0, a, 0, a === base ? CON : STEEL), p, sd * 13.4)); for (const z of [-1, 1]) T.push(on(box(0.25, top - p.y - 4, 0.25, 0, 2, z * 2.6, BLUE, 0, 2), p, sd * 11.8)); T.push(on(box(1.2, 1.4, 1.2, 0, top - p.y, 0, '#ff2a1c', 0, 2), p, sd * 13.4)); }
    for (const y of [-6, 34, 66, top - p.y - 7]) T.push(on(box(24, 5, 3.4, 0, y, 0, STEEL), p, 0)); for (const y of [39.2, 71.2]) for (const s of [-1, 1]) T.push(beam(spot(p, -11.5, s > 0 ? y : y + 27), spot(p, 11.5, s > 0 ? y + 27 : y), 1.1, 1.1, STEEL)); T.push(on(box(23, 0.4, 0.3, 0, 33.4, 1.75, BLUE, 0, 2), p, 0), on(box(23, 0.4, 0.3, 0, 33.4, -1.75, BLUE, 0, 2), p, 0)); }
  const y = (k) => { const a = Math.abs(k), low = at(0).y + 5; if (a <= TOWER) return low + (top - low) * (k / TOWER) ** 2; const t = (a - TOWER) / SPAN, e = at(Math.sign(k) * (TOWER + SPAN)).y + 1; return top + (e - top) * t - 26 * t * (1 - t); };
  const ST = 20, w = (k, sd) => { const p = at(k); return [p.x + Math.cos(p.h) * sd * 10.2, y(k), p.z - Math.sin(p.h) * sd * 10.2]; }; for (const sd of [-1, 1]) for (let k = -TOWER - SPAN; k < TOWER + SPAN; k += ST) { const a = w(k, sd), b = w(k + ST, sd); T.push(beam(a, b, 0.75, 0.75, STEEL)); const p = at(k); if (a[1] - p.y > 2.5 && Math.abs(Math.abs(k) - TOWER) > 6) T.push(on(box(0.16, a[1] - p.y, 0.16, 0, 0.1, 0, STEEL), p, sd * 10.2)); T.push(box(0.5, 0.5, 0.5, a[0], a[1] + 0.45, a[2], WARM, 0, 2)); }
  return mergeGeometries(T);
}

export class Bridge {
  constructor(scene, gm, sm) { this.list = []; this.steps = this.build(scene, gm, sm); this.finish(); }
  static * inSteps(scene, gm, sm) { const B = Object.create(Bridge.prototype); B.list = []; yield* B.build(scene, gm, sm); return B; } // the same bit by bit
  finish() { while (!this.steps.next().done); this.steps = null; }
  * build(scene, gm, sm) {
    const R = theBridge(), n = R.length - 1, mid = Math.round(R.length / 2), G = (this.group = new THREE.Group()); G.visible = false; scene.add(G); const add = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; G.add(o); return o; };
    for (let i = 0; i < n; i += 240) { const e = Math.min(n, i + 240), c = R[Math.min(n, i + 120)]; yield; const f = fine(R, i, e); yield; this.list.push({ x: c.x, z: c.z, top: Math.max(R[i].y, c.y, R[e].y) + 24, road: add(deck(R, i, e), gm, false), body: add(frame(R, i, e, mid), sm, false), fine: f && add(f, sm, true) }); } yield; add(towers(R, mid), sm, true);
    const H = []; for (let i = 80; i < n - 34; i += 50) for (const sd of [-1, 1]) H.push(...spot(R[i], sd * 7.4, 8.9)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(H, 3)); const o = new THREE.Points(g, haloMaterial()); o.renderOrder = 5; G.add(o);
  }
  update(cam, E = null) { if (E && this.q === E.seq) return; this.q = E ? E.seq : -1; for (const o of this.list) { const d = Math.hypot(o.x - cam.x, o.z - cam.z), see = !(E && d > 250 && E.hz.hides(o.x, o.top, o.z, 140)); o.road.visible = o.body.visible = see; if (o.fine) { o.fine.visible = d < 900 && see; o.fine.castShadow = d < 260; } } }
}
