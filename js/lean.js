// How a motorcycle carries itself. It lies into a bend exactly as far as the forces on it ask for, lifts its front wheel when it pulls hard and
// goes light at the back when it brakes. Worked out from the motion alone, so it is the same for the player, rivals, friends and the replay.
const G = 9.81, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (r, dt) => 1 - Math.exp(-dt * r);
export function lean(c, dt, boost = c.nitroOn || c.boost > 0) {
  const S = c.spec.bike, b = (c.bk ||= { lean: 0, v: 0, whl: 0, wv: 0, tuck: 0, foot: 1, vf: c.vf || 0, a: 0, hang: 0, steer: 0 }); if (!(dt > 0)) return b;
  const q = c.q, w = c.w, up = [2 * (q.x * q.y - q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z + q.w * q.x)], lf = [1 - 2 * (q.y * q.y + q.z * q.z), 2 * (q.x * q.y + q.w * q.z)], on = c.contacts > 0, vf = c.vf || 0;
  const turn = w.x * up[0] + w.y * up[1] + w.z * up[2], rise = Math.max(G * 0.55, G * up[1] + (on ? Math.max(0, (c.load || G) - G) * 0.35 : 0)); // the sideways pull against the weight on the tyres
  const want = c.wrecked ? Math.sign(b.lean || 1) * 1.36 : on ? clamp(Math.atan2(vf * turn + G * lf[1], rise), -S.max, S.max) : b.lean * 0.6 - turn * 0.15; const k = S.quick * (on ? 1 : 0.4), h = Math.min(dt, 0.04); b.v += ((want - b.lean) * k * k - b.v * 1.9 * k) * h; b.lean = clamp(b.lean + b.v * h, -1.4, 1.4);
  const a = clamp((vf - b.vf) / dt, -30, 30); b.vf = vf; b.a += (a - b.a) * ease(9, dt); const pull = on ? Math.max(0, b.a - 8.5) * 0.038 + (boost && vf > 5 ? 0.14 : 0) : 0, dive = on && vf > 8 ? Math.max(0, -b.a - 9.5) * 0.02 : 0;
  const lift = c.wrecked ? 0 : on ? clamp(pull * clamp(1.35 - vf / 75, 0.25, 1) * (1 - Math.min(1, Math.abs(b.lean) * 1.3)), 0, S.whl) - Math.min(0.15, dive) : b.whl * 0.7; b.wv += ((lift - b.whl) * 30 - b.wv * 9.5) * h; b.whl = clamp(b.whl + b.wv * h, -0.2, 0.9); if (on && b.whl > -0.002 && b.whl < 0.002 && lift === 0) b.wv *= 0.5;
  b.tuck += ((on && b.a > -3 && Math.abs(b.lean) < 0.5 ? clamp((vf - 24) / 26, 0, 1) : 0) - b.tuck) * ease(2.4, dt); b.foot += ((on && Math.abs(vf) < 1.3 ? 1 : 0) - b.foot) * ease(vf < 1.3 ? 4 : 9, dt); b.hang += (clamp(b.lean / 0.75, -1, 1) - b.hang) * ease(5, dt); b.steer += ((c.steer || 0) - b.steer) * ease(14, dt); b.brake = b.a < -4 ? 1 : 0;
  return b;
}
