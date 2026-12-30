// Everything you hear in a race is made here: the car's own engine, turbo and exhaust, rivals passing with doppler, tyres on dry
// and wet road, kerbs, wind, knocks, the crowd, sirens and the echo inside tubes.
import { Engine, engineLoops, VOICES } from './engines.js';
import { Music } from './music.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export class Sound {
  constructor() {
    const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()), t = C.currentTime, gain = (v, to) => { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18; comp.connect(C.destination);
    this.master = gain(0.9, comp); this.fx = gain(1, this.master); this.mus = gain(0.5, this.master); // volumes set by the player
    this.out = gain(0, this.fx); this.ui = gain(1, this.fx); // out: sounds of the race, silent in menus
    // white-ish noise shared by every hiss and burst
    const nb = (this.nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate)), d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const x = Math.random() * 2 - 1; b = b * 0.6 + x * 0.4; d[i] = b * 1.4; }
    // the echo of a tube or a street of tall buildings
    const ir = C.createBuffer(2, C.sampleRate * 1.3, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < q.length; i++) { const u = i / q.length; l += ((Math.random() * 2 - 1) - l) * (0.6 - 0.45 * u); q[i] = l * Math.exp(-u * 5.5) * (i < 500 ? i / 500 : 1); } }
    const cv = C.createConvolver(); cv.buffer = ir; this.wet = gain(0, cv); cv.connect(gain(0.9, this.out)); this.bus = gain(1, this.out); this.bus.connect(this.wet);
    const bed = (type, f, q, to = this.out) => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = gain(0, to); s.connect(fl).connect(g); s.start(t, Math.random()); return { fl, g: g.gain, s }; };
    this.wind = bed('bandpass', 500, 0.5); this.road = bed('lowpass', 220, 0.7); this.hiss = bed('highpass', 3200, 0.5); this.intake = bed('bandpass', 1200, 1.4, this.bus); this.jet = bed('bandpass', 700, 0.8, this.bus); this.scr = bed('bandpass', 2600, 1.2, this.bus); this.crowd = bed('bandpass', 950, 0.6);
    // tyres: two rough squeal tones that wander, over the scrub of the rubber
    this.scrub = bed('bandpass', 620, 1.1, this.bus); this.sqG = gain(0, this.bus); this.sq = [[640, 0.5], [973, 0.32], [1460, 0.16]].map(([f, g]) => { const o = C.createOscillator(), n = C.createBufferSource(), m = C.createGain(); o.type = 'sawtooth'; o.frequency.value = f; n.buffer = nb; n.loop = true; n.playbackRate.value = 0.02; m.gain.value = f * 0.35; n.connect(m).connect(o.frequency); const fl = C.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f * 1.5; fl.Q.value = 2.2; o.connect(fl).connect(gain(g, this.sqG)); o.start(); n.start(t, Math.random()); return { o, f }; });
    // turbo: a thin whistle that spools up behind the throttle
    this.tw = C.createOscillator(); this.twG = gain(0, this.bus); this.tw.connect(this.twG); this.tw.start(); this.spool = 0;
    // siren
    this.siG = gain(0, this.bus); this.si = C.createOscillator(); this.si.type = 'square'; const sf = C.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1100; sf.Q.value = 0.8; this.si.connect(sf).connect(this.siG); this.si.start();
    this.kerbT = 0; this.crack = 0; this.th = 0; this.riv = []; this.music = new Music(C, this.mus);
  }
  volumes(fx, mus) { const t = this.ctx.currentTime; this.fx.gain.setTargetAtTime(fx, t, 0.05); this.was = mus * 0.55; this.mus.gain.setTargetAtTime(this.was, t, 0.05); this.music.on = mus > 0.01; }
  async setCar(id) { if (this.want === id) return; this.want = id; const L = await engineLoops(this.ctx, id); if (this.want !== id) return; this.eng?.stop(); this.eng = new Engine(this.ctx, id, this.tail ? this.tail.in : this.bus, L); }
  // a freer exhaust: deeper, harder and louder, on top of the car's own voice
  free(k) { if (this.loud === k) return; this.loud = k; const T = (this.tail ||= (() => { const C = this.ctx, a = C.createBiquadFilter(), b = C.createBiquadFilter(), g = C.createGain(); a.type = 'lowshelf'; a.frequency.value = 170; b.type = 'peaking'; b.frequency.value = 850; b.Q.value = 0.7; a.connect(b).connect(g).connect(this.bus); this.eng?.lp.disconnect(); this.eng?.lp.connect(a); return { in: a, a, b, g }; })()), t = this.ctx.currentTime; T.a.gain.setTargetAtTime(1.6 * k, t, 0.1); T.b.gain.setTargetAtTime(1.9 * k, t, 0.1); T.g.gain.setTargetAtTime(1 + 0.06 * k, t, 0.1); }
  async setRivals(list) { // [{ id, car }]
    this.riv.forEach((r) => { r.e.stop(); r.p.disconnect(); }); this.riv = []; const key = (this.rk = {});
    for (const { id, car } of list.slice(0, 3)) { const L = await engineLoops(this.ctx, id); if (this.rk !== key) return; const p = this.ctx.createStereoPanner(); p.connect(this.bus); this.riv.push({ car, p, e: new Engine(this.ctx, id, p, L, true) }); }
  }
  hit(v) { // a thud and the give of sheet metal; from about 8 m/s on it crunches and glass comes down
    const n = this.ctx.currentTime; if (n - (this.lh || 0) < 0.12) return; this.lh = n; const k = Math.min(1, v / 14); this.burst(95, 0.3, 1.1 * k, 'lowpass', 0.7, 40); this.burst(1700, 0.12, 0.5 * k); if (v > 6) { this.burst(3400, 0.35, 0.22 * k, 'bandpass', 3); this.burst(5200, 0.5, 0.1 * k, 'bandpass', 6); }
    if (v > 8 && n - (this.lc || -9) > 0.5) { this.lc = n; const q = Math.min(1, (v - 6) / 14), r = Math.random; this.burst(210, 0.5, q, 'lowpass', 0.9, 38); for (let i = 0; i < 4; i++) this.burst(520 + r() * 900, 0.06 + r() * 0.1, 0.55 * q, 'bandpass', 1.6 + r() * 2, 220 + r() * 160, 0.015 + i * 0.045 + r() * 0.02); for (let i = 0; i < 3 + 5 * q; i++) this.burst(4000 + r() * 4500, 0.05 + r() * 0.09, (0.07 + r() * 0.08) * (0.5 + q), 'bandpass', 13, 0, 0.1 + i * 0.06 + r() * 0.05); } }
  crash() { this.burst(260, 0.75, 1.25, 'lowpass', 0.8, 42); this.burst(1150, 0.4, 0.6, 'bandpass', 1.4, 380); this.burst(2600, 0.3, 0.35, 'bandpass', 5, 1700, 0.05); for (let i = 0; i < 6; i++) this.burst(4200 + Math.random() * 4200, 0.07 + Math.random() * 0.1, 0.16 + Math.random() * 0.1, 'bandpass', 14, 0, 0.12 + i * 0.075 + Math.random() * 0.05); this.burst(420, 0.3, 0.5, 'bandpass', 2.5, 160, 0.42); } // the blow, tearing metal, then glass on the road
  burst(f, len, vol, type = 'bandpass', q = 1, to = 0, at = 0, dest = this.bus) { const C = this.ctx, t = C.currentTime + at, s = C.createBufferSource(), l = C.createBiquadFilter(), g = C.createGain(); s.buffer = this.nb; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, t); if (to) l.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(l).connect(g).connect(dest); s.start(t, Math.random(), len + 0.05); }
  tone(fs, len = 0.12, vol = 0.12, gap = 0.08) { const C = this.ctx; fs.forEach((f, i) => { const t = C.currentTime + i * gap, o = C.createOscillator(), g = C.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(g).connect(this.ui); o.start(t); o.stop(t + len + 0.02); }); }
  click(f = 1500) { this.burst(f, 0.03, 0.25, 'bandpass', 2, 0, 0, this.ui); }
  step(out) { const k = 0.8 + Math.random() * 0.4; this.burst((out ? 420 : 300) * k, 0.07, 0.2, 'lowpass', 0.8, 90, 0, this.ui); this.burst((out ? 1900 : 2600) * k, 0.022, out ? 0.05 : 0.075, 'bandpass', 1.4, 0, 0.012, this.ui); } // a footstep on stone
  piano(n, len, vol, at = 0) { // one struck string: overtones that die away sooner the higher they are, and the soft knock of the hammer
    const C = this.ctx, t = C.currentTime + at, f = 440 * 2 ** ((n - 69) / 12), g = C.createGain(), l = C.createBiquadFilter(), hold = Math.max(len, 0.5) + 0.5; l.type = 'lowpass'; l.frequency.setValueAtTime(Math.min(9000, f * 9), t); l.frequency.exponentialRampToValueAtTime(Math.max(300, f * 2.2), t + hold); g.gain.value = vol; if (!this.room) { const v = C.createConvolver(), q = (this.room = C.createGain()); v.buffer = this.hall ||= hall(C); q.gain.value = 0.32; q.connect(v).connect(this.ui); } l.connect(g); g.connect(this.ui); g.connect(this.room);
    for (const [k, a, d] of [[1, 1, 1], [2.001, 0.42, 0.7], [3.004, 0.2, 0.5], [4.01, 0.1, 0.36], [5.02, 0.05, 0.28]]) { const o = C.createOscillator(), e = C.createGain(), T = (2.6 - Math.min(1.8, (n - 38) * 0.035)) * d + 0.4; o.frequency.value = f * k; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(a * 0.5, t + 0.006); e.gain.setTargetAtTime(0, t + 0.01, T * 0.42); e.gain.setTargetAtTime(0, t + hold - 0.2, 0.09); o.connect(e).connect(l); o.start(t); o.stop(t + hold + 0.3); }
    this.burst(f * 1.5, 0.03, vol * 0.12, 'bandpass', 1.5, 0, at, this.ui);
  }
  hush(on) { this.mus.gain.setTargetAtTime(on ? 0 : this.was ?? 0.3, this.ctx.currentTime, 0.4); } // the radio is quiet while somebody plays
  water(k, v = 1) { const b = this.ui, r = 0.85 + Math.random() * 0.3; if (k === 'jump') { this.burst(260 * r, 0.42, 0.55, 'lowpass', 0.6, 70, 0, b); this.burst(1500 * r, 0.7, 0.32, 'bandpass', 0.6, 500, 0.02, b); this.burst(4200 * r, 0.9, 0.12, 'bandpass', 0.8, 1800, 0.12, b); } else if (k === 'out') { this.burst(900 * r, 0.5, 0.14, 'bandpass', 0.7, 380, 0, b); this.burst(3200 * r, 0.6, 0.06, 'bandpass', 1, 1500, 0.1, b); } else { const g = Math.min(1, v / 2.6); this.burst(640 * r, 0.24, 0.12 * g, 'bandpass', 0.8, 260, 0, b); this.burst(2600 * r, 0.2, 0.05 * g, 'bandpass', 0.9, 1200, 0.03, b); } } // splashes
  safe(k) { // the wheel's catch, the bolts, the heavy door
    const b = this.ui, r = 0.94 + Math.random() * 0.12; if (k === 'tick') { this.burst(3100 * r, 0.03, 0.10, 'bandpass', 9, 0, 0, b); this.burst(900 * r, 0.03, 0.06, 'bandpass', 3, 0, 0, b); } else if (k === 'bolt') { for (const [t, v] of [[0, 0.3], [0.09, 0.4]]) { this.burst(420, 0.10, v, 'bandpass', 2.5, 160, t, b); this.burst(2300, 0.05, v * 0.4, 'bandpass', 8, 0, t, b); } } else if (k === 'door') this.burst(210, 1.5, 0.07, 'bandpass', 5, 130, 0, b); else if (k === 'stop') this.burst(150, 0.16, 0.22, 'lowpass', 1, 70, 0, b); else { this.burst(130, 0.35, 0.7, 'lowpass', 1, 50, 0, b); this.burst(1500, 0.09, 0.2, 'bandpass', 4, 500, 0, b); }
  }
  glass(k) { if (k === 'clink') for (const [f, t] of [[5200, 0], [6900, 0.05], [4300, 0.11]]) this.burst(f, 0.05, 0.12, 'bandpass', 14, 0, t, this.ui); else { this.burst(620, 0.09, 0.07, 'bandpass', 3, 300, 0, this.ui); this.burst(6100, 0.04, 0.06, 'bandpass', 14, 0, 0.22, this.ui); } } // ice against the glass, and a sip
  lift(k) { const b = (...a) => this.burst(...a, this.ui); if (k === 'ding') { b(1318, 0.5, 0.16, 'bandpass', 40, 0, 0); b(1046, 0.7, 0.14, 'bandpass', 40, 0, 0.16); } else if (k === 'hum') { b(95, 0.9, 0.5, 'lowpass', 1, 70, 0); b(210, 0.8, 0.12, 'bandpass', 4, 180, 0.05); } else { b(k === 'slide' ? 900 : 760, 0.75, 0.10, 'bandpass', 1.4, k === 'slide' ? 1500 : 420, 0.03); b(140, 0.10, 0.35, 'lowpass', 1, 80, k === 'slide' ? 0 : 0.95); } } // the bell, the doors on their rails, the ride
  door(k) { if (k === 'latch') { this.burst(1700, 0.03, 0.22, 'bandpass', 2.5, 0, 0, this.ui); this.burst(420, 0.07, 0.3, 'lowpass', 1, 120, 0.03, this.ui); } else { this.burst(130, 0.16, 0.9, 'lowpass', 1.2, 50, 0, this.ui); this.burst(900, 0.05, 0.3, 'bandpass', 1, 300, 0, this.ui); } } // a car door: the latch, and the deep thud when it falls shut
  alarm(far) { const n = this.ctx.currentTime; if (n < (this.la || 0)) return; this.la = n + 6; const v = 0.05 * Math.max(0.2, 1 - far / 60); for (let i = 0; i < 9; i++) for (const [f, k] of [[415, 1], [523, 0.8]]) this.burst(f, 0.3, v * 9 * k * (1 - i * 0.09), 'bandpass', 26, 0, 0.25 + i * 0.62); } // a parked car complains, quieter from beep to beep
  whoosh(v = 0.5, up = false) { this.burst(up ? 300 : 1400, 0.45, v, 'bandpass', 0.9, up ? 2200 : 260, 0, this.ui); }
  thunder(far) { const v = Math.max(0.3, 1.25 - far / 3200); this.burst(900, 0.35, v * 0.35, 'lowpass', 0.6, 160); for (const [d, l, g] of [[0.05, 1.9, 1], [0.7, 2.2, 0.6], [1.5, 2.6, 0.4]]) this.burst(150, l, v * g, 'lowpass', 0.6, 38, d); }
  pop(k) { const f = 160 + Math.random() * 260; this.burst(f, 0.05 + Math.random() * 0.05, 0.9 * k, 'lowpass', 1.5); this.burst(1500 + Math.random() * 1500, 0.025, 0.4 * k); }
  // w: { pipe, wet, kerb, crowd (0..1), siren (0..1), listener } from the race
  update(on, car, inp, w = {}, dt = 1 / 60) {
    const t = this.ctx.currentTime, S = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k); S(this.out.gain, on ? 0.85 * (w.near ?? 1) : 0, on ? 0.08 : 0.15); this.music.tick(dt); if (!on) return;
    const v = car.speed || 0, rev = car.rpm, cut = car.shiftT > 0, nit = car.boost > 0 || car.nitroOn, V = this.eng?.v || VOICES.comet, was = this.th; this.th += ((inp.throttle || 0) - this.th) * Math.min(1, dt * 14); const th = cut ? 0.05 : this.th, free = car.spec?.loud || 0, pops = V.pops * (1 + 0.45 * free); if (free || this.tail) this.free(free);
    this.eng?.set(rev, clamp(th), (0.34 + th * 0.4 + rev * 0.22) * (nit ? 1.12 : 1), w.dop ?? 1, cut ? 0.012 : 0.03);
    if (car.kick > (this.wasK || 0) + 0.05) { this.burst(160, 0.3, 0.7, 'lowpass', 1, 60); this.burst(700, 0.45, 0.35, 'bandpass', 0.8, 2600); } this.wasK = car.kick || 0; // shooting out of a drift
    if (car.tricking && !this.wasT) this.burst(420, 0.5, 0.4, 'bandpass', 0.7, 1500); this.wasT = car.tricking; // the air rushing round a spinning car
    // exhaust: a bang on full-throttle gear changes, crackle and pops when the driver lifts off at high revs
    if (car.shifted) { car.shifted = false; if (this.th > 0.5) { this.burst(240, 0.1, 0.45, 'lowpass', 1, 70); if (!V.ev && Math.random() < 0.55 * pops) { this.pop(0.9); car.pop = 0.09; } } }
    if (was > 0.55 && (inp.throttle || 0) < 0.2 && rev > 0.5) { if (!this.lifted) { this.lifted = true; this.crack = V.ev ? 0 : 0.35 + rev * 0.8 * pops; if (V.turbo && this.spool > 0.45) for (let i = 0; i < 5; i++) this.burst(2600 - i * 260, 0.07, 0.3 * this.spool * V.turbo * (1 - i * 0.14), 'bandpass', 1.6, 900, i * 0.055); } } else if ((inp.throttle || 0) > 0.5) this.lifted = false;
    if (this.crack > 0) { this.crack -= dt; if (Math.random() < dt * 26 * pops * (0.3 + this.crack)) { this.pop(0.35 + Math.random() * 0.6); car.pop = 0.06; } }
    this.spool += (th * rev - this.spool) * Math.min(1, dt * (th > 0.3 ? 1.9 : 4)); const tb = V.turbo || 0; S(this.tw.frequency, V.whine ? 2200 + rev * 5200 : 3600 + this.spool * 6400, 0.04); S(this.twG.gain, tb * this.spool ** 2 * 0.028 + (V.whine || 0) * rev * 0.03);
    S(this.intake.g, V.ev ? 0 : th * rev * (0.05 + tb * 0.07)); S(this.intake.fl.frequency, 500 + rev * 1700);
    // tyres
    let sl = 0; for (const q of car.wheels) if (q.contact) sl = Math.max(sl, q.slide); const wet = w.wet || 0, s = sl > 0.12 && v > 4 ? Math.min(1, sl * 1.3) : 0;
    S(this.sqG.gain, s * s * 0.17 * (1 - wet * 0.55), 0.04); S(this.scrub.g, s * 0.5); S(this.scrub.fl.frequency, 480 + v * 6 + sl * 200); for (const q of this.sq) S(q.o.frequency, q.f * (0.82 + Math.min(0.35, v * 0.006) + sl * 0.12), 0.06);
    S(this.road.g, car.contacts ? Math.min(0.42, v / 105) : 0); S(this.road.fl.frequency, 160 + v * 2.4); S(this.hiss.g, car.contacts ? wet * Math.min(0.12, v / 420) : 0); S(this.wind.g, Math.min(0.42, v * v / 15500 + (w.rush || 0) * 0.11) + (car.contacts ? 0 : 0.08), 0.2); S(this.wind.fl.frequency, 350 + v * 9);
    if (w.kerb && v > 6) { this.kerbT -= dt * v; if (this.kerbT <= 0) { this.kerbT = 1.05; this.burst(105, 0.05, 0.55, 'lowpass', 1.5); } } // ribs of the kerb under the wheels
    S(this.jet.g, nit ? 0.42 : 0, 0.08); S(this.jet.fl.frequency, 500 + v * 6); if (nit && !this.wasN) { this.burst(500, 0.5, 0.6, 'bandpass', 0.8, 2400); this.burst(80, 0.35, 0.8, 'lowpass', 1, 45); } this.wasN = nit; if (car.contacts && this.nair) { } this.nair = !car.contacts;
    S(this.scr.g, car.hit && car.hit.scrape > 6 ? 0.3 : 0, 0.04); if (car.hit && car.hit.v > 2.5) this.hit(car.hit.v); if (car.justLanded > 0.25) { this.burst(95, 0.3, 1.1 * car.justLanded, 'lowpass', 1, 45); this.burst(700, 0.14, 0.4 * car.justLanded); }
    S(this.wet.gain, w.pipe ? 0.75 : w.echo ? 0.22 : 0.07, 0.25); S(this.crowd.g, (w.crowd || 0) * (0.2 + 0.06 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 5.1)), 0.3);
    if (w.siren > 0.01) { const y = (t * 0.55) % 1, wail = y < 0.72 ? 640 + 620 * Math.sin(y / 0.72 * Math.PI) : 700 + 480 * (Math.floor(t * 9) % 2); S(this.si.frequency, wail, 0.02); } S(this.siG.gain, (w.siren || 0) * 0.12, 0.1);
    // rivals: heard from where they are, pitched up as they close in and down as they pull away
    const L = w.listener; for (const r of this.riv) {
      const a = r.car, dx = a.pos.x - L.p.x, dy = a.pos.y - L.p.y, dz = a.pos.z - L.p.z, D = Math.max(3, Math.hypot(dx, dy, dz)), close = ((a.vel.x - car.vel.x) * dx + (a.vel.y - car.vel.y) * dy + (a.vel.z - car.vel.z) * dz) / D;
      r.p.pan.setTargetAtTime(clamp((dx * L.r.x + dy * L.r.y + dz * L.r.z) / D * 0.85, -1, 1), t, 0.05); r.e.set(a.rpm, 1, D > 130 ? 0 : 0.6 * Math.min(1, 7 / D) * (1 - D / 130), clamp(340 / (340 + close * 1.4), 0.7, 1.4));
      if (D < 7 && Math.abs(close) < 60 && a.vel.distanceTo(car.vel) > 11 && !(r.pass > t)) { r.pass = t + 1.2; this.burst(700, 0.4, 0.4, 'bandpass', 0.8, 260); } // the rush of air as cars pass
    }
  }
}
function hall(C) { const n = C.sampleRate * 1.8 | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * (0.5 - 0.4 * i / n); q[i] = l * Math.exp(-i / n * 6.2) * Math.min(1, i / 900) * 0.6; } } return b; } // the echo of a large stone room
