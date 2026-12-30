// Jumps. While a car is in the air the game looks for the road it is flying towards, brings a very fast jump down on the
// landing instead of far beyond it, carries a slightly short one over the edge, and lines the car up with the road.
// The player can also turn the car over: flips, rolls and spins, which level out again as soon as the buttons are let go.
import * as THREE from 'three';
const V3 = THREE.Vector3, G = 9.81, _p = new V3(), _x = new V3(), _y = new V3(), _z = new V3(), _w = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

// the stretch of road ahead that a car flying straight on from p along (dx, dz) could land on: { a, b } in metres, i = sample to aim for
export function landing(path, idx, p, dx, dz, reach = 420) {
  const S = path.samples, n = S.length, half = path.W / 2 - 1.2 + (path.track.float ? 45 : 0), at = (k) => (path.closed ? (idx + k) % n : idx + k); let gap = -1;
  for (let k = 0; k < 110; k++) { const i = at(k); if (i >= n) break; if (S[i].brk) { gap = k; break; } }
  const from = gap >= 0 ? gap : 1; let a = -1, b = -1, y0 = 0; const ks = [];
  for (let k = from; k < from + reach; k++) {
    const i = at(k); if (i >= n) break; const s = S[i], x = s.p.x - p.x, z = s.p.z - p.z, d = x * dx + z * dz, l = Math.abs(x * dz - z * dx); if (d < 4) continue;
    const ok = l < half && s.T.x * dx + s.T.z * dz > 0.82 && !s.pipe && s.U.y > 0.7 && !(s.brk && k > from); if (!ok) { if (a >= 0) break; if (gap >= 0 && k > from + 25) break; continue; }
    if (a < 0) { a = d; y0 = s.T.y; } else if (b - a > 40 && s.T.y > y0 + 0.07 && s.T.y > 0.07) break; // the next kicker is not a place to land
    b = d; ks.push(i, d);
  }
  return a < 0 ? null : { a, b, at: (d) => { let j = 0; while (j + 2 < ks.length && ks[j + 3] <= d) j += 2; return S[ks[j]]; } };
}

// how hard (in g) to pull a car down that leaves with speed vh along the ground and vy upwards, so that it comes down on that road
const needed = (L, y0, vh, vy) => (d) => { const t = d / vh, y = L.at(d).p.y + 0.7 - y0; return 2 * (vy * t - y) / (t * t) / G; };
function pull(L, need, lo = 0.7) { const far = L.a + (L.b - L.a) * 0.7, gf = need(far), gn = need(Math.min(far, L.a + 5)); return gf > 1 ? Math.min(2.4, gf) : gn < 1 ? Math.max(lo, gn) : 1; }

// height above the ground plane at a distance d past the lip, for a car that leaves the jump at sample j with speed v
export function arc(path, j, v) {
  const lip = path.samples[j - 1], h = Math.hypot(lip.T.x, lip.T.z), dx = lip.T.x / h, dz = lip.T.z / h, L = landing(path, j - 1, lip.p, dx, dz); if (!L) return null;
  const y0 = lip.p.y + 0.7, vh = v * h, vy = v * lip.T.y, g = G * pull(L, needed(L, y0, vh, vy), path.track.float); return { a: L.a, dx, dz, y: (d) => y0 + vy * d / vh - g * d * d / (2 * vh * vh), slope: (d) => vy / vh - g * d / (vh * vh) };
}

export function flight(car, path, idx, dt) {
  if (car.contacts > 0 || !path) { car.airG = 1; car.flyT = 0; car.land = null; return; }
  car.landT = Math.max(0, (car.landT || 0) - dt); if ((car.flyT -= dt) > 0) return; car.flyT = 0.12; car.airG = 1; car.land = null;
  const v = car.vel, vh = Math.hypot(v.x, v.z); if (vh < 14 || path.samples[idx]?.pipe) return;
  const L = landing(path, idx, car.pos, v.x / vh, v.z / vh); if (!L) return;
  const need = needed(L, car.pos.y, vh, v.y), far = L.a + (L.b - L.a) * 0.7; car.airG = pull(L, need, path.track.float);
  let d = far; for (let k = 0; k < 24; k++) { const q = L.a + (far - L.a) * k / 23; if (need(q) <= car.airG + 0.01) { d = q; break; } }
  car.land = L.at(d); car.landT = d / vh;
  if (path.track.float && car.landT > 0.3) { // giant jumps: two degrees off the ramp are ten metres at the other end, so a car that would just miss the road is carried back over its edge
    const s = car.land, lat = (car.pos.x + v.x * car.landT - s.p.x) * s.R.x + (car.pos.z + v.z * car.landT - s.p.z) * s.R.z, over = Math.abs(lat) - (path.W / 2 - 3); if (over > 0) { const k = -Math.sign(lat) * Math.min(1.6, over / car.landT); v.x += s.R.x * k; v.z += s.R.z * k; }
  }
}

// rotation in the air for the player's car; adds torque to T
export function airControl(car, dt, inp, T) {
  const I = car.I; _q.copy(car.q).invert(); _w.copy(car.w).applyQuaternion(_q); const h = car.held;
  if (car.airTime < 0.02) { h.g = inp.throttle > 0.1; h.b = inp.brake > 0.1; h.s = Math.abs(inp.steer) > 0.2; h.d = inp.handbrake; car.side = 0; car.turned.set(0, 0, 0); }
  if (inp.throttle < 0.1) h.g = false; if (inp.brake < 0.1) h.b = false; if (Math.abs(inp.steer) < 0.2) h.s = false; if (!inp.handbrake) h.d = false; // a button held since the ramp only counts once it is pressed again
  car.turned.addScaledVector(_w, dt); const s = h.s ? 0 : inp.steer, spin = inp.handbrake && !h.d; if (Math.abs(s) > 0.2) car.spinTo = Math.sign(s);
  { const v = car.vel, l = Math.hypot(v.x, v.z); if (l > 12 && !spin) { const wide = car.landT > 2 ? 11 : 6, to = Math.max(-wide, Math.min(wide, (car.side || 0) + inp.steer * (wide - 1) * dt)), k = (to - (car.side || 0)) / l; car.side = to; v.x += v.z * k; v.z -= v.x * k; } } // the arrows also move the car a little to the side, to line up with the landing
  const px = Math.max(-1, Math.min(1, (h.b ? 0 : inp.brake) - (h.g ? 0 : inp.throttle) + (car.spec.bike ? inp.fwd || 0 : 0))), pz = spin ? 0 : -s, py = spin ? (car.spinTo || 1) : inp.yaw || 0; const lean = Math.acos(Math.max(-1, Math.min(1, _p.set(0, 1, 0).applyQuaternion(car.q).dot(car.land ? car.land.U : _y.set(0, 1, 0))))), nose = _p.set(0, 0, 1).applyQuaternion(car.q).dot(_y.copy(car.vel).normalize());
  const late = car.safe && car.land && car.landT < 0.4 + Math.max(lean, nose < 0.5 ? 1.6 : 0) / 5; // steering help also stops a trick in time to land it
  car.tricking = !late && car.airTime > 0.1 && Math.abs(px) + Math.abs(py) + Math.abs(pz) > 0.2;
  if (car.tricking) _x.set((px * 5.6 - _w.x) * I.x * 9, (py * 5.4 - _w.y) * I.y * 9, (pz * 6 - _w.z) * I.z * 9);
  else if (car.airTime > 0.12) { // level out towards the landing, nose along the flight path
    const L = car.land; _y.copy(L ? L.U : _p.set(0, 1, 0)); _z.copy(car.vel); if (L) _z.normalize().lerp(L.T, 0.5); _z.addScaledVector(_y, -_z.dot(_y)); if (_z.lengthSq() < 1e-6) return; _z.normalize(); _x.crossVectors(_y, _z);
    _q.multiply(new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z))); if (_q.w < 0) { _q.x *= -1; _q.y *= -1; _q.z *= -1; _q.w *= -1; } // the turn still to make, in the car's own frame
    const a = 2 * Math.acos(Math.min(1, _q.w)), k = a > 1e-4 ? a / Math.sin(a / 2) : 2, st = car.airTime < 0.35 ? 10 : 62; _x.set((_q.x * k * st - _w.x * 14) * I.x, (_q.y * k * st - _w.y * 14) * I.y, (_q.z * k * st - _w.z * 14) * I.z);
  } else return;
  T.add(_x.applyQuaternion(car.q));
  // count whole turns
  const t = car.turned; for (const [k, v, one] of [['x', t.x, t.x > 0 ? 'Front flip' : 'Backflip'], ['z', t.z, 'Barrel roll'], ['y', t.y, '360 spin']]) { const n = Math.floor((Math.abs(v) + 0.7) / (2 * Math.PI)); if (n > (car.turns[k] || 0)) { car.turns[k] = n; car.tricks.push({ name: (['', '', 'Double ', 'Triple '][n] ?? n + '× ') + one.toLowerCase(), n }); } else if (n === 0 && car.airTime < 0.1) car.turns[k] = 0; }
}
