// Engine voices. Each car's sound is built from its own firing pattern: every cylinder fires a pressure pulse into an
// exhaust made of resonant pipes, at several engine speeds, on and off the throttle. The game blends between those loops.
export const VOICES = {
  // fire: when each cylinder fires (fraction of two crank turns) and how hard; pipe: exhaust lengths (s); body: resonances [Hz, gain, width]
  comet: { name: 'Flat six', idle: 1000, max: 9200, fire: even(6, [1, 0.9, 0.97, 0.92, 1, 0.88]), pipe: [0.0041, 0.0029], fb: 0.62, body: [[330, 1.0, 2.2], [980, 0.9, 3], [2300, 0.45, 3]], bite: 0.9, rasp: 0.32, growl: 0.35, pops: 0.7, level: 1 },
  brute: { name: 'Cross-plane V8', idle: 780, max: 7400, fire: [[0, 1], [0.125, 0.62], [0.25, 0.95], [0.375, 0.7], [0.5, 0.58], [0.625, 1], [0.75, 0.66], [0.875, 0.9]], pipe: [0.0078, 0.0061], fb: 0.7, body: [[118, 1.5, 1.6], [270, 1.1, 2], [720, 0.55, 2.5]], bite: 0.6, rasp: 0.2, growl: 0.85, pops: 1, level: 1.1 },
  wasp: { name: 'Small flat-plane V8', idle: 1100, max: 10000, fire: even(8, [1, 0.8, 0.95, 0.85, 1, 0.8, 0.9, 0.85]), pipe: [0.0034, 0.0025], fb: 0.58, body: [[420, 1.1, 2], [1250, 1.0, 3], [2900, 0.4, 3]], bite: 1, rasp: 0.42, growl: 0.25, pops: 0.6, level: 0.9 },
  vortex: { name: 'Hybrid turbo V6', idle: 1300, max: 11000, fire: [[0, 1], [0.13, 0.9], [0.333, 0.96], [0.463, 0.88], [0.667, 1], [0.797, 0.9]], pipe: [0.0052, 0.0036], fb: 0.55, body: [[240, 1.1, 1.8], [760, 0.9, 2.5], [1900, 0.6, 3]], bite: 0.8, rasp: 0.26, growl: 0.5, pops: 0.8, turbo: 1, whine: 0.35, level: 1 },
  ridge: { name: 'Turbo five', idle: 900, max: 7800, fire: even(5, [1, 0.72, 0.94, 0.8, 0.9]), pipe: [0.0066, 0.0047], fb: 0.68, body: [[165, 1.3, 1.8], [430, 1.1, 2.2], [1150, 0.6, 3]], bite: 0.75, rasp: 0.28, growl: 0.65, pops: 1.2, turbo: 1.3, level: 1.05 },
  aurora: { name: 'Twin electric motors', idle: 0, max: 16000, ev: true, level: 1 },
  // the Italian family: a V10 with its uneven edge, three V12s from smooth to savage, and a flat-plane V8 that revs like nothing else
  fiamma: { name: 'Flat-plane V8', idle: 1000, max: 9100, fire: even(8, [1, 0.78, 0.97, 0.82, 1, 0.76, 0.95, 0.84]), pipe: [0.0038, 0.0029], fb: 0.62, body: [[360, 1.2, 2], [1080, 1.05, 3], [2600, 0.5, 3]], bite: 1, rasp: 0.36, growl: 0.35, pops: 0.9, level: 1 },
  brio: { name: 'V10', idle: 950, max: 8600, fire: even(10, [1, 0.74, 0.96, 0.8, 0.92, 0.7, 1, 0.78, 0.94, 0.72]), pipe: [0.0046, 0.0035], fb: 0.64, body: [[250, 1.25, 1.8], [810, 1.0, 2.6], [2050, 0.5, 3]], bite: 0.95, rasp: 0.34, growl: 0.5, pops: 1, level: 1.02 },
  notte: { name: 'V12', idle: 900, max: 7800, fire: even(12, [1, 0.88, 0.96, 0.84, 1, 0.9, 0.94, 0.86, 1, 0.85, 0.95, 0.89]), pipe: [0.0056, 0.0043], fb: 0.66, body: [[190, 1.35, 1.7], [560, 1.0, 2.4], [1500, 0.5, 3]], bite: 0.8, rasp: 0.24, growl: 0.6, pops: 0.8, level: 1.02 },
  toro: { name: 'V12', idle: 950, max: 8600, fire: even(12, [1, 0.78, 0.95, 0.74, 1, 0.82, 0.92, 0.76, 1, 0.75, 0.96, 0.8]), pipe: [0.0050, 0.0037], fb: 0.66, body: [[215, 1.3, 1.8], [690, 1.1, 2.5], [1850, 0.55, 3]], bite: 0.95, rasp: 0.32, growl: 0.6, pops: 1.2, level: 1.05 },
  tormenta: { name: 'Hybrid V12', idle: 1000, max: 9500, fire: even(12, [1, 0.82, 0.96, 0.8, 1, 0.84, 0.95, 0.8, 1, 0.82, 0.96, 0.83]), pipe: [0.0044, 0.0032], fb: 0.62, body: [[240, 1.2, 1.8], [830, 1.1, 2.6], [2200, 0.55, 3]], bite: 1, rasp: 0.3, growl: 0.5, pops: 1, whine: 0.3, level: 1.03 },
  monarch: { name: 'W16 with four turbos', idle: 750, max: 6700, fire: even(16, [1, 0.9, 0.82, 0.94, 0.86, 1, 0.8, 0.92, 0.98, 0.85, 0.9, 0.8, 1, 0.88, 0.84, 0.95]), pipe: [0.0083, 0.0064], fb: 0.7, body: [[96, 1.6, 1.5], [230, 1.2, 1.9], [640, 0.55, 2.6]], bite: 0.55, rasp: 0.18, growl: 0.9, pops: 0.6, turbo: 1.6, level: 1.08 },
  // big eights and what goes with them
  outlaw: { name: 'Flat-plane V8', idle: 950, max: 8250, fire: [[0, 1], [0.125, 0.8], [0.25, 0.9], [0.375, 0.76], [0.5, 1], [0.625, 0.78], [0.75, 0.94], [0.875, 0.72]], pipe: [0.0064, 0.0049], fb: 0.68, body: [[150, 1.4, 1.7], [390, 1.15, 2.1], [1050, 0.6, 2.8]], bite: 0.8, rasp: 0.3, growl: 0.75, pops: 1.1, level: 1.06 },
  coaster: { name: 'Small-block V8', idle: 720, max: 6300, fire: [[0, 1], [0.125, 0.56], [0.25, 0.9], [0.375, 0.74], [0.5, 0.5], [0.625, 1], [0.75, 0.62], [0.875, 0.86]], pipe: [0.0088, 0.0071], fb: 0.72, body: [[105, 1.6, 1.5], [240, 1.15, 1.9], [600, 0.5, 2.4]], bite: 0.55, rasp: 0.22, growl: 0.95, pops: 0.8, level: 1.08 },
  hammer: { name: 'Blown big-block V8', idle: 780, max: 6000, fire: [[0, 1], [0.125, 0.5], [0.25, 0.96], [0.375, 0.66], [0.5, 0.46], [0.625, 1], [0.75, 0.56], [0.875, 0.9]], pipe: [0.0094, 0.0078], fb: 0.74, body: [[88, 1.8, 1.4], [205, 1.3, 1.8], [540, 0.6, 2.4]], bite: 0.6, rasp: 0.28, growl: 1, pops: 1.4, whine: 0.75, level: 1.14 },
  lynx: { name: 'Supercharged V8', idle: 820, max: 6800, fire: [[0, 1], [0.125, 0.66], [0.25, 0.94], [0.375, 0.72], [0.5, 0.6], [0.625, 1], [0.75, 0.7], [0.875, 0.88]], pipe: [0.0070, 0.0054], fb: 0.7, body: [[135, 1.45, 1.6], [330, 1.2, 2], [900, 0.65, 2.6]], bite: 0.78, rasp: 0.32, growl: 0.8, pops: 1.7, whine: 0.4, level: 1.08 },
  summit: { name: 'Supercharged V8', idle: 760, max: 6500, fire: [[0, 1], [0.125, 0.6], [0.25, 0.95], [0.375, 0.68], [0.5, 0.56], [0.625, 1], [0.75, 0.66], [0.875, 0.9]], pipe: [0.0080, 0.0062], fb: 0.7, body: [[112, 1.5, 1.6], [275, 1.15, 2], [760, 0.55, 2.5]], bite: 0.62, rasp: 0.24, growl: 0.88, pops: 1.2, whine: 0.35, level: 1.06 },
  bastion: { name: 'Twin-turbo V8', idle: 700, max: 6900, fire: [[0, 1], [0.125, 0.54], [0.25, 0.92], [0.375, 0.7], [0.5, 0.52], [0.625, 1], [0.75, 0.6], [0.875, 0.94]], pipe: [0.0086, 0.0066], fb: 0.72, body: [[102, 1.65, 1.5], [250, 1.2, 1.9], [690, 0.55, 2.5]], bite: 0.6, rasp: 0.24, growl: 0.95, pops: 1.5, turbo: 0.8, level: 1.08 },
  regent: { name: 'W12 with two turbos', idle: 650, max: 6300, fire: even(12, [1, 0.92, 0.96, 0.9, 1, 0.93, 0.95, 0.9, 1, 0.91, 0.96, 0.92]), pipe: [0.0079, 0.0060], fb: 0.66, body: [[110, 1.4, 1.6], [280, 1.0, 2], [760, 0.45, 2.6]], bite: 0.45, rasp: 0.14, growl: 0.75, pops: 0.5, turbo: 1.1, level: 0.98 },
  // motorcycles: a screaming four, a twin with an uneven beat, one big cylinder, and a slow V-twin
  ronin: { name: 'Inline four', idle: 1400, max: 14500, fire: even(4, [1, 0.86, 0.95, 0.82]), pipe: [0.0031, 0.0023], fb: 0.6, body: [[470, 1.15, 2], [1350, 1.1, 2.8], [3200, 0.5, 3]], bite: 1, rasp: 0.38, growl: 0.25, pops: 0.9, level: 0.98 },
  shiden: { name: 'Inline four', idle: 1250, max: 13600, fire: even(4, [1, 0.72, 0.94, 0.68]), pipe: [0.0037, 0.0027], fb: 0.64, body: [[380, 1.25, 1.9], [1080, 1.05, 2.6], [2700, 0.5, 3]], bite: 0.95, rasp: 0.34, growl: 0.4, pops: 1.1, level: 1.02 },
  nomad: { name: 'Big twin', idle: 1150, max: 8900, fire: [[0, 1], [0.375, 0.92]], pipe: [0.0066, 0.0051], fb: 0.66, body: [[150, 1.45, 1.7], [410, 1.15, 2.1], [1150, 0.55, 2.8]], bite: 0.75, rasp: 0.28, growl: 0.75, pops: 0.8, level: 1.04 },
  dusty: { name: 'One big cylinder', idle: 1700, max: 11400, fire: [[0, 1]], pipe: [0.0049, 0.0038], fb: 0.6, body: [[230, 1.5, 1.7], [640, 1.25, 2.2], [1700, 0.6, 2.8]], bite: 1, rasp: 0.45, growl: 0.6, pops: 1.6, level: 1.06 },
  sentinel: { name: 'V-twin', idle: 820, max: 5700, fire: [[0, 1], [0.4375, 0.94]], pipe: [0.0098, 0.0081], fb: 0.74, body: [[84, 1.9, 1.4], [190, 1.4, 1.8], [500, 0.6, 2.4]], bite: 0.6, rasp: 0.26, growl: 1, pops: 1, level: 1.12 },
};
function even(n, amp) { return amp.map((a, i) => [i / n, a]); }

// the engine speeds the loops are made at, closer together low down where the ear notices more
export const steps = (v) => { const out = []; let r = v.idle; while (r < v.max * 0.92) { out.push(Math.round(r)); r *= 1.42; } out.push(v.max); return out; };

let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// one seamless loop at a fixed engine speed. load: 1 = foot down, 0 = lifted off
export function renderLoop(v, rpm, load, sr) {
  const cyc = 120 / rpm, turns = Math.max(4, Math.round(0.55 / cyc)), n = Math.round(turns * cyc * sr), x = new Float32Array(n), out = new Float32Array(n);
  seed = 11 + rpm + load * 5;
  // combustion pulses: a sharp rise, a fast fall, then the suction behind it, with a little unevenness from cycle to cycle
  const len = Math.floor(sr * Math.min(0.0075, cyc * 0.3)), hard = 0.35 + 0.65 * load;
  for (let k = 0; k < turns; k++) for (const [at, amp] of v.fire) {
    const jit = (rnd() - 0.5) * cyc * (load ? 0.004 : 0.012), s0 = (k + at) * cyc + jit, a = amp * hard * (1 + (rnd() - 0.5) * (load ? 0.12 : 0.35)) * (load || rnd() > 0.12 ? 1 : 0.2), rise = 0.05 + 0.1 * (1 - v.bite * load);
    for (let i = 0; i < len; i++) { const u = i / len, p = (u < rise ? u / rise : Math.exp(-(u - rise) * 7)) - 0.32 * Math.exp(-((u - 0.55) ** 2) * 30); x[(Math.floor(s0 * sr) + i + n) % n] += a * (p + (rnd() - 0.5) * v.rasp * (0.4 + load) * Math.exp(-u * 5)); }
  }
  // pipes (a delay that sings at its own length, inverted at the open end), then the resonances of the body; twice round so the loop joins up
  const d = v.pipe.map((t) => ({ b: new Float32Array(Math.max(2, Math.round(t * sr))), i: 0, lp: 0 })), bq = v.body.map(([f, g, q]) => { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { g, b0: al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; });
  let dc = 0, sum = 0, was = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    let s = x[i], p = 0;
    for (const l of d) { const y = l.b[l.i]; l.lp += (y - l.lp) * 0.55; const o = s - l.lp * v.fb; l.b[l.i] = o; l.i = (l.i + 1) % l.b.length; p += o; }
    p /= d.length; let y = p * 0.5 + s * v.growl * 0.4;
    for (const q of bq) { const o = q.b0 * (p - q.x2) - q.a1 * q.y1 - q.a2 * q.y2; q.x2 = q.x1; q.x1 = p; q.y2 = q.y1; q.y1 = o; y += o * q.g * 2.2; }
    dc += (y - dc) * 0.002; { const e = y - was; was = y; y += e * (2.5 + 3 * v.bite) * sr / 32000; } /* brings the bark forward, so it carries on a phone speaker */ y = Math.tanh((y - dc) * (1.1 + load * 0.9)); if (pass) { out[i] = y; sum += y * y; }
  }
  const k = 0.24 / Math.sqrt(sum / n + 1e-9); for (let i = 0; i < n; i++) out[i] = Math.max(-0.98, Math.min(0.98, out[i] * k)); // same loudness at every speed; the mixer decides how loud
  return out;
}

// electric motors: a stack of gear and magnet tones that climb with speed, with a faint shimmer from the inverter
export function renderMotor(load, sr) {
  const n = Math.round(sr * 1.0), out = new Float32Array(n), f0 = 100; let sum = 0;
  const parts = [[1, 0.5], [2, 0.32], [3, 0.42 + load * 0.2], [6, 0.34], [6.5, 0.16], [9, 0.2 * (0.5 + load)], [12, 0.24 * (0.4 + load)], [18, 0.1 * load], [23.5, 0.07 * load]];
  for (let i = 0; i < n; i++) { const t = i / sr; let y = 0; for (const [h, a] of parts) y += a * Math.sin(2 * Math.PI * f0 * h * t + 0.35 * load * Math.sin(2 * Math.PI * 7 * t) + h); y = Math.tanh(y * (0.7 + load * 0.6)); out[i] = y; sum += y * y; }
  const k = 0.2 / Math.sqrt(sum / n); for (let i = 0; i < n; i++) out[i] *= k; return out;
}

const cache = {}, SR = 32000;
// { rpm, on, off } for every step, made once per car, one loop at a time so the picture never waits for it
export function engineLoops(ctx, id) {
  return (cache[id] ||= (async () => {
    const v = VOICES[id] || VOICES.comet, out = [], buf = (d) => { const b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }, rest = () => new Promise((r) => setTimeout(r, 12));
    if (v.ev) { const on = buf(renderMotor(1, SR)); await rest(); out.push({ rpm: 5000, on, off: buf(renderMotor(0, SR)) }); }
    else for (const rpm of steps(v)) { const on = buf(renderLoop(v, rpm, 1, SR)); await rest(); out.push({ rpm, on, off: buf(renderLoop(v, rpm, 0, SR)) }); await rest(); }
    return out;
  })());
}

// a running engine: every loop plays all the time and the two nearest the current revs are heard
export class Engine {
  constructor(ctx, id, out, L, simple = false) { // L: the finished loops from engineLoops
    this.ctx = ctx; this.v = VOICES[id] || VOICES.comet; this.id = id; this.g = ctx.createGain(); this.g.gain.value = 0; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 3000; this.lp.Q.value = 0.5; this.g.connect(this.lp).connect(out);
    if (simple && L.length > 2) L = [L[Math.floor(L.length * 0.6)]]; // rivals: one loop is enough at a distance
    this.loops = L.map((l) => { const mk = (b) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.g); s.start(); return { s, g: g.gain, r: s.playbackRate }; }; return { rpm: l.rpm, on: mk(l.on), off: simple ? null : mk(l.off) }; });
  }
  // revs 0..1 of the rev counter, load 0..1, loud: overall level, pitch: doppler
  set(revs, load, loud, pitch = 1, k = 0.03) {
    const t = this.ctx.currentTime, v = this.v, rpm = v.ev ? 300 + revs * 13000 : v.idle + (v.max - v.idle) * Math.max(0, (revs - 0.16) / 0.84), L = this.loops; this.rpm = rpm;
    for (let i = 0; i < L.length; i++) {
      const l = L[i], a = L[i - 1], b = L[i + 1]; let w = 1; if (rpm < l.rpm) w = a ? Math.max(0, (rpm - a.rpm) / (l.rpm - a.rpm)) : 1; else if (b) w = Math.max(0, (b.rpm - rpm) / (b.rpm - l.rpm)); w = Math.sin(w * Math.PI / 2);
      const r = Math.max(0.05, Math.min(4, rpm / l.rpm * pitch)); l.on.r.setTargetAtTime(r, t, 0.02); l.on.g.setTargetAtTime(l.off ? w * Math.sqrt(load) : w, t, k); if (l.off) { l.off.r.setTargetAtTime(r, t, 0.02); l.off.g.setTargetAtTime(w * Math.sqrt(1 - load) * 0.7, t, k); }
    }
    this.g.gain.setTargetAtTime(loud * v.level, t, k); this.lp.frequency.setTargetAtTime(v.ev ? 9000 : 900 + revs * 3200 + load * (2600 + revs * 6500), t, 0.05);
  }
  stop() { const t = this.ctx.currentTime; this.g.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => { for (const l of this.loops) { l.on.s.stop(); l.off?.s.stop(); } this.lp.disconnect(); }, 400); }
}
