// Engine voices. Each car's sound is built from its own firing pattern: every cylinder fires a pressure pulse into an
// recorded exhaust system (engine-sim by Ange Yaghi, MIT), at several engine speeds, on and off the throttle. The game blends between those loops.
// Every car has its own engine here, laid out like the real one: how many cylinders fire and in which order, which of the two exhausts each of them
// blows into, how long the pipes are, how open the silencers, and what else can be heard: intake, supercharger, valve gear.
//   beat: the firing order as exhausts, L and R; at: when each cylinder fires if not evenly (share of two crank turns)
//   pipe: which exhaust system (models/sound/pipes.json); two: how much later (ms) and quieter the far exhaust arrives; uneven: how much the cylinders of one bank differ
//   pulse: length of one blow (ms); air: hiss of the gas; low, high: where the sound begins and ends (Hz); eq: [Hz, dB, width]; dirt: distortion; lope: how uneven it idles
//   deep: only for the big, dark voices, [Hz from which the pipes let the low notes out, how far the bark is brought forward, how bright the car gets]; the others have [260, 5, 1]
//   horn: the intake, [Hz, loudness]; gear: a whine locked to the crank, [times per turn, loudness]
export const VOICES = {
  comet: { name: 'Flat six', idle: 950, max: 9000, beat: 'LRLRLR', pipe: 'sharp', two: [0.4, 0.95], uneven: 0.34, pulse: 1.5, air: 0.30, low: 150, high: 9500, eq: [[620, 9, 1.4], [1500, 5, 2], [240, -4, 1]], dirt: 1.5, lope: 0.10, horn: [820, 0.55], pops: 0.7, level: 1 }, // metallic howl from behind the rear axle
  brute: { name: 'Cross-plane V8', idle: 780, max: 7400, beat: 'LRRLRLLR', pipe: 'deep', two: [2.2, 0.55], uneven: 0.45, pulse: 3.2, air: 0.14, low: 45, high: 7000, eq: [[130, 5, 1.2], [420, 4, 1.4], [1050, 9, 1.3]], dirt: 2.4, lope: 0.22, pops: 1, level: 1.08 },
  wasp: { name: 'Small four with twin carburettors', idle: 1000, max: 8200, beat: 'LLLL', pipe: 'street', two: [0, 0], uneven: 0.25, pulse: 2.0, air: 0.22, low: 120, high: 8000, eq: [[480, 6, 1.5], [1150, 6, 2]], dirt: 1.6, lope: 0.18, horn: [1150, 0.9], pops: 0.9, level: 0.94 }, // buzzy, most of it is the open intake
  vortex: { name: 'Hybrid turbo V6', idle: 1300, max: 11000, beat: 'LRLRLR', at: [0, 0.125, 0.3333, 0.4583, 0.6667, 0.7917], pipe: 'open', two: [0.3, 0.9], uneven: 0.12, pulse: 1.7, air: 0.34, low: 130, high: 6800, eq: [[300, 5, 1.5], [880, 3, 2]], dirt: 1.8, lope: 0.05, gear: [7.5, 0.10], pops: 0.8, turbo: 1, whine: 0.35, level: 1 },
  ridge: { name: 'Turbo five', idle: 900, max: 7800, beat: 'LLLLL', pipe: 'long', two: [0, 0], uneven: 0.40, pulse: 2.6, air: 0.26, low: 85, high: 5600, eq: [[210, 6, 1.4], [560, 6, 1.6]], dirt: 2.1, lope: 0.14, pops: 1.2, turbo: 1.3, level: 1.05 }, // the warble of five in a row
  aurora: { name: 'Twin electric motors', idle: 0, max: 16000, ev: true, level: 1 },
  // the Italian family: a flat-plane V8 that screams, a V10 with its hard edge, and three V12s from smooth to savage
  fiamma: { name: 'Flat-plane V8', idle: 1000, max: 9100, beat: 'LRLRLRLR', pipe: 'sharp', two: [0.15, 1], uneven: 0.05, pulse: 1.1, air: 0.16, low: 260, high: 12000, eq: [[1250, 8, 1.6], [2600, 6, 2], [400, -3, 1.2]], dirt: 1.25, lope: 0.06, horn: [1700, 0.6], pops: 0.9, level: 0.98 }, // one clean, high note
  brio: { name: 'V10', idle: 950, max: 8600, beat: 'LRLRLRLRLR', pipe: 'open', two: [1.3, 0.7], uneven: 0.18, pulse: 1.5, air: 0.24, low: 140, high: 9000, eq: [[430, 7, 1.5], [1000, 6, 1.8], [2100, 3, 2]], dirt: 2.0, lope: 0.10, horn: [950, 0.35], pops: 1, level: 1.02 }, // two fives a beat apart
  notte: { name: 'V12', idle: 900, max: 7800, beat: 'LRLRLRLRLRLR', pipe: 'round', two: [0.8, 0.85], uneven: 0.10, pulse: 1.9, air: 0.12, low: 90, high: 7000, eq: [[270, 5, 1.3], [640, 5, 1.6], [1500, 6, 1.6]], dirt: 1.4, lope: 0.06, horn: [600, 0.4], pops: 0.8, level: 1.02 }, // smooth and dark
  toro: { name: 'V12', idle: 950, max: 8600, beat: 'LRLRLRLRLRLR', pipe: 'street', two: [1.6, 0.75], uneven: 0.24, pulse: 1.4, air: 0.30, low: 110, high: 10500, eq: [[330, 5, 1.4], [820, 7, 1.6], [2900, 5, 2]], dirt: 2.6, lope: 0.12, pops: 1.5, level: 1.05 }, // the same twelve with hardly a silencer
  tormenta: { name: 'Hybrid V12', idle: 1000, max: 9500, beat: 'LRLRLRLRLRLR', pipe: 'sharp', two: [0.6, 0.9], uneven: 0.12, pulse: 1.0, air: 0.20, low: 190, high: 12500, eq: [[560, 5, 1.5], [1750, 8, 1.8], [3600, 4, 2]], dirt: 1.8, lope: 0.08, gear: [9.5, 0.07], pops: 1, whine: 0.3, level: 1.03 },
  monarch: { name: 'W16 with four turbos', idle: 750, max: 6700, beat: 'LRLRRLRLLRLRRLRL', pipe: 'mild', two: [1.1, 0.8], uneven: 0.30, pulse: 3.6, air: 0.42, low: 38, high: 5200, eq: [[95, 5, 1.1], [260, 3, 1.3], [1000, 8, 1.2]], dirt: 1.9, lope: 0.05, pops: 0.6, turbo: 1.6, level: 1.1 }, // a deep rush of air
  // big eights and what goes with them
  outlaw: { name: 'Flat-plane V8', idle: 950, max: 8250, beat: 'LRLRLRLR', pipe: 'long', two: [1.9, 0.7], uneven: 0.30, pulse: 2.0, air: 0.22, low: 95, high: 7800, eq: [[300, 6, 1.4], [760, 5, 1.6]], dirt: 2.6, lope: 0.14, pops: 1.1, level: 1.06 }, // the Ferrari layout with American pipes
  coaster: { name: 'Small-block V8', idle: 720, max: 6300, beat: 'LRRLRLLR', pipe: 'round', two: [2.8, 0.5], uneven: 0.55, pulse: 3.8, air: 0.10, low: 48, high: 5600, eq: [[115, 4, 1.2], [330, 3, 1.5], [900, 8, 1.4]], dirt: 1.7, lope: 0.32, pops: 0.8, level: 1.08 },
  hammer: { name: 'Blown big-block V8', idle: 780, max: 6000, beat: 'LRRLRLLR', pipe: 'open', two: [3.4, 0.6], uneven: 0.70, pulse: 4.2, air: 0.22, low: 36, high: 6200, eq: [[80, 6, 1.1], [230, 5, 1.3], [1500, 3, 2]], dirt: 3.6, lope: 0.55, gear: [6, 0.20], pops: 1.4, whine: 0.75, level: 1.14 }, // lumpy cam, open headers, blower
  lynx: { name: 'Supercharged V8', idle: 820, max: 6800, beat: 'LRRLRLLR', pipe: 'street', two: [2.0, 0.65], uneven: 0.50, pulse: 2.6, air: 0.20, low: 70, high: 7600, eq: [[190, 5, 1.3], [560, 5, 1.6], [1900, 5, 2]], dirt: 3.0, lope: 0.20, gear: [10, 0.12], pops: 1.9, whine: 0.4, level: 1.08 },
  summit: { name: 'Supercharged V8', idle: 640, max: 6200, beat: 'LRRLRLLR', pipe: 'round', two: [1.2, 0.31], uneven: 0.75, pulse: 6.5, air: 0.10, low: 52, high: 3750, eq: [[46, 7, 1.9], [115, -3, 1.4], [375, -10, 1.4], [960, 6, 1.2]], dirt: 3.7, lope: 0.26, deep: [60, 3, 0.7], gear: [10, 0.03], pops: 1.6, whine: 0.12, level: 1.2 }, // a big, chesty thunder with a growl on top; the blower is only a hint behind it
  bastion: { name: 'Twin-turbo V8', idle: 600, max: 6300, beat: 'LRRLRLLR', pipe: 'round', two: [1.0, 0.3], uneven: 0.83, pulse: 6.5, air: 0.14, low: 46, high: 2250, eq: [[48, 9, 1.6], [135, -2, 1.1], [375, -10, 1.8], [730, 4.5, 2]], dirt: 4, lope: 0.36, deep: [61, 2.75, 0.65], pops: 1.7, turbo: 0.45, level: 1.24 }, // side pipes right under the doors: the darkest of them all, a slow, heavy burble with every beat for itself
  regent: { name: 'W12 with two turbos', idle: 620, max: 6300, beat: 'LRLRLRLRLRLR', pipe: 'mild', two: [0.9, 0.9], uneven: 0.08, pulse: 3.0, air: 0.16, low: 55, high: 3000, eq: [[140, 4, 1.2], [420, 4, 1.4]], dirt: 1.1, lope: 0.03, pops: 0.4, turbo: 1.1, level: 0.96 }, // quiet power
  // the German saloons, and the ten cylinders behind the seats
  argent: { name: 'V10', idle: 900, max: 8700, beat: 'LRLRLRLRLR', at: [0, 0.075, 0.2, 0.275, 0.4, 0.475, 0.6, 0.675, 0.8, 0.875], pipe: 'sharp', two: [0.7, 0.85], uneven: 0.14, pulse: 1.4, air: 0.20, low: 120, high: 9800, eq: [[360, 6, 1.4], [900, 7, 1.7], [2300, 4, 2]], dirt: 1.8, lope: 0.08, horn: [880, 0.4], pops: 1.1, level: 1.02 },
  kurier: { name: 'Straight six with two turbos', idle: 800, max: 7600, beat: 'LLLLLL', pipe: 'long', two: [0.5, 0.9], uneven: 0.16, pulse: 2.2, air: 0.24, low: 85, high: 6800, eq: [[240, 6, 1.4], [680, 6, 1.6], [1700, 4, 2]], dirt: 2.0, lope: 0.08, pops: 1.4, turbo: 1.1, level: 1.04 },
  baron: { name: 'Turbo straight six', idle: 680, max: 6900, beat: 'LLLLLL', pipe: 'mild', two: [0.6, 0.9], uneven: 0.10, pulse: 2.8, air: 0.16, low: 65, high: 4800, eq: [[170, 5, 1.3], [520, 5, 1.5]], dirt: 1.4, lope: 0.05, pops: 0.7, turbo: 1, level: 1 },
  kanzler: { name: 'Twin-turbo V8', idle: 620, max: 6500, beat: 'LRRLRLLR', pipe: 'mild', two: [1.8, 0.7], uneven: 0.35, pulse: 3.4, air: 0.16, low: 45, high: 4200, eq: [[110, 5, 1.2], [340, 5, 1.4]], dirt: 1.6, lope: 0.12, pops: 0.5, turbo: 0.9, level: 1.02 },
  falke: { name: 'Turbo V6', idle: 750, max: 7000, beat: 'LRLRLR', pipe: 'street', two: [1.0, 0.8], uneven: 0.26, pulse: 2.4, air: 0.20, low: 75, high: 6000, eq: [[210, 6, 1.4], [600, 5, 1.6], [1500, 4, 2]], dirt: 2.1, lope: 0.10, pops: 1.3, turbo: 0.8, level: 1.03 },
  hopper: { name: 'Small four cylinder', idle: 850, max: 6300, beat: 'LLLL', pipe: 'mild', two: [0, 0], uneven: 0.14, pulse: 2.0, air: 0.22, low: 95, high: 4600, eq: [[210, 6, 1.3], [640, 5, 1.6]], dirt: 1.3, lope: 0.08, pops: 0.3, level: 0.92 },
  kitsune: { name: 'Old straight six', idle: 780, max: 7000, beat: 'LLLLLL', pipe: 'long', two: [0, 0], uneven: 0.20, pulse: 2.4, air: 0.26, low: 80, high: 6400, eq: [[230, 6, 1.4], [720, 6, 1.6], [1600, 3, 2]], dirt: 2.1, lope: 0.12, pops: 1.2, level: 1.02 },
  // motorcycles: a screaming four, a twin with an uneven beat, one big cylinder, and a slow V-twin
  ronin: { name: 'Inline four', idle: 1400, max: 14500, beat: 'LLLL', pipe: 'sharp', two: [0, 0], uneven: 0.10, pulse: 0.9, air: 0.24, low: 220, high: 12500, eq: [[900, 5, 1.6], [2300, 6, 2]], dirt: 1.5, lope: 0.05, horn: [1300, 0.5], pops: 0.9, level: 0.98 },
  shiden: { name: 'Inline four', idle: 1250, max: 13600, beat: 'LLLL', pipe: 'open', two: [0, 0], uneven: 0.32, pulse: 1.2, air: 0.28, low: 150, high: 9800, eq: [[520, 6, 1.5], [1400, 4, 2]], dirt: 2.0, lope: 0.08, horn: [900, 0.5], pops: 1.1, level: 1.02 },
  nomad: { name: 'Big twin', idle: 1150, max: 8900, beat: 'LL', at: [0, 0.375], pipe: 'street', two: [0, 0], uneven: 0.15, pulse: 2.4, air: 0.20, low: 80, high: 5200, eq: [[180, 5, 1.3], [620, 4, 1.6]], dirt: 2.0, lope: 0.14, pops: 0.8, level: 1.04 },
  dusty: { name: 'One big cylinder', idle: 1700, max: 11400, beat: 'L', pipe: 'open', two: [0, 0], uneven: 0, pulse: 2.2, air: 0.34, low: 110, high: 8200, eq: [[340, 6, 1.4], [1100, 5, 1.8]], dirt: 2.8, lope: 0.22, pops: 1.6, level: 1.06 },
  pocket: { name: 'Tiny two-stroke', idle: 2300, max: 13800, beat: 'LL', at: [0, 0.5], pipe: 'sharp', two: [0, 0], uneven: 0.12, pulse: 1.0, air: 0.30, low: 260, high: 9000, eq: [[720, 7, 1.5], [1900, 5, 1.8]], dirt: 2.4, lope: 0.26, horn: [1000, 0.4], pops: 0.5, level: 0.92 }, // fires on every turn: it buzzes like an angry chainsaw
  sentinel: { name: 'V-twin', idle: 820, max: 5700, beat: 'LR', at: [0, 0.4375], pipe: 'deep', two: [2.0, 0.85], uneven: 0.25, pulse: 4.6, air: 0.12, low: 36, high: 5400, eq: [[85, 6, 1.1], [260, 3, 1.4], [800, 9, 1.3]], dirt: 2.6, lope: 0.20, pops: 1, level: 1.12 },
};

// the engine speeds the loops are made at, closer together low down where the ear notices more
export const steps = (v) => { const out = []; let r = v.idle; while (r < v.max * 0.92) { out.push(Math.round(r)); r *= 1.42; } out.push(v.max); return out; };

let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), N = 32768;
const COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
function fft(re, im, back) { // in place; back: from the spectrum to the sound
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, k = N / s; for (let i = 0; i < N; i += s) for (let j = 0, q = 0; j < h; j++, q += k) { const c = COS[q], d = back ? SIN[q] : -SIN[q], a = i + j, b = a + h, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
let PIPES = null; const SPEC = {};
export function usePipes(j) { PIPES = {}; for (const k in j) { const s = atob(j[k]), n = s.length >> 1, x = new Float32Array(n); for (let i = 0; i < n; i++) { let v = s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8; if (v > 32767) v -= 65536; x[i] = v / 32768; } PIPES[k] = x; } }
export const pipes = () => (pipes.job ||= fetch(new URL('../models/sound/pipes.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('pipes'); return r.json(); }).then(usePipes).catch(() => { pipes.job = null; })); // without them every car has a plain short pipe
function system(k) { if (SPEC[k]) return SPEC[k]; const re = new Float64Array(N), im = new Float64Array(N), x = PIPES?.[k]; if (x) for (let i = 0; i < x.length; i++) re[i] = x[i]; else for (let i = 0; i < 1600; i++) re[i] = (i % 170 === 0 ? (i / 170 % 2 ? -1 : 1) : 0) * Math.exp(-i / 420); fft(re, im); const S = { re, im }; if (x) SPEC[k] = S; return S; }

// One seamless loop of about a second at one engine speed. load: 1 = foot down, 0 = lifted off. Returns { x, rpm } with the exact speed it stands for
export function renderLoop(v, want, load, sr) {
  const turns = Math.max(4, Math.round(want * N / sr / 120)), rpm = turns * 120 * sr / N, cyc = N / turns, re = new Float64Array(N), im = new Float64Array(N), n = v.beat.length, half = {}, ms = sr / 1000; seed = 11 + Math.round(rpm) + load * 5;
  const mate = []; for (let c = 0; c < n; c++) { const b = v.beat[c], q = (half[b] = (half[b] ?? -1) + 1); mate.push({ at: v.at ? v.at[c] : c / n, far: b === 'R', amp: 1 - v.uneven * 0.55 * ((q * 0.62 + (b === 'R' ? 0.31 : 0)) % 1), late: v.uneven * 1.3 * ((q * 0.38 + (b === 'R' ? 0.5 : 0)) % 1) * ms }); }
  // each cylinder blows: the hard first burst as the valve opens, then the rest pushed out by the piston. Its hiss goes along
  const slow = Math.max(0, 1 - (rpm - v.idle) / (v.max * 0.45)), lope = v.lope * slow, burst = Math.min(v.pulse * ms, cyc * 0.17), hump = cyc * 0.2, hard = 0.30 + 0.70 * load; let lp = 0;
  for (let k = 0; k < turns; k++) for (const c of mate) {
    const miss = load ? 1 - lope * rnd() : rnd() < 0.10 + lope * 0.5 ? 0.15 : 1 - (0.35 + lope) * rnd(), a = c.amp * hard * miss * (1 + (rnd() - 0.5) * 0.10) * (c.far ? v.two[1] : 1), s0 = (k + c.at) * cyc + c.late + (c.far ? v.two[0] * ms : 0) + (rnd() - 0.5) * cyc * (0.002 + lope * 0.02), L = Math.ceil(hump), up = burst * (0.32 - 0.16 * load);
    for (let i = 0; i < L; i++) { const p = (i < up ? i / up : Math.exp(-(i - up) / burst * 2.6)) + 0.16 * Math.sin(Math.PI * i / L); lp += ((rnd() * 2 - 1) - lp) * 0.55; re[(Math.floor(s0) + i + N) % N] += a * p * (1 + lp * v.air * (0.7 + 1.1 * load)); }
    if (v.horn) { const g = v.horn[1] * (0.12 + 0.88 * load) * 0.5 * a, w = 2 * Math.PI * v.horn[0] / sr, o = Math.floor(s0 + cyc * 0.52); for (let i = 0; i < Math.min(cyc, 9 * ms); i++) im[(o + i + N) % N] += g * Math.sin(w * i) * Math.exp(-i / (2.1 * ms)); } // the intake sings after the exhaust has blown; it goes past the pipes
  }
  if (v.gear) { const h = Math.round(v.gear[0] * 2 * turns), g = v.gear[1] * (0.25 + 0.75 * load) * Math.min(1, rpm / v.max * 1.6); for (let i = 0; i < N; i++) im[i] += g * (Math.sin(2 * Math.PI * h * i / N) + 0.5 * Math.sin(4 * Math.PI * h * i / N + 1)); }
  const [open, bark] = v.deep || [260, 5], hold = v.deep ? 0.9955 : 0.985; // hold: how low the voice may go, about 25 or 75 Hz
  // through the exhaust system and the shape of this car's voice, all at once as spectra. The two inputs share one transform: re is the exhaust, im what goes past it
  fft(re, im); const S = system(v.pipe), P = new Float64Array(N), Q = new Float64Array(N), top = v.high * (0.42 + 0.58 * load) * (0.72 + 0.28 * Math.min(1, rpm / v.max * 1.4)); let e1 = 0, e2 = 0; const A = [], B = [];
  for (let i = 0; i <= N / 2; i++) { const j = (N - i) % N, ar = (re[i] + re[j]) / 2, ai = (im[i] - im[j]) / 2, br = (im[i] + im[j]) / 2, bi = (re[j] - re[i]) / 2, f = i * sr / N, tilt = f / open / Math.sqrt(1 + (f / open) ** 2); /* the pressure outside follows the change of flow */ const xr = (ar * S.re[i] - ai * S.im[i]) * tilt, xi = (ar * S.im[i] + ai * S.re[i]) * tilt; e1 += xr * xr + xi * xi; e2 += br * br + bi * bi; A.push(xr, xi); B.push(br, bi); }
  const mix = v.horn || v.gear ? 0.9 * (v.horn?.[1] || 0) * (0.3 + 0.7 * load) + 2.2 * (v.gear?.[1] || 0) * (0.35 + 0.65 * load) : 0, k2 = e2 > 0 ? mix * Math.sqrt(e1 / e2) : 0;
  for (let i = 1; i < N / 2; i++) { const f = i * sr / N; let g = 1 / Math.sqrt(1 + (v.low / f) ** 4) / Math.sqrt(1 + (f / top) ** 4); for (const [c, dB, q] of v.eq) { const u = Math.log2(f / c) * q; g *= 10 ** (dB / 20 * Math.exp(-u * u * 1.4)); } const x = (A[2 * i] + B[2 * i] * k2) * g, y = (A[2 * i + 1] + B[2 * i + 1] * k2) * g; P[i] = P[N - i] = x; Q[i] = y; Q[N - i] = -y; }
  fft(P, Q, true); let sum = 0; for (let i = 0; i < N; i++) sum += P[i] * P[i]; const d = v.dirt * (0.45 + 0.55 * load) / Math.sqrt(sum / N + 1e-12) * 0.27, out = new Float32Array(N); let r2 = 0, hp = 0, was = 0, bk = 0;
  for (let i = -2000; i < N; i++) { const y = Math.tanh(P[(i + N) % N] * d + 0.12) ; hp = hold * (hp + y - was); was = y; const z = hp + bark * (hp - bk); /* brings the bark forward, so that deep engines carry on a phone speaker too */ bk = hp; if (i >= 0) { out[i] = z; r2 += z * z; } }
  const k = 0.24 / Math.sqrt(r2 / N + 1e-9); for (let i = 0; i < N; i++) out[i] = Math.max(-0.98, Math.min(0.98, out[i] * k)); // same loudness at every speed; the mixer decides how loud
  return { x: out, rpm };
}

// electric motors: a stack of gear and magnet tones that climb with speed, with a faint shimmer from the inverter
export function renderMotor(load, sr) {
  const n = Math.round(sr * 1.0), out = new Float32Array(n), f0 = 100; let sum = 0;
  const parts = [[1, 0.5], [2, 0.32], [3, 0.42 + load * 0.2], [6, 0.34], [6.5, 0.16], [9, 0.2 * (0.5 + load)], [12, 0.24 * (0.4 + load)], [18, 0.1 * load], [23.5, 0.07 * load]];
  for (let i = 0; i < n; i++) { const t = i / sr; let y = 0; for (const [h, a] of parts) y += a * Math.sin(2 * Math.PI * f0 * h * t + 0.35 * load * Math.sin(2 * Math.PI * 7 * t) + h); y = Math.tanh(y * (0.7 + load * 0.6)); out[i] = y; sum += y * y; }
  const k = 0.2 / Math.sqrt(sum / n); for (let i = 0; i < n; i++) out[i] *= k; return out;
}

const cache = {}, SR = 32000; let side = null;
// The helper beside the page (unpack.js) works the loops out, so that the picture never waits for them. f(id, load) gives all steps of a car, or null where no helper runs
export const useSide = (f) => (side = f);
// { rpm, on, off } for every step, made once per car, one loop at a time so the picture never waits for it
export function engineLoops(ctx, id) {
  return (cache[id] ||= (async () => {
    const v = VOICES[id] || VOICES.comet, out = [], buf = (d) => { const b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }, rest = () => new Promise((r) => setTimeout(r, 12));
    if (v.ev) { const on = buf(renderMotor(1, SR)); await rest(); out.push({ rpm: 5000, on, off: buf(renderMotor(0, SR)) }); }
    else { const far = await side?.(v === VOICES[id] ? id : 'comet', SR).catch(() => null); if (far) return far.map((l) => ({ rpm: l.rpm, on: buf(l.on), off: buf(l.off) })); await pipes(); for (const w of steps(v)) { const on = renderLoop(v, w, 1, SR); await rest(); const off = renderLoop(v, w, 0, SR); out.push({ rpm: on.rpm, on: buf(on.x), off: buf(off.x) }); await rest(); } }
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
    this.g.gain.setTargetAtTime(loud * v.level, t, k); this.lp.frequency.setTargetAtTime(v.ev ? 9000 : (900 + revs * 3200 + load * (2600 + revs * 6500)) * (v.deep?.[2] ?? 1), t, 0.05);
  }
  stop() { const t = this.ctx.currentTime; this.g.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => { for (const l of this.loops) { l.on.s.stop(); l.off?.s.stop(); } this.lp.disconnect(); }, 400); }
}
