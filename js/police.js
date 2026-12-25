// Pursuit units: rivals that drive to stop you instead of beating you. They close in, pull alongside, lean on the car and box it in.
import * as THREE from 'three';
import { Bot } from './bots.js';
const V3 = THREE.Vector3, _v = new V3();
function signTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#05070c'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffffff'; g.font = '700 46px "Russo One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', 128, 35); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export class Police {
  constructor(scene, glowTex) { this.scene = scene; this.glowTex = glowTex; this.units = []; this.s = { bust: 0, wrecks: 0 }; }
  start({ path, world, spec, n, skill, car, idx }) {
    this.stop(); this.car = car; this.s = { bust: 0, wrecks: 0, t: 0 }; this.t = 0;
    for (let i = 0; i < n; i++) { const b = new Bot(spec, i, path, world, this.scene, skill, { color: i % 2 ? '#0c1220' : '#dfe5ec', accent: '#0c1220' }); b.name = 'Unit ' + (i + 1); b.hunt = car; b.goal = [3, -2, 6][i % 3]; b.levels = { min: 0.8, max: 1.75 }; b.onMesh = (m) => this.bar(b, m); this.bar(b, b.mesh); b.place(Math.max(1, idx - 24 - i * 16), i % 2 ? 3 : -3); this.units.push(b); }
    const cars = [car, ...this.units.map((b) => b.car)]; for (const b of this.units) b.setRivals(cars.filter((c) => c !== car));
  }
  stop() { this.units.forEach((b) => b.dispose()); this.units = []; }
  bar(b, mesh) { // light bar, sign and flashing glow
    const L = b.spec.look, g = new THREE.Group(), y = L.roof + 0.05, box = (w, h, d, m, x = 0, yy = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, yy, z); g.add(o); return o; };
    const lit = (r, gg, bb) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gg, bb), fog: false }); b.lamps = [lit(6, 0.1, 0.1), lit(0.1, 0.3, 7)]; this.sign ||= new THREE.MeshBasicMaterial({ map: signTex(), fog: false });
    box(1.16, 0.05, 0.3, new THREE.MeshStandardMaterial({ color: '#0a0b0d', roughness: 0.5 })); box(0.46, 0.1, 0.24, b.lamps[0], -0.33, 0.07); box(0.46, 0.1, 0.24, b.lamps[1], 0.33, 0.07); box(0.2, 0.09, 0.22, new THREE.MeshStandardMaterial({ color: '#d9dde2', roughness: 0.3 }), 0, 0.07);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.15), this.sign); sg.position.set(0, 0.2, 0); const s2 = sg.clone(); s2.rotation.y = Math.PI; g.add(sg, s2);
    b.halo = [[1, 0.06, 0.05], [0.08, 0.2, 1]].map((c, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(...c).multiplyScalar(1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.position.set(i ? 0.36 : -0.36, 0.1, 0); s.scale.setScalar(1.9); g.add(s); return s; });
    g.position.set(0, y, -0.25); mesh.add(g);
  }
  save() { return { s: { ...this.s } }; }
  load(o) { this.s = { ...o.s }; }
  hit(a, b, v) { // called for every contact between cars; a hard one can take a unit out of the chase
    const u = this.units.find((q) => q.car === a || q.car === b); if (!u) return null; const me = a === this.car || b === this.car; if (!me) return null;
    if (v > 6.5 && !u.out) { u.wreckT = (u.wreckT || 0) + v; if (u.wreckT > 19) { this.wreck(u); return 'Takedown'; } } else this.s.bust = Math.min(1, this.s.bust + 0.015); return null;
  }
  wreck(u) { u.out = 5; u.wreckT = 0; this.s.wrecks++; u.car.w.y += (Math.random() - 0.5) * 7; u.car.vel.y += 3.5; }
  flash(b, now = performance.now() / 1000) { // the light bar
    const f = Math.floor(now * 7 + b.goal) % 4, on = [f < 2 && !b.out, f > 1 && !b.out]; b.lamps.forEach((m, i) => m.color.setRGB(...(i ? [0.02, 0.06, 1] : [1, 0.03, 0.03])).multiplyScalar(on[i] ? 9 : 0.12)); b.halo.forEach((s, i) => { s.material.opacity = on[i] ? 0.8 : 0; s.scale.setScalar(Math.max(0.55, Math.min(2.6, 0.35 + 0.035 * b.car.pos.distanceTo(this.eye || this.car.pos)))); });
  }
  blink(eye) { this.eye = eye; for (const b of this.units) this.flash(b); this.eye = null; }
  update(dt, idx, racing) { // returns 1 when the player has been stopped
    const c = this.car, now = performance.now() / 1000; this.close = 1e9;
    for (const b of this.units) {
      b.car.pos.distanceTo(c.pos) < this.close && (this.close = b.car.pos.distanceTo(c.pos)); b.wreckT = Math.max(0, (b.wreckT || 0) - dt * 2);
      if (b.car.hit && b.car.hit.v > 13 && !b.out && racing) this.wreck(b);
      this.flash(b, now);
      if (b.out) { b.out -= dt; b.stall = true; if (b.out <= 0) { b.out = 0; b.stall = false; b.place(Math.max(2, idx - 95), 0, Math.min(45, c.speed)); } }
      else if (racing && (b.aheadT = c.speed < 9 && b.progress() > b.playerAt + 25 ? (b.aheadT || 0) + dt : 0) > 1.5) { b.aheadT = 0; b.place(Math.max(2, idx - 80 - 14 * Math.abs(b.goal)), b.goal > 0 ? 3 : -3, 15); } // drove past a driver who stopped: come back from behind
      else if (racing && (b.progress() < b.playerAt - 260 || b.car.pos.distanceTo(c.pos) > 330)) b.place(Math.max(2, idx - 110), b.goal > 0 ? 3 : -3, Math.max(20, Math.min(60, c.speed + 6)));
    }
    if (racing) { const boxed = this.close < 12 && c.speed < 9; this.s.bust = Math.max(0, Math.min(1, this.s.bust + (boxed ? dt * 0.33 : -dt * 0.14))); } return this.s.bust >= 1 ? 1 : 0;
  }
}
