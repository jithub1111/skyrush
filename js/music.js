// The soundtrack: original electronic tracks played live by the game, so they can follow the race. Calm in menus, building with speed.
const N = (m) => 440 * 2 ** ((m - 69) / 12);
// four chords each (root note, minor/major), a bass rhythm and an arpeggio, all in 16ths
export const SONGS = [
  { name: 'Wet Asphalt', bpm: 126, chords: [[45, 0], [41, 1], [48, 1], [43, 1]], bass: 'x.xx..x.x.xx.xx.', arp: [0, 7, 12, 15, 12, 7, 3, 7], kick: 'x...x...x...x...', snare: '....x.......x...', swing: 0 },
  { name: 'Skyline Drive', bpm: 118, chords: [[42, 0], [38, 1], [45, 1], [40, 1]], bass: 'x..x..x.x..x..x.', arp: [12, 7, 3, 0, 3, 7, 12, 19], kick: 'x...x...x...x...', snare: '....x.......x...', swing: 0.08 },
  { name: 'Redline', bpm: 172, chords: [[40, 0], [40, 0], [36, 1], [38, 1]], bass: 'x.....x...x.....', arp: [0, 12, 7, 15, 0, 12, 7, 19], kick: 'x.........x.....', snare: '....x.......x...', swing: 0 },
  { name: 'Night Shift', bpm: 140, chords: [[43, 0], [39, 1], [46, 1], [41, 1]], bass: 'x..x....x.x...x.', arp: [0, 3, 7, 10, 12, 10, 7, 3], kick: 'x..x......x.....', snare: '........x.......', swing: 0.05 },
];
export class Music {
  constructor(C, out) {
    this.C = C; this.on = true; this.song = null; this.energy = 0.2; this.lp = C.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 9000; this.duck = C.createGain(); this.g = C.createGain(); this.duck.connect(this.lp); this.g.connect(this.lp); this.lp.connect(out);
    const d = (this.dl = C.createDelay(1)), fb = C.createGain(); fb.gain.value = 0.38; this.send = C.createGain(); this.send.gain.value = 0.35; this.send.connect(d); d.connect(fb).connect(d); d.connect(this.duck);
    const sr = C.sampleRate, mk = (len, f) => { const b = C.createBuffer(1, Math.floor(len * sr), sr), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = f(i / sr, i / x.length); return b; }, r = () => Math.random() * 2 - 1; let ph = 0, h = 0;
    this.kickB = mk(0.34, (t, u) => { ph += 2 * Math.PI * (46 + 170 * Math.exp(-t * 34)) / sr; return Math.tanh(Math.sin(ph) * 1.7) * Math.exp(-t * 9) * (1 - u) + r() * 0.25 * Math.exp(-t * 300); });
    this.snB = mk(0.3, (t, u) => { const n = r(), q = n - h; h = n; return (q * 0.42 * Math.exp(-t * 15) + Math.sin(2 * Math.PI * 188 * t) * 0.5 * Math.exp(-t * 28)) * (1 - u); });
    this.hatB = mk(0.09, (t) => { const n = r(), q = n - h; h = n; return q * 0.3 * Math.exp(-t * 55); }); this.opB = mk(0.26, (t, u) => { const n = r(), q = n - h; h = n; return q * 0.26 * Math.exp(-t * 11) * (1 - u); });
  }
  play(i, energy = 0.2) { this.energy = energy; if (this.song === SONGS[i % SONGS.length]) return; this.song = SONGS[i % SONGS.length]; this.step = 0; this.t = this.C.currentTime + 0.15; this.dl.delayTime.value = 60 / this.song.bpm * 0.75; this.fresh = true; }
  hit(b, t, v, out = this.g, r = 1) { const s = this.C.createBufferSource(), g = this.C.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.value = v; s.connect(g).connect(out); s.start(t); }
  note(type, f, t, len, v, cut, out, det = 0) { const C = this.C, o = C.createOscillator(), g = C.createGain(), l = C.createBiquadFilter(); o.type = type; o.frequency.value = f; o.detune.value = det; l.type = 'lowpass'; l.Q.value = 3; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(90, cut * 0.28), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.012, len * 0.2)); g.gain.setValueAtTime(v, t + len * 0.55); g.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(l).connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); return g; }
  pad(ch, t, len, v) { for (const [i, k] of [0, 7, ch[1] ? 16 : 15, 24].entries()) { const C = this.C, o = C.createOscillator(), g = C.createGain(); o.type = 'sawtooth'; o.frequency.value = N(ch[0] + k + 12); o.detune.value = [-7, 6, -4, 8][i]; const l = C.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(420, t); l.frequency.linearRampToValueAtTime(700 + this.energy * 1500, t + len * 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + len * 0.25); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.08); o.connect(l).connect(g).connect(this.duck); o.start(t); o.stop(t + len * 1.1); } }
  tick() { // keeps a fifth of a second of notes queued up
    const C = this.C, s = this.song; if (!s || !this.on || C.state !== 'running') { this.idle = true; return; } if (this.idle || this.t < C.currentTime - 0.3) { this.t = C.currentTime + 0.06; this.idle = false; }
    this.lp.frequency.setTargetAtTime(this.muffle ? 420 : 3500 + this.energy * 11000, C.currentTime, 0.25);
    const q = 60 / s.bpm / 4; while (this.t < C.currentTime + 0.2) { this.bar(s, this.step++, this.t + (this.step % 2 ? s.swing * q : 0), q); this.t += q; }
  }
  bar(s, n, t, q) {
    const k = n % 16, bar = Math.floor(n / 16), ch = s.chords[Math.floor(bar / 2) % 4], E = this.energy, part = Math.floor(bar / 8) % 4, drop = part === 2 && bar % 8 < 4, major = ch[1];
    if (k === 0 && bar % 2 === 0) this.pad(ch, t, q * 32, 0.036);
    const drums = E > 0.3 && !drop; if (drums && s.kick[k] === 'x') { this.hit(this.kickB, t, 0.95); const g = this.duck.gain; g.setValueAtTime(0.35, t); g.linearRampToValueAtTime(1, t + q * 2.6); }
    if (drums && s.snare[k] === 'x') this.hit(this.snB, t, 0.6); if (drums && bar % 8 === 7 && k > 11) this.hit(this.snB, t, 0.22 + (k - 12) * 0.09, this.g, 1.1);
    if (E > 0.45 && !drop) { if (k % 4 === 2) this.hit(this.opB, t, 0.42); if (E > 0.6 || k % 2 === 0) this.hit(this.hatB, t, k % 4 ? 0.22 : 0.34, this.g, 0.95 + Math.random() * 0.1); }
    if ((E > 0.25 || part) && s.bass[k] === 'x') { const f = N(ch[0] - 12 + (k === 14 && part % 2 ? 7 : 0)), len = q * (s.bpm > 160 ? 4 : 1.7); this.note('sawtooth', f, t, len, 0.24, 260 + E * 1300, this.duck); this.note('sine', f / (f > 70 ? 2 : 1), t, len, 0.3, 900, this.duck); }
    if ((E > 0.15 && (part || E > 0.5)) && (E > 0.55 || k % 2 === 0)) { let iv = s.arp[k % s.arp.length]; if (major && (iv === 3 || iv === 15)) iv++; const g = this.note('square', N(ch[0] + 24 + iv), t, q * 1.5, 0.045 + E * 0.03, 900 + E * 3800, this.duck, 4); g.connect(this.send); }
    if (E > 0.7 && part % 2 === 1 && k % 8 === 0) { const L = [12, 15, 19, 17, 15, 12, 10, 12][(bar * 2 + k / 8) % 8]; for (const d of [-9, 9]) { const g = this.note('sawtooth', N(ch[0] + 24 + L + (major && L === 15 ? 1 : 0)), t, q * 7, 0.038, 2600, this.duck, d); g.connect(this.send); } }
  }
  sting(win) { const t = this.C.currentTime + 0.05, r = (this.song?.chords[0][0] || 45) + 24; (win ? [0, 4, 7, 12, 16, 19] : [12, 10, 7, 3]).forEach((k, i) => { const g = this.note('sawtooth', N(r + k), t + i * 0.09, 0.9, 0.09, 3800, this.g); g.connect(this.send); }); }
}
