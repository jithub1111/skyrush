// The rider of a motorcycle: racing leathers and a full-face helmet of our own (tools/rider, on a body from Microsoft Rocketbox, MIT licence).
// Nothing here is recorded: the hips sit on the seat, the back leans as the bike asks, and arms and legs are led to the grips and pegs of whichever bike it is.
import * as THREE from 'three'; import { raw, picture } from './body.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion; let D = null, job = null;
export const riderReady = () => !!D, riderParts = () => D;
export function loadRider() {
  return (job ||= fetch('./models/rider/rider.json').then((r) => { if (!r.ok) throw new Error('rider'); return r.json(); }).then(async (d) => {
    const geo = (p, skin) => { const n = p.n, P = raw(p.pos, Uint16Array), U = raw(p.uv, Uint16Array), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) pos[i] = (p.lo[i % 3] + P[i] / 65535 * p.sz[i % 3]) * 0.01; for (let i = 0; i < n * 2; i++) uv[i] = U[i] / 65535; const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(raw(p.nor, Int8Array), 3, true), uv: new THREE.BufferAttribute(uv, 2), ...(skin ? { skinIndex: new THREE.BufferAttribute(raw(p.ji, Uint8Array), 4), skinWeight: new THREE.BufferAttribute(raw(p.jw, Uint8Array), 4, true) } : {}) };
      return p.idx.map((s) => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(raw(s, Uint16Array), 1)); g.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.4); return g; }); };
    const pics = Object.fromEntries(await Promise.all(Object.entries(d.pics).map(async ([k, s]) => [k, await picture(s, true)]))), inv = d.inv.map((m) => { const o = new THREE.Matrix4().fromArray(m); o.elements[12] *= 0.01; o.elements[13] *= 0.01; o.elements[14] *= 0.01; return o; });
    const ix = Object.fromEntries(d.bones.map((b, i) => [b.n, i])), at = d.bones.map((b) => new V3().fromArray(d.C[b.n]).multiplyScalar(0.01)), rq = inv.map((m) => { const q = new Q4(); m.clone().invert().decompose(new V3(), q, new V3()); return q; });
    const suit = geo(d.suit, true), arms = armsOf(suit[0], new Set(d.bones.map((b, i) => (/Arm|arm|Hand/.test(b.n) ? i : -1))));
    D = { suit, arms, helmet: geo(d.helmet, false), pics, inv, ix, at, rq, par: d.bones.map((b) => b.p), fist: new V3().fromArray(d.fist).multiplyScalar(0.01), knuck: new V3().fromArray(d.knuck).normalize() }; return D;
  }).catch((e) => { job = null; throw e; }));
}
function armsOf(g, set) { // all that the rider sees of themselves when looking out of the helmet
  const J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = J.count, ok = new Uint8Array(n), I = g.index.array, l = []; for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) if (set.has(J.array[i * 4 + k])) s += W.array[i * 4 + k]; ok[i] = s > 150 ? 1 : 0; }
  for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) l.push(I[i], I[i + 1], I[i + 2]); const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(l); o.boundingSphere = g.boundingSphere; return o;
}
// the pictures hold brightness, how much of a spot is painted, and roughness; the paint is the bike's own colour. The visor is the one very smooth thing
function leather(map, normal, color) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: normal, roughness: 1, metalness: 0 }), u = { value: new THREE.Color(color) }; m.name = 'Leather'; m.userData.paint = u; m.defines.LOCAL_PROBE = 1; m.customProgramCacheKey = () => 'leather';
  m.onBeforeCompile = (sh) => { sh.uniforms.uPaint = u; sh.fragmentShader = 'uniform vec3 uPaint; float lRough, lMetal;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec4 lt = texture2D(map, vMapUv); float ll = pow(lt.r, 2.2); lRough = lt.b; lMetal = 0.0; vec3 lc = mix(vec3(ll), uPaint * (0.12 + ll), lt.g); if (lt.b < 0.09) { lc = vec3(0.16, 0.18, 0.24); lMetal = 0.9; } diffuseColor.rgb *= lc;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(0.05, lRough);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lMetal;'); };
  return m;
}
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _f = new V3(), _g = new V3(), _h = new V3(), _q = new Q4(), _r = new Q4(), _s = new Q4(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const frame = (m, d, f) => { _e.copy(f).addScaledVector(d, -f.dot(d)).normalize(); _f.crossVectors(d, _e); return m.makeBasis(d, _e, _f); }; // d along, f roughly in front
const turn = (out, d0, f0, d1, f1) => out.setFromRotationMatrix(frame(_m1, d1, f1).multiply(frame(_m2, d0, f0).transpose())); // the rotation that brings one pair of directions onto the other
const mix = (a, b, k) => a + (b - a) * k;
export class Rider {
  constructor(S, color) { // S: spec.bike
    this.S = S; this.root = new THREE.Group(); this.root.name = 'Rider'; const n = D.at.length; this.bones = D.at.map(() => { const b = new THREE.Bone(); this.root.add(b); return b; }); // the bones lie side by side: every one gets its place directly
    this.p = D.at.map((v) => v.clone()); this.q = D.rq.map((q) => q.clone()); this.d = Array.from({ length: n }, () => new Q4()); this.mats = [leather(D.pics.suit, D.pics.suit_n, color), leather(D.pics.helmet, D.pics.helmet_n, color)];
    this.suit = new THREE.SkinnedMesh(D.suit[0], this.mats[0]); this.root.add(this.suit); this.suit.bind(new THREE.Skeleton(this.bones, D.inv), new THREE.Matrix4()); this.suit.boundingSphere = new THREE.Sphere(new V3(0, 1, 0), 1.3); this.helmet = new THREE.Mesh(D.helmet[0], this.mats[1]); D.inv[D.ix.Head].decompose(this.helmet.position, this.helmet.quaternion, this.helmet.scale); this.bones[D.ix.Head].add(this.helmet);
    for (const m of [this.suit, this.helmet]) m.castShadow = true; this.axis = new V3(0, Math.cos(S.rake), -Math.sin(S.rake)); this.head = new V3().fromArray(S.head); this.t = Math.random() * 9; this.pose({ lean: 0, whl: 0, tuck: 0, foot: 0, hang: 0, steer: 0 });
  }
  paint(c) { for (const m of this.mats) m.userData.paint.value.set(c); }
  level(k, eyes) { const f = eyes ? 2 : k >= 2 ? 1 : 0; if (f === this.lv) return; this.lv = f; this.suit.geometry = eyes ? D.arms : D.suit[f]; this.helmet.visible = !eyes; if (!eyes) this.helmet.geometry = D.helmet[f]; }
  fk(i) { const p = D.par[i]; if (p < 0) return; _q.copy(this.d[p]); this.p[i].copy(D.at[i]).sub(D.at[p]).applyQuaternion(_q).add(this.p[p]); } // d: how far a bone is turned away from its rest, in the bike's own axes
  pose(b, dt = 0.016) {
    const S = this.S, T = S.at, I = D.ix, d = this.d, p = this.p, P = this.P ||= {}; this.t += dt; const hang = b.hang || 0, up = Math.max(0, b.whl) * 0.55 + (b.brake ? 0.10 : 0); P.b = (P.b || 0) + (up - (P.b || 0)) * Math.min(1, dt * 6);
    const A = mix(S.sit, S.tuck, b.tuck) - P.b + Math.sin(this.t * 1.7) * 0.008, roll = -0.20 * hang; // forward, and into the bend
    // hips: on the seat, moved to the inside of a bend, further back when tucked in
    const hip = _g.set(T.seat[0] + 0.085 * hang, T.seat[1] + 0.085 - 0.012 * Math.abs(hang), T.seat[2] - 0.09 * b.tuck * S.tuck + 0.01); p[I.root].copy(hip); p[I.Pelvis].copy(hip);
    const set = (n, a, r, y = 0) => d[I[n]].setFromAxisAngle(Z, r).multiply(_r.setFromAxisAngle(X, a)).multiply(_s.setFromAxisAngle(Y, y)); set('root', A * 0.55, roll * 0.4, 0.12 * hang); d[I.Pelvis].copy(d[I.root]); this.fk(I.Spine); set('Spine', A * 0.78, roll * 0.6); this.fk(I.Spine1); set('Spine1', A * 0.98, roll * 0.85); this.fk(I.Spine2); set('Spine2', A * 1.12, roll); this.fk(I.Neck);
    const hr = Math.max(-0.5, Math.min(0.5, b.lean * 0.42)), hy = 0.30 * hang, hp = 0.10 + 0.16 * b.tuck - Math.max(0, b.whl) * 0.2; set('Neck', mix(A, hp, 0.62), mix(roll, hr, 0.5), hy * 0.4); this.fk(I.Head); set('Head', hp, hr, hy); // the head stays level and looks into the bend
    for (const s of ['L_', 'R_']) {
      const sg = s === 'L_' ? 1 : -1, C = I[s + 'Clavicle'], U = I[s + 'UpperArm'], F = I[s + 'Forearm'], H = I[s + 'Hand']; this.fk(C); set(s + 'Clavicle', A * 1.12 + 0.10, roll, sg * -0.16); this.fk(U); if (b.eyes) p[U].set(sg * 0.20 + 0.07 * hang, T.grip[1] + 0.24, T.grip[2] - 0.45); // out of the helmet only the arms are drawn, from just behind the eye
      // the hand closes round the grip: index finger inwards, wrist behind and a little above it
      const g = _a.set(T.grip[0] * sg, T.grip[1], T.grip[2]).sub(this.head).applyQuaternion(_q.setFromAxisAngle(this.axis, b.steer || 0)).add(this.head), along = _b.subVectors(g, p[U]).normalize(); along.y = along.y * 0.55 - 0.12; along.x *= 0.35; along.normalize();
      const kn = _c.set(-sg, 0.02, 0.16).applyQuaternion(_q), f0 = _d.copy(D.fist).sub(D.at[I.L_Hand]); f0.x *= sg; const k0 = _h.copy(D.knuck); k0.x *= sg; const fl = f0.length(); turn(d[H], _e.copy(f0).normalize().clone(), k0, along.clone(), kn); const wrist = g.sub(f0.applyQuaternion(d[H])), h1 = kn.clone();
      this.limb(U, F, H, wrist, _c.set(sg * 0.80, -0.62 - 0.15 * b.tuck, -0.30), _d.set(0, 0, -1), h1, 0.55); p[H].copy(wrist);
    }
    for (const s of ['L_', 'R_']) {
      const sg = s === 'L_' ? 1 : -1, H = I[s + 'Thigh'], K = I[s + 'Calf'], F = I[s + 'Foot'], O = I[s + 'Toe0']; this.fk0(H, I.root); const inn = Math.max(0, sg * hang), down = s === 'L_' ? b.foot || 0 : 0, low = T.peg[2] > 0; // feet forward on a cruiser
      const ank = _a.set(sg * T.peg[0] * 1.0 + sg * 0.012, T.peg[1] + (low ? 0.125 : 0.085), T.peg[2] - (low ? 0.05 : 0.115)); if (down > 0.001) ank.lerp(_b.set(0.33, 0.115 + Math.max(0, 0) , T.peg[2] + (low ? -0.12 : 0.10)), down);
      set(s + 'Foot', mix(low ? -0.12 : 0.36, 0.04, down), 0, sg * mix(0.10 + inn * 0.25, 0.2, down)); d[O].copy(d[F]);
      this.limb(H, K, F, ank, _c.set(sg * mix(0.24 + 0.62 * inn, 0.5, down), 0.55, 1), Z, null, 0); p[F].copy(ank); this.fk(O);
    }
    const B = this.bones; for (let i = 0; i < B.length; i++) { B[i].position.copy(p[i]); B[i].quaternion.copy(d[i]).multiply(D.rq[i]); }
  }
  fk0(i, j) { this.p[i].copy(D.at[i]).sub(D.at[j]).applyQuaternion(this.d[j]).add(this.p[j]); }
  // two bones and a goal: a -> b -> c, the middle joint keeps to the side of pole. f0: which way that side was at rest
  limb(A, B, C, goal, pole, f0, hand, share) {
    const p = this.p, a = p[A], la = D.at[A].distanceTo(D.at[B]), lb = D.at[B].distanceTo(D.at[C]), dir = _d.clone().subVectors(goal, a), l = dir.length(); dir.divideScalar(l || 1); const e = Math.min(Math.max(l, Math.abs(la - lb) + 0.01), (la + lb) * 0.9985), side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), x = (la * la - lb * lb + e * e) / (2 * e), h = Math.sqrt(Math.max(0, la * la - x * x));
    const rest = f0.clone(), u0 = D.at[B].clone().sub(D.at[A]).normalize(), v0 = D.at[C].clone().sub(D.at[B]).normalize(); p[B].copy(a).addScaledVector(dir, x).addScaledVector(side, h); if (e < l) goal.copy(a).addScaledVector(dir, e); const u1 = p[B].clone().sub(a).normalize(), v1 = goal.clone().sub(p[B]).normalize();
    turn(this.d[A], u0, rest, u1, side); if (hand) { const s2 = side.clone().addScaledVector(v1, -side.dot(v1)).normalize().negate().multiplyScalar(1 - share).addScaledVector(hand.clone().addScaledVector(v1, -hand.dot(v1)).normalize(), share); turn(this.d[B], v0, Z, v1, s2); } else turn(this.d[B], v0, rest, v1, side); // the forearm turns half way with the hand
  }
  dispose() { for (const m of this.mats) m.dispose(); this.suit.skeleton.dispose(); this.root.removeFromParent(); }
}
