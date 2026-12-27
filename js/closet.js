// The wardrobe: the camera comes round to the front, the person looks back at you, and you pick who you are and what you wear.
import * as THREE from 'three';
import { PEOPLE, FITS } from './person.js';
import { castU } from './cast.js';
const V3 = THREE.Vector3, ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ALL = [...PEOPLE, ...FITS].map((p) => p.id);
const tile = (id, name, on, k) => { const i = ALL.indexOf(id); return `<button data-${k}="${id}" class="${on ? 'sel' : ''}" aria-pressed="${on}"><i style="background-position:${(i % 8) / 7 * 100}% ${Math.floor(i / 8) / 3 * 100}%"></i><span>${name}</span></button>`; };
export class Closet {
  constructor(walk, el, { who, fit, wear, close }) { // who(), fit(): what is worn now; wear(person, outfit): changes it and says when it is done
    Object.assign(this, { walk, el, who, fit, wear, shut: close, t: 0, face: 0, near: 0, y0: walk.yaw, p0: walk.pitch, from: null, busy: 0 }); this.draw(); el.classList.add('on'); el.querySelector('.wearB').scrollTop = 0; { const q = el.querySelector('.who .sel'); if (q) q.parentElement.scrollLeft = q.offsetLeft - q.parentElement.offsetLeft - 80; }
    this.off = this.away(); if (walk.man) walk.man.lid = 0.13;
  }
  away() { // which way has room for the camera: first from the front, else turn the person towards free space
    const W = this.walk; let best = W.face, d = 0; for (let i = 0; i < 12; i++) { const a = W.face + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52, r = W.clear(new V3(W.x, W.y + 1.1, W.z), new V3(Math.sin(a), 0.02, Math.cos(a)), 3.6); if (r > d + 0.5) { d = r; best = a; } if (d > 3.4) break; } this.dir = best; this.room = d; return best;
  }
  draw() {
    const w = this.who(), f = this.fit(), P = PEOPLE.find((p) => p.id === w); this.el.querySelector('.wearB').innerHTML = `<div class="who">${PEOPLE.map((p) => tile(p.id, p.name, p.id === w, 'w')).join('')}</div><h4>What ${P.name} wears</h4><div class="fits">${FITS.filter((q) => q.g === P.g).map((q) => tile(q.id, q.name, q.id === f, 'f')).join('')}</div>`;
    const go = async (b, id, fit) => { if (this.busy) return; this.busy = 1; b.classList.add('busy'); try { await this.wear(id, fit); } finally { this.busy = 0; const box = this.el.querySelector('.wearB'), y = box.scrollTop, x = box.firstElementChild.scrollLeft; this.draw(); box.scrollTop = y; box.firstElementChild.scrollLeft = x; if (this.walk.man) this.walk.man.lid = 0.13; } };
    this.el.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => go(b, b.dataset.w))); this.el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => go(b, this.who(), b.dataset.f)));
  }
  frame(dt) { const W = this.walk, M = W.man; this.t += dt; W.vx = W.vz = 0; if (!M) return; W.face += Math.atan2(Math.sin(this.dir - W.face), Math.cos(this.dir - W.face)) * (1 - Math.exp(-dt * 6)); M.go(0, dt); M.look = W.camera.position; { const a = this.dir + 0.62; castU.uKd.value.lerp(_e.set(Math.sin(a) * 0.8, 0.78, Math.cos(a) * 0.8).normalize(), 1 - Math.exp(-dt * 6)).normalize(); if (M.U.uKc.value !== this.lamp) { this.old = M.U.uKc.value; M.U.uKc.value = this.lamp = this.old.clone(); } this.lamp.copy(this.old).multiplyScalar(1.45); } /* a lamp beside the mirror */ this.near += (this.face - this.near) * (1 - Math.exp(-dt * 5)); if (Math.hypot(W.t.mx, W.t.my) > 0.6 || W.keys.KeyW || W.keys.KeyS) this.close(); }
  view(C, dt) {
    const W = this.walk, P = W.house.pos, tall = innerHeight > innerWidth, n = this.near, wide = 1 - n; this.from ??= { p: C.position.clone(), q: C.quaternion.clone(), f: C.fov }; const k = ease(clamp(this.t / 0.9, 0, 1));
    const a = this.dir - Math.sin(W.yaw - this.y0) * 2.4 * (Math.abs(W.yaw - this.y0) < 1.57 ? 1 : 0) - (Math.abs(W.yaw - this.y0) < 1.57 ? 0 : Math.sign(W.yaw - this.y0) * (2.4 + (Math.abs(W.yaw - this.y0) - 1.57) * 1.5)), up = clamp((W.pitch - this.p0) * -0.8, -0.25, 0.6), fov = tall ? 44 : 34;
    const mid = 0.93 * wide + 1.62 * n, D = (tall ? 5.3 : 3.7) * wide + (tall ? 1.55 : 1.05) * n, dir = _a.set(Math.sin(a) * Math.cos(up), Math.sin(up) + 0.03, Math.cos(a) * Math.cos(up)), at = _b.set(W.x, W.y + mid, W.z), far = Math.min(D, Math.max(0.7, W.clear(at, dir, D + 0.2) - 0.15)); this.d = this.d ? this.d + (far - this.d) * (1 - Math.exp(-dt * (far < this.d ? 20 : 4))) : far; const f2 = Math.min(74, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * D / this.d) * 180 / Math.PI);
    C.position.copy(at).addScaledVector(dir, this.d).add(P); const h = this.d * Math.tan(f2 * Math.PI / 360), rt = _c.set(Math.cos(a), 0, -Math.sin(a)); at.add(P); if (tall) at.y -= h * 0.52; else at.addScaledVector(rt, h * C.aspect * clamp(186 / (innerWidth / 2), 0, 0.5)); C.up.set(0, 1, 0); C.lookAt(at); C.fov = f2;
    if (k < 1) { _d.copy(C.position); _q.copy(C.quaternion); C.position.lerpVectors(this.from.p, _d, k); C.quaternion.slerpQuaternions(this.from.q, _q, k); C.fov = this.from.f + (f2 - this.from.f) * k; } if (W.man) W.man.hide = false; if (C.view?.enabled) C.clearViewOffset(); C.updateProjectionMatrix();
  }
  close() { const W = this.walk; if (W.act !== this) return; this.el.classList.remove('on'); W.act = null; W.near = '-'; if (W.man) { W.man.look = null; W.man.lid = undefined; if (this.old && W.man.U.uKc.value === this.lamp) W.man.U.uKc.value = this.old; W.man.env = null; } W.yaw = W.lookY = W.face; W.pitch = W.lookP = -0.1; this.shut?.(); }
}
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _q = new THREE.Quaternion();
