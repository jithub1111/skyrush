// The houses of the city with everything on their walls and roofs, kept in a grid of squares (CELL metres). Each picture takes only the squares, and of those only
// the houses, that the camera sees or that throw a shadow into the sharp shadow map; small parts are left out where they would be smaller than a dot, and round
// towers become plainer with the distance. All houses of one shape are one batch, however many there are.
import * as THREE from 'three';
import { shadowFirst, send } from './cull.js';
const CELL = 100;
const _c = new THREE.Color();

// how large a part looks, in metres: thin slabs count by their height, beams by their width. Lit things carry further
export function look(k, sx, sy, sz) { const s = sx > 5 && sz > 5 || k.startsWith('cap_') && sy < 2 ? sy * 1.3 : Math.max(Math.min(sx, sy), Math.min(Math.max(sx, sy), sz)); return k === 'ad' || k.startsWith('glo') ? s * 2.5 : s; }

// kept: the houses { x0.., parts }; without a batch yet. In small steps, so it can be made while somebody drives
export function* sort(kept, skip) {
  const cells = new Map(), all = {}; let n = 0; for (const b of kept) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, id = Math.floor(x / CELL) * 10007 + Math.floor(z / CELL); let c = cells.get(id); if (!c) cells.set(id, c = { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, r: 0, top: 0, l: [] }); c.l.push(b); }
  const push = (k, m, col, size, extra) => { const a = (all[k] ||= { m: [], c: [], s: [], b: [], n: 0 }); a.m.push(...m); _c.set(col); a.c.push(_c.r, _c.g, _c.b); a.s.push(size); if (extra) a.b.push(...extra); return a.n++; };
  for (const c of cells.values()) { c.l = c.l.map((b) => {
    const w = b.x1 - b.x0, l = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, o = { x, z, r: Math.hypot(w, l) / 2 + 1.5, top: b.h, k: {} }, put = (k, ...a) => { const i = push(k, ...a), q = (o.k[k] ||= [i, i]); q[1] = i + 1; };
    put('bld' + (b.shp || ''), [w, b.h - b.y0, l, x, b.y0, z], b.c, 1e6, [b.st, b.sd * 97 + (b.x0 % 13), b.y0, b.h]);
    const P = (b.parts || []).filter((p) => !skip.test(p[0])).sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0)); for (const p of P) { put(p[0], [p[4], p[5], p[6], p[1], p[2], p[3]], p[7], look(p[0], p[4], p[5], p[6])); o.top = Math.max(o.top, p[2] + p[5]); o.r = Math.max(o.r, Math.hypot(Math.abs(p[1] - x) + p[4] / 2, Math.abs(p[3] - z) + p[6] / 2)); }
    c.top = Math.max(c.top, o.top); c.r = Math.max(c.r, Math.hypot(x - c.x, z - c.z) + o.r); o.k = Object.entries(o.k); return o; }); if (++n % 12 === 0) yield; }
  for (const k in all) { const a = all[k]; a.m = new Float32Array(a.m); a.c = new Float32Array(a.c); a.s = new Float32Array(a.s); a.b = a.b.length ? new Float32Array(a.b) : null; yield; }
  return { cells: [...cells.values()], all };
}

export class Stock {
  constructor(parent, geo, lo, mats, matOf, phone) { this.g = parent; this.geo = geo; this.lo = lo; this.mats = mats; this.matOf = matOf; this.reach = phone ? 700 : 1150; this.plain = phone ? 200 : 380; this.sets = {}; this.d = null; }
  batch(k, lo, n) { const g = (lo ? this.lo[k] : this.geo[k]).clone(), m = shadowFirst(new THREE.InstancedMesh(g, this.mats[this.matOf[k]], 0)); m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); if (k.startsWith('bld')) g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); for (let i = 0; i < n; i++) m.instanceMatrix.array[i * 16 + 15] = 1; m.castShadow = !k.startsWith('glo'); m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; m.name = 'city ' + k + (lo ? ' plain' : ''); this.g.add(m); return m; }
  set(d) { this.d = d; for (const k in d.all) { const n = d.all[k].n; let s = this.sets[k]; if (!s || s.max < n) { if (s) for (const m of s.m) { this.g.remove(m); m.geometry.dispose(); m.dispose(); } const max = Math.ceil(n * 1.05); s = this.sets[k] = { max, m: this.lo[k] ? [this.batch(k, 0, max), this.batch(k, 1, max)] : [this.batch(k, 0, max)] }; } } for (const k in this.sets) for (const m of this.sets[k].m) { m.count = m.full = 0; m.visible = false; } }
  small() { return ['part', 'metal', 'ad'].flatMap((k) => this.sets[k]?.m || []); }
  // cam: where from; E: what the camera and the shadow map see, null for everything; rest: the houses out of the picture follow at the end of each batch, for the
  // photographs of the surroundings (see City.around); bake: for the shadow picture of the whole city, whose dots are 1.5 m wide (the same batches are the picture of that moment, so close by nothing is left out)
  fill(cam, E, rest, bake) {
    const { d, sets } = this; if (!d) return; const lit = [], seen = [], out = []; for (const c of d.cells) {
      if (E) { const s = E.faces(c.x, c.top / 2, c.z, Math.hypot(c.r, c.top / 2)) && !E.hz.hides(c.x, c.top, c.z, c.r), l = E.shades(c.x, c.z, c.r, c.top); if (!s && !l) { if (rest) out.push(...c.l); continue; } for (const o of c.l) if (l && E.shades(o.x, o.z, o.r, o.top)) lit.push(o); else if (s && E.faces(o.x, o.top / 2, o.z, Math.hypot(o.r, o.top / 2)) && !E.hz.hides(o.x, o.top, o.z, o.r)) seen.push(o); else if (rest) out.push(o); } else lit.push(...c.l); }
    for (const k in sets) for (const m of sets[k].m) m.count = m.cast = 0;
    const lay = (L) => { for (const o of L) { const e = Math.hypot(Math.max(0, Math.hypot(o.x - cam.x, o.z - cam.z) - o.r), Math.max(0, cam.y - o.top)), s = bake ? Math.min(1, e / this.reach) : e / this.reach, far = e > this.plain ? 1 : 0; for (const [k, [a, b]] of o.k) { const S = sets[k], m = S.m[far] || S.m[0], D = d.all[k], M = m.instanceMatrix.array, C = m.instanceColor.array, B = D.b && m.geometry.attributes.aB.array; let n = m.count; for (let i = a; i < b; i++) { if (D.s[i] < s) continue; const p = i * 6, q = n * 16; M[q] = D.m[p]; M[q + 5] = D.m[p + 1]; M[q + 10] = D.m[p + 2]; M[q + 12] = D.m[p + 3]; M[q + 13] = D.m[p + 4]; M[q + 14] = D.m[p + 5]; C[n * 3] = D.c[i * 3]; C[n * 3 + 1] = D.c[i * 3 + 1]; C[n * 3 + 2] = D.c[i * 3 + 2]; if (B) for (let j = 0; j < 4; j++) B[n * 4 + j] = D.b[i * 4 + j]; n++; } m.count = n; } } };
    const each = (f) => { for (const k in sets) for (const m of sets[k].m) f(m, k); }; lay(lit); each((m) => { m.cast = m.count; }); lay(seen); each((m) => { m.main = m.count; }); lay(out);
    each((m, k) => { const n = (m.full = m.count); m.count = m.main; m.visible = n > 0; m.castShadow = m.cast > 0 && !k.startsWith('glo'); if (n) send(m, n); });
  }
  around(on) { for (const k in this.sets) for (const m of this.sets[k].m) m.count = on ? m.full : m.main; }
}
