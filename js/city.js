// Procedural city: a street grid with varied buildings, street trees, lamps, parked cars and moving traffic,
// surrounded by countryside, hills and the sea. Everything is instanced and kept in a grid of 100 m squares, so only
// what the camera (or the shadow map) can see is drawn: houses in stock.js, street furniture in fill().
import { hillMaterial } from './rock.js';
import * as THREE from 'three';
import { rng, facadeMaterial, adMaterial, groundMaterial, partMaterial } from './citymats.js';
import { treeGeometry, leafMaterial, lampGeometry, signalGeometry, propMaterial, haloMaterial, coneMaterial, CAR_COLORS, detailGeometries, plainGeometries } from './props.js';
import { KINDS, kindOf, standIn, dress } from './fleet.js';
import { SHAPES, capGeometries, glowMaterial, beaconMaterial, Landmarks } from './skyline.js';
import { asphaltTex } from './track.js';
import { at, regions, curb, kerbs, dropped, KERB, ROUND, SLOPE, APRON } from './land.js';
import { setOcclusion, OCC_SIZE, U } from './env.js';
import { Sight, shadowFirst, own, release, send } from './cull.js';
import { Stock, sort } from './stock.js';
import { Trim, gridOf } from './trim.js';
import { BRANDS, world, pickStations, solids, stationGeometry, stationMaterial } from './fuel.js';
import { HOMES } from './estate.js';

const LANE = 4.2; // half the width of the alleys between the buildings of a block
const BLOCK = 100, N = 16, HALF = BLOCK * N, PHONE = matchMedia('(pointer:coarse)').matches;
const PAL = [
  ['#8f979e', '#7e8a94', '#a4a7a8', '#6f7b85'], // glass towers (metal frame colour)
  ['#b7aa94', '#a59c8c', '#c4bba9', '#9d9a93', '#8f8576'], // stone offices
  ['#8b4a35', '#7a3f30', '#9a5a41', '#6d4438', '#a87a5c'], // brick
  ['#c9c4ba', '#b0aca4', '#d3cdc0', '#9fa3a5'], // flats with balconies
  ['#cfd0cd', '#5b6066', '#a7a39b', '#8a7f72'], // modern panels
  ['#cbbfa6', '#b8ab95', '#d6cdb8', '#a99a84', '#8d8577'], // art deco limestone
  ['#e3e4e2', '#c9ccce', '#4d5359', '#d9d2c4', '#2f3439'], // ribbon-window offices
];

const pick2 = (r, a) => a[Math.floor(r() * a.length)];
const WAIT = new Int32Array(24000), REST = new Int32Array(24000); // things in the picture without a sharp shadow, put behind the others; things out of the picture
// the things of one batch by squares of the grid: { x, z, r, l: which ones }
function squares(M, n, R = 14) { const G = new Map(); for (let i = 0; i < n; i++) { const x = M[i * 16 + 12], z = M[i * 16 + 14], id = Math.floor(x / BLOCK) * 10007 + Math.floor(z / BLOCK); let c = G.get(id); if (!c) G.set(id, c = { x: (Math.floor(x / BLOCK) + 0.5) * BLOCK, z: (Math.floor(z / BLOCK) + 0.5) * BLOCK, r: 0, top: 0, l: [] }); c.l.push(i); c.r = Math.max(c.r, Math.hypot(x - c.x, z - c.z) + R); c.top = Math.max(c.top, M[i * 16 + 13] + 12); } return [...G.values()]; }
// a block of the old city from the kerb inwards. aO: metres from the kerb (0 the edge, negative on the pavement), metres along the side, 1 on the upright face. kind as in land.js
function slabGeometry(kind, lo = false) {
  const home = kind === 3, R = home ? 0.8 : ROUND, L = [], P = [], O = []; // L: points of the outline: where from (centre of the corner or on the side), way out, how far along, how much dropped
  const D = home || lo ? [] : [33.2, 34, 36.2, 36.99]; for (let s = 0; s < 4; s++) { const nx = [1, 0, -1, 0][s], nz = [0, 1, 0, -1][s], alley = kind === 2 || kind === 1 && s % 2 === 1, tx = -nz, tz = nx, E = 40 - R, al = [...new Set([-E, ...D.map((d) => -d).reverse(), ...(alley && !lo ? [-5, -4.2, 4.2, 5] : []), ...D, E])];
    for (const a of al) L.push({ x: nx * E + tx * a, z: nz * E + tz * a, nx, nz, a, g: home || lo ? 0 : dropped(a, alley) }); const n = lo ? 2 : 7; for (let k = 1; k < n; k++) { const t = k / n * Math.PI / 2, c = Math.cos(t), e = Math.sin(t); L.push({ x: nx * E + tx * E, z: nz * E + tz * E, nx: nx * c + tx * e, nz: nz * c + tz * e, a: E + R * t, g: 0 }); } }
  const rings = lo ? [[0, -1], [0, 0]] : home ? [[0.012, -1], [0, -0.02], [-0.025, 0], [-0.3, 0], [-0.6, 0]] : [[0.012, -1], [0, -0.02], [-0.025, 0], [-0.32, 0], [-SLOPE, 0]];
  const pt = (q, [o, y], face) => { const top = -0.9 * KERB * q.g * (1 + Math.min(0, o) / SLOPE); P.push(q.x + q.nx * (R + o), y === -1 ? -KERB - 0.01 : top + y, q.z + q.nz * (R + o)); O.push(o, q.a, face); };
  const n = L.length; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], b1 = b.a < a.a - 40 ? { ...b, a: b.a + 80 } : b; for (let r = 0; r < rings.length - 1; r++) { const f = r === 0 ? 1 : 0; pt(a, rings[r], f); pt(a, rings[r + 1], f); pt(b1, rings[r], f); pt(b1, rings[r], f); pt(a, rings[r + 1], f); pt(b1, rings[r + 1], f); } if (!home) { pt(a, rings.at(-1), 0); P.push(0, 0, 0); O.push(-40, 0, 0); pt(b1, rings.at(-1), 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 3)); g.computeVertexNormals(); return g;
}
function apronGeometry() { // one metre of the wedge: from the road up to the top of the kerb, z runs out into the street
  const P = [], O = [], A = [-0.5, 0, 0], B = [0.5, 0, 0], C = [-0.5, -KERB - 0.012, APRON + 0.05], D = [0.5, -KERB - 0.012, APRON + 0.05], E = [-0.5, -KERB - 0.012, 0], F = [0.5, -KERB - 0.012, 0]; for (const p of [A, C, B, B, C, D, A, E, C, B, D, F]) { P.push(...p); O.push(p[2], p[0], 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 3)); g.computeVertexNormals(); return g;
}
export class City {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.near = 900; this.fine = 130; this.sharp = 32; // props are drawn out to `near`, in full detail out to `fine`
    this.lotN = N; this.lots = new Uint8Array(4 * N * N * 4); const lt = new THREE.DataTexture(this.lots, 2 * N, 2 * N); this.plan(); lt.needsUpdate = true;
    const G = 26000, ground = new THREE.Mesh(new THREE.PlaneGeometry(G, G, 64, 64), groundMaterial(asphaltTex(), lt)); this.lots_ = lt;
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; this.group.add(ground); this.ground = ground; this.holes([]); this.pave_(); // just under street-level tracks so they always draw on top
    this.hillA = this.hills();
    this.mats = { bld: facadeMaterial(), part: partMaterial(), metal: partMaterial({ roughness: 0.5, metalness: 0.5 }), ad: adMaterial(), fuel: stationMaterial(), prop: propMaterial(), glo: glowMaterial(), leaf: leafMaterial(), bark: new THREE.MeshStandardMaterial({ color: '#4a3d30', roughness: 0.95 }) };
    const bx = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const trees = [11, 29, 53].map((s) => treeGeometry(s));
    this.geo = { bld: bx, part: bx, metal: bx, ad: bx, lamp: lampGeometry(), signal: signalGeometry() };
    this.matOf = { bld: 'bld', part: 'part', metal: 'metal', ad: 'ad', lamp: 'prop', signal: 'prop' };
    SHAPES.forEach((s, i) => { if (s) { this.geo['bld' + i] = s.g(); this.matOf['bld' + i] = 'bld'; } }); const caps = capGeometries(); for (const k in caps) { this.geo[k] = caps[k]; this.matOf[k] = 'part'; } this.geo.glo = bx; this.matOf.glo = 'glo'; this.geo.glor = caps.cap_round; this.matOf.glor = 'glo';
    const det = detailGeometries(); for (const k in det) { this.geo[k] = det[k]; this.matOf[k] = 'prop'; } for (let i = 0; i < 4; i++) { this.geo['awn' + i] = det.awn.clone().rotateY(i * Math.PI / 2); this.matOf['awn' + i] = 'prop'; }
    trees.forEach(([t, l], i) => { this.geo['trunk' + i] = t; this.geo['leaf' + i] = l; this.matOf['trunk' + i] = 'bark'; this.matOf['leaf' + i] = 'leaf'; });
    this.lo = { lamp: lampGeometry(true), signal: this.geo.signal }; BRANDS.forEach((_, i) => { const k = 'fuel' + i; this.geo[k] = stationGeometry(i, false, true); this.lo[k] = stationGeometry(i, true, true); this.matOf[k] = 'fuel'; }); KINDS.forEach((_, i) => { const k = 'car' + i; this.geo[k] = standIn(i, 'lite'); this.lo[k] = standIn(i, 'lo'); this.matOf[k] = 'prop'; });
    [11, 29, 53].forEach((s, i) => { const [t, l] = treeGeometry(s, 24, 1.7); this.lo['trunk' + i] = t; this.lo['leaf' + i] = l; });
    Object.assign(this.lo, plainGeometries()); for (const k of ['shelter', 'bench', 'kiosk']) this.lo[k] = this.geo[k];
    this.sight = new Sight(); this.wide = false; this.marks = new Landmarks(this.group); this.sets = {}; { const lo = capGeometries(true); this.loB = { glor: lo.cap_round }; SHAPES.forEach((s, i) => { if (s?.lo) this.loB['bld' + i] = s.lo(); }); for (const k of ['cap_round', 'cap_squ', 'cap_tw', 'dome', 'cone']) this.loB[k] = lo[k]; } this.stock = new Stock(this.group, this.geo, this.loB, this.mats, this.matOf, PHONE); this.touched = new Set(); /* batches with a parked car that has been moved, see parked.js */ this.baking = () => false; this.traffic = this.makeTraffic(); this.trim = new Trim(this.group, this.mats.prop, PHONE);
  }
  holes(L) { // L: squares [x, z, half] cut out of the ground, for houses that bring their own ground with cellars and pools. null: whole again
    L ||= []; if (this.cut && !L.length && !this.cut.length) return; this.cut = L; this.ground.geometry.dispose(); if (this.slab) this.slab.at = null;
    const G = 13000, step = 2 * G / 64, X = new Set(), Z = new Set(); for (let i = 0; i <= 64; i++) { X.add(-G + i * step); Z.add(-G + i * step); } for (const v of [-1650, -1610, 1610, 1650]) { X.add(v); Z.add(v); } for (const [x, z, r] of L) { X.add(x - r).add(x + r); Z.add(z - r).add(z + r); } const A = [...X].sort((a, b) => a - b), B = [...Z].sort((a, b) => a - b), n = B.length, P = [], N = [], T = [], I = []; // the plane lies in x and y and is turned over, so y is -z
    for (const x of A) for (const z of B) { const m = Math.max(Math.abs(x), Math.abs(z)); P.push(x, -z, m >= 1650 ? 0 : -KERB); N.push(0, 0, 1); T.push(x / 100, -z / 100); } for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < n - 1; j++) { const x = (A[i] + A[i + 1]) / 2, z = (B[j] + B[j + 1]) / 2; if (L.some(([a, b, r]) => Math.abs(x - a) < r && Math.abs(z - b) < r)) continue; const q = i * n + j; I.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); this.ground.geometry = g;
  }
  // the raised blocks: near ones with their round corners, dropped kerbs and kerbstones, far ones plain; beyond that the flat ground shows the same picture 14 cm lower
  pave_() {
    for (const h of HOMES) kerbs.kind.set(h.block, 3); const M = groundMaterial(asphaltTex(), this.lots_, true), mk = (g, n) => { const m = new THREE.InstancedMesh(g, M, n); m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.group.add(m); return m; };
    this.slab = { near: [0, 1, 2, 3].map((k) => mk(slabGeometry(k), 24)), far: mk(slabGeometry(0, true), 260), at: null };
    const R = [], add = (id, s, a, b) => { let l = kerbs.ramps.get(id); if (!l) kerbs.ramps.set(id, (l = [])); l.push([s, a, b]); R.push([Math.floor((id + 50) / 100), id - 100 * Math.floor((id + 50) / 100), s, a, b]); }; // wedges of concrete before the gates of the safe houses and the ways into the gas stations
    const way = (cx, cz, id, a, b) => { const x = (a[0] + b[0]) / 2 - cx, z = (a[1] + b[1]) / 2 - cz, X = Math.abs(x) > Math.abs(z), s = X ? (x > 0 ? 0 : 2) : z > 0 ? 1 : 3, p = X ? a[1] - cz : a[0] - cx, q = X ? b[1] - cz : b[0] - cx; add(id, s, Math.min(p, q), Math.max(p, q)); };
    for (const o of this.fuel_ || []) { const id = Math.floor(o.x / BLOCK) * 100 + Math.floor(o.z / BLOCK); way(o.cx, o.cz, id, world(o, -8.1, 19.9), world(o, 8.1, 19.9)); way(o.cx, o.cz, id, world(o, 19.9, -2.95), world(o, 19.9, 5.95)); }
    for (const h of HOMES) { const c = Math.cos(h.yaw), s = Math.sin(h.yaw), p = (u, v) => [h.cx + u * c + v * s, h.cz - u * s + v * c]; way(h.cx, h.cz, h.block, p(-4.2, 40), p(4.2, 40)); }
    const m = (this.aprons = new THREE.InstancedMesh(apronGeometry(), M, R.length)), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), t = new THREE.Matrix4(); m.receiveShadow = true; m.frustumCulled = false; R.forEach(([i, j, s, a, b], n) => { const c = (a + b) / 2, d = [[40, c], [c, 40], [-40, c], [c, -40]][s]; t.compose(new THREE.Vector3(i * BLOCK + 50 + d[0], -0.06, j * BLOCK + 50 + d[1]), q.setFromAxisAngle(up, Math.PI / 2 - s * Math.PI / 2), new THREE.Vector3(b - a, 1, 1)); m.setMatrixAt(n, t); }); this.group.add(m);
  }
  lay(cam) {
    const S = this.slab; if (S.at && Math.hypot(cam.x - S.at.x, cam.z - S.at.z) < 8) return; S.at = { x: cam.x, z: cam.z }; for (const m of S.near) m.count = 0; S.far.count = 0; const homes = new Set((this.cut || []).map(([x, z]) => Math.floor(x / BLOCK) * 100 + Math.floor(z / BLOCK)));
    const put = (m, x, z) => { if (m.count >= m.instanceMatrix.count) return; const a = m.instanceMatrix.array, o = m.count++ * 16; a.fill(0, o, o + 16); a[o] = a[o + 5] = a[o + 10] = a[o + 15] = 1; a[o + 12] = x; a[o + 13] = -0.06; a[o + 14] = z; };
    for (let i = Math.max(-N, Math.floor((cam.x - 700) / BLOCK)); i < N && i * BLOCK < cam.x + 700; i++) for (let j = Math.max(-N, Math.floor((cam.z - 700) / BLOCK)); j < N && j * BLOCK < cam.z + 700; j++) { const x = i * BLOCK + 50, z = j * BLOCK + 50, d = Math.hypot(Math.max(0, Math.abs(cam.x - x) - 40), Math.max(0, Math.abs(cam.z - z) - 40), cam.y), id = i * 100 + j, k = kerbs.kind.get(id) || 0; if (homes.has(id)) put(S.near[3], x, z); else if (d < 130) put(S.near[k === 3 ? 0 : k], x, z); else if (d < 640) put(S.far, x, z); }
    for (const m of [...S.near, S.far]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  // free roam and the gangs' races have real hills in the west (land.js): the painted ones there make way
  west(on) { if (this.westOn === on) return; this.westOn = on; if (on) this.hillB ||= this.hills((x, z) => { let d = 1e9; for (const r of regions) { const [a, b] = r.turn.out(x, z), R = r.REGION; if (a > 1000) d = Math.min(d, Math.max(R.x0 - a, a - R.x1, R.z0 - b, b - R.z1)); } return THREE.MathUtils.smoothstep(d, 150, 1500); }); this.hillA.visible = !on; if (this.hillB) this.hillB.visible = on; }
  hills(mask = null) {
    const A = 220, R = 26, pos = [], col = [], idx = [], c = new THREE.Color(), r = rng(9); const ph = Array.from({ length: 12 }, () => r() * 6.28);
    const nz = (a, d) => { let h = 0, s = 0; for (let k = 0; k < 6; k++) { const f = [3, 7, 13, 29, 61, 113][k], w = [1, 0.6, 0.5, 0.3, 0.16, 0.09][k]; h += w * (1 - Math.abs(Math.sin(a * f * 0.5 + ph[k] + d * (0.4 + k * 0.23)) * Math.cos(d * (0.3 + k * 0.21) + ph[k + 6] + a * k))); s += w; } return h / s; };
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) {
      const a = (j / A) * Math.PI * 2, d = 4700 + 6800 * (i / R), x = Math.sin(a) * d, z = Math.cos(a) * d, t = i / R;
      const land = THREE.MathUtils.smoothstep(x, -3600, -1500), ramp = Math.pow(THREE.MathUtils.smoothstep(t, 0, 0.75), 1.3), n = nz(j === A ? 0 : a, t * 9);
      const h = (mask && mask(x, z) <= 0 ? -60 : -6) + land * ramp * (90 + 900 * Math.pow(n, 2.6)) * (mask ? mask(x, z) : 1); pos.push(x, h, z);
      const f = THREE.MathUtils.clamp((h - 330) / 330, 0, 1), v = 0.75 + 0.5 * nz(a * 3.1, t * 31); c.setRGB((0.045 + 0.14 * f) * v, (0.072 + 0.10 * f) * v, (0.032 + 0.085 * f) * v); col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + 1, e = a + A + 1, f = e + 1; idx.push(a, b, e, b, f, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(400) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, hillMaterial()); m.castShadow = false; this.group.add(m); return m;
  }
  plan() { // decide what stands where, once
    const r = rng(1337), ra = rng(99), rs = rng(2718), rq = rng(31337), rk = rng(8128), rs2 = rng(60613), B = this.blds = [], P = this.props = [];
    const pick = (a) => a[Math.floor(r() * a.length)];
    for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
      const cx = i * BLOCK + 50, cz = j * BLOCK + 50, d = Math.hypot(cx, cz - 500), mid = d < 1150;
      const park = r() < 0.06 + Math.min(0.4, d / 4500);
      const shut = []; // what stands in front of an alley, if the block has one there
      // pavement furniture on all four sides
      for (let s = 0; s < 4; s++) {
        const ca = [1, 0, -1, 0][s], sa = [0, 1, 0, -1][s], at = (along, out) => [cx + ca * out - sa * along, cz + sa * out + ca * along]; // out: metres from the block centre
        const yaw = Math.atan2(ca, sa); // facing the street
        if (d < 1500) for (const a of [-37.5, -12.5, 12.5, 37.5]) { const [x, z] = at(a, 39.2); P.push({ k: 'lamp', x, z, y: yaw, s: 1 }); }
        if (d < 1400) for (const a of [-31, -19, -6, 6, 19, 31]) if (r() < 0.62) { const [x, z] = at(a + r() * 3 - 1.5, 38.3); P.push({ k: 'tree', x, z, y: r() * 6.28, s: 0.72 + r() * 0.36, v: Math.floor(r() * 3) }); }
        if (mid) for (let a = -30; a < 32; a += 6) if (r() < 0.42) { const [x, z] = at(a + r() * 0.6, 41.55 + r() * 0.2); if (r() >= 0.55) r(); const car = { k: 'car' + kindOf(rk()), h: -0.05 - KERB, x, z, y: yaw - Math.PI / 2 + (r() < 0.02 ? 0.1 : 0), s: 1, c: pick(CAR_COLORS) }; if (Math.abs(a) < 5) shut.push([s, car]); else P.push(car); }
        if (mid) { // life on the pavement: shelters, benches, planters, kiosks and cafe tables
          const put = (k, a, o, c, y = yaw) => { const [x, z] = at(a, o), q = { k, x, z, y, s: 1, c }; if (Math.abs(a) < 6.5) shut.push([s, q]); else P.push(q); };
          if (rs() < 0.3) put('shelter', -25 + rs() * 4, 39.0); if (rs() < 0.16) put('kiosk', 25 + rs() * 3, 38.75, pick2(rs, ['#1f5a4a', '#7a2230', '#24405f', '#8a5a1f']), yaw + Math.PI); for (const a of [-9, 9]) if (rs() < 0.45) put('bench', a + rs() * 2, 38.9); for (const a of [-15, 3, 15]) if (rs() < 0.42) put('planter', a, 39.1);
          if (rs() < 0.3) { const a0 = -28 + rs() * 40, c = pick2(rs, ['#b3392c', '#e9e2d2', '#2d5a48', '#d08a2a']); for (let k = 0; k < 4; k++) put('cafe', a0 + k * 2.7, 37.9, c, rs() * 6); } }
        if (mid) { const [x, z] = at(38.6, 38.6); P.push({ k: 'signal', x, z, y: yaw - Math.PI / 2, s: 1 }); }
      }
      if (park) { this.lots[((j + N) * 2 * N + i + N) * 4] = 255; for (let k = 0; k < 24; k++) P.push({ k: 'tree', x: cx + (r() - 0.5) * 62, z: cz + (r() - 0.5) * 62, y: r() * 6.28, s: 0.8 + r() * 0.7, v: Math.floor(r() * 3), bl: i * 100 + j }); continue; }
      const split = r(), lots = split < 0.25 ? [[0, 0, 72, 72]] : split < 0.62 ? [[-18.5, 0, 35.5, 72], [18.5, 0, 35.5, 72]] : [[-18.5, -18.5, 35.5, 35.5], [18.5, -18.5, 35.5, 35.5], [-18.5, 18.5, 35.5, 35.5], [18.5, 18.5, 35.5, 35.5]]; kerbs.kind.set(i * 100 + j, lots.length > 2 ? 2 : lots.length > 1 ? 1 : 0);
      const tall = 165 * Math.exp(-((d / 560) ** 2));
      const open = [lots.length > 2, lots.length > 1, lots.length > 2, lots.length > 1]; for (const [s, q] of shut) if (!open[s]) P.push(q);
      if (mid) for (const along of lots.length > 2 ? [0, 1] : lots.length > 1 ? [1] : []) for (const e of [-1, 1]) for (let o = 9; o < 33; o += 8) { // alleys: things along the walls, bulbs across. along: 1 runs in z
        const side = rq() < 0.5 ? -1 : 1, t = e * (o + rq() * 3), w = side * (LANE - 0.62), q = rq(), yaw = along ? -side * Math.PI / 2 : side < 0 ? 0 : Math.PI, pt = (a, b) => (along ? [cx + a, cz + b] : [cx + b, cz + a]); const [x, z] = pt(w, t);
        if (q < 0.34) P.push({ k: 'dump', x, z, y: yaw, s: 1, bl: i * 100 + j, c: ['#2f5a45', '#27486b', '#5b3a2a', '#474c50'][Math.floor(rq() * 4)], box: along ? [0.65, 1.1, 1.35] : [1.1, 0.65, 1.35] }); else if (q < 0.55) P.push({ k: 'crates', x: along ? x + side * 0.2 : x, z: along ? z : z + side * 0.2, y: yaw, s: 1, bl: i * 100 + j });
        if (rs2() < 0.42) { const [x, z] = pt(0, e * (o + 2)); P.push({ k: 'bulbs', x, z, h: 5.1 + rs2() * 0.8, y: along ? 0 : Math.PI / 2, s: 1, bl: i * 100 + j }); } }
      for (const [ox, oz, w, l] of lots) {
        const h = 12 + r() * 20 + (r() < 0.75 ? tall * (0.3 + r() * 0.75) : 0);
        const st = h > 70 ? pick([0, 0, 0, 0, 1, 4, 5, 5, 6]) : h > 34 ? pick([0, 1, 5, 6, 6, 3, 4, 2]) : pick([1, 2, 2, 2, 3, 4]);
        let shp = h > 48 ? pick2(rs, st === 0 ? [0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 7] : st === 5 ? [0, 0, 1, 4, 7] : st === 3 ? [0, 0, 7] : [0, 0, 1, 3, 6, 7]) : h > 22 && st !== 2 && rs() < 0.35 ? pick2(rs, [1, 7, 3]) : 0; if (shp === 5 && h < 90) shp = 3;
        const beside = (o, wd, c0) => { const a = Math.abs(o), in0 = Math.max(LANE, a - wd / 2), w1 = a + wd / 2 - in0; return o ? [w1, c0 + Math.sign(o) * (in0 + w1 / 2)] : [wd, c0]; }; const big = st === 0 ? 0.72 + r() * 0.24 : 0.88 + r() * 0.12, bw0 = w * big, bl0 = l * (st === 0 ? 0.72 + r() * 0.24 : 0.88 + r() * 0.12), ev = SHAPES[shp]?.even ? Math.min(bw0, bl0) : 0, [bw1, x] = beside(ox, ev || bw0, cx), [bl1, z] = beside(oz, ev || bl0, cz), bw = ev ? Math.min(bw1, bl1) : bw1, bl = ev ? bw : bl1, sd = r(), c = pick(PAL[st]);
        const b = { x0: x - bw / 2, x1: x + bw / 2, z0: z - bl / 2, z1: z + bl / 2, y0: 0, h, st, sd, c, shp, bl: i * 100 + j, sub: [] }; B.push(b);
        // setbacks: towers step in as they rise
        let tx = bw, tz = bl, ty = h, last = b;
        const setb = r() < 0.65; if (h > 60 && setb && shp !== 4 && shp !== 5 && shp !== 6) { const n = 1 + (r() < 0.4 ? 1 : 0); for (let k = 0; k < n; k++) { tx *= 0.6 + r() * 0.22; tz *= 0.6 + r() * 0.22; const h2 = ty + 9 + r() * 34; last = { x0: x - tx / 2, x1: x + tx / 2, z0: z - tz / 2, z1: z + tz / 2, y0: ty, h: h2, st: st, sd, c, shp: shp === 1 && rs() < 0.3 ? 2 : shp, sub: [], up: true }; b.sub.push(last); ty = h2; } }
        for (const q of [b, ...b.sub]) this.dress(q, r); if (ty > 100) this.crown(last, rs, tx, tz, ty);
        if (mid) for (const [ax, sg, wall, len, off] of [[1, -1, b.x0, bl, z], [1, 1, b.x1, bl, z], [0, -1, b.z0, bw, x], [0, 1, b.z1, bw, x]]) { // screens and neon signs on the walls that face a street
          const c0 = ax ? cx : cz; if (shp && shp !== 6) continue; if (Math.abs(wall - c0) < 28 || sg !== Math.sign(wall - c0)) continue;
          const add = (along, y, wd, ht, out, dp) => b.parts.push(ax ? ['ad', wall + sg * out, y, along, dp, ht, wd, '#fff'] : ['ad', along, y, wall + sg * out, wd, ht, dp, '#fff']);
          if (ra() < 0.42 && h > 18) { const wd = Math.min(len * 0.62, 9 + ra() * 6), y = 7 + ra() * Math.min(16, h - 17); add(off + (ra() - 0.5) * (len - wd) * 0.6, y, wd, wd * 0.5, 0.35, 0.4); }
          if (rs() < 0.7) { const n = Math.max(1, Math.floor(len / 6.2)), sw = len / n, kd = ax ? (sg > 0 ? 1 : 3) : (sg > 0 ? 0 : 2), ac = pick2(rs, ['#7d1f24', '#1f4a3d', '#26364f', '#c7bda6', '#b86a1e', '#2b2d31']); for (let q = 0; q < n; q++) if (rs() < 0.62) { const u = off - len / 2 + (q + 0.5) * sw; b.parts.push(ax ? ['awn' + kd, wall, 2.75, u, 1.35, 0.85, sw * 0.8, ac] : ['awn' + kd, u, 2.75, wall, sw * 0.8, 0.85, 1.35, ac]); } } // shop awnings
          for (let q = 0; q < 2; q++) if (ra() < 0.5 && h > 14) { const ht = 5 + ra() * 4; add(off + (q ? 0.42 : -0.42) * len, 5.4 + ra() * 2, 0.25, ht, 0.95, ht * 0.25); } }
        if (mid && !shp && (st === 2 || st === 1 && h < 34) && h > 12) for (const [ax, sg, wall, off, len] of [[1, -1, b.x0, z, bl], [1, 1, b.x1, z, bl], [0, -1, b.z0, x, bw], [0, 1, b.z1, x, bw]]) { // fire escapes, mostly on the alley side
          const c0 = ax ? cx : cz, inner = Math.abs(wall - c0) < 10; if (rs2() > (inner ? 0.75 : 0.16) || len < 14) continue; const g = gridOf(st, h, len), n = Math.floor(rs2() * Math.max(1, g.cols - 1)) + 0.5, u = off - len / 2 + g.mg + Math.min(g.cols - 0.5, Math.max(0.5, n)) * g.bw + g.bw / 2, a = Math.max(off - len / 2 + 2.4, Math.min(off + len / 2 - 2.4, u)); for (let f = 0; f < g.rows; f++) b.parts.push([f % 2 ? 'esb' : 'esc', ax ? wall : a, 4.8 + f * g.fh + 0.12, ax ? a : wall, 1, g.fh / 3.5, 1, '#fff', ax ? sg * Math.PI / 2 : sg > 0 ? 0 : Math.PI]); }
        // roof-top plant, tanks and masts
        const flat = !shp || shp === 7; if (flat || SHAPES[shp].top === 1 && shp !== 6) this.roof(last, rq, tx, tz, ty, mid); for (let u = 0, nu = (flat ? 1 : 0) * (1 + Math.floor(r() * 3)); u < nu; u++) { const uw = 2 + r() * Math.min(8, tx * 0.28), ul = 2 + r() * Math.min(8, tz * 0.28), ux = x + (r() - 0.5) * (tx - uw - 3), uz = z + (r() - 0.5) * (tz - ul - 3); last.sub.push({ x0: ux - uw / 2, x1: ux + uw / 2, z0: uz - ul / 2, z1: uz + ul / 2, y0: ty, h: ty + 1.6 + r() * 3.4, st: 9, sd: r(), c: '#888', sub: [] }); }
        if (ty > 95 && ty <= 100 && r() < 0.6) last.parts.push(['metal', x, ty, z, 0.5, 14 + r() * 26, 0.5, '#9a9ea2']);
      }
    }
    this.fuel = []; this.fuel_ = this.spots = pickStations(B, P, new Set([...HOMES.map((h) => h.block), ...[[-9, -1], [0, 4], [6, -4]].map(([i, j]) => i * 100 + j)])); // gas stations take a corner here and there
  }
  dress(b, r) { // real geometry on the walls: parapets, cornices, piers, balconies
    const p = b.parts = [], w = b.x1 - b.x0, l = b.z1 - b.z0, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, h = b.h, c = new THREE.Color(b.c), tone = (k) => '#' + c.clone().multiplyScalar(k).getHexString();
    if (b.shp) { // shaped towers: caps and bands that follow the outline
      const S = SHAPES[b.shp], k = S.top; if (S.cap) { const cp = 'cap_' + S.cap; p.push([cp, x, h - 0.7, z, w * k + 0.7, 1.5, l * k + 0.7, tone(1.08)]); if (k === 1) { if (!b.up) p.push([cp, x, 4.45, z, w + 1.2, 0.45, l + 1.2, tone(1.1)]); const every = b.st === 0 ? 39 : 28; for (let y = 4.8 + every; y < h - 9; y += every) if (y > b.y0 + 5) p.push([cp, x, y, z, w + 0.5, 0.7, l + 0.5, tone(0.8)]); } }
      return; }
    const ph = b.st === 0 ? 0.7 : 1.1, t = 0.4, rim = tone(b.st === 2 ? 1.25 : 1.05);
    p.push(['part', x, h, b.z0 + t / 2, w, ph, t, rim], ['part', x, h, b.z1 - t / 2, w, ph, t, rim], ['part', b.x0 + t / 2, h, z, t, ph, l, rim], ['part', b.x1 - t / 2, h, z, t, ph, l, rim]);
    if (b.st > 0) { const cr = b.st === 2 ? '#b9ad99' : tone(1.12); p.push(['part', x, h - 0.45, z, w + 0.7, 0.5, l + 0.7, cr]); if (!b.up) p.push(['part', x, 4.45, z, w + 0.5, 0.4, l + 0.5, cr]); }
    else if (!b.up) p.push(['metal', x, 4.4, z, w + 2.4, 0.3, l + 2.4, '#6d747a']); // entrance canopy ring
    const y0 = b.y0 + (b.up ? 0 : 4.8), H = h - y0 - 0.6;
    const piers = (every, dep, wid, kind, col) => { for (const [len, alongX] of [[w, true], [l, false]]) { const n = Math.max(1, Math.round(len / every)); for (let i = 0; i <= n; i++) { const o = -len / 2 + (len * i) / n; for (const s of [-1, 1]) alongX ? p.push([kind, x + o, y0, z + s * (l / 2 + dep / 2 - 0.05), wid, H, dep, col]) : p.push([kind, x + s * (w / 2 + dep / 2 - 0.05), y0, z + o, dep, H, wid, col]); } } };
    if (b.st === 5 && H > 12) piers(4.8, 0.75, 1.1, 'part', tone(1.08));
    if (b.st === 1 && H > 12 && b.sd < 0.6) piers(6.2, 0.6, 0.8, 'part', tone(1.06));
    if (b.st === 0 && b.sd < 0.45) piers(b.sd < 0.2 ? 4.6 : 9.2, 0.5, 0.22, 'metal', b.sd < 0.1 ? '#c7a66b' : '#b4babf');
    if (b.st === 3) { const nf = Math.floor(H / 3.2), fh = H / nf; for (let f = 0; f < nf; f++) { const y = y0 + f * fh; for (const s of [-1, 1]) { if (w > 14) { p.push(['part', x, y, z + s * (l / 2 + 0.7), w * 0.82, 0.18, 1.5, '#cfcac0']); p.push(['metal', x, y + 0.18, z + s * (l / 2 + 1.42), w * 0.82, 0.95, 0.05, '#7d8a90']); } } } }
  }
  roof(b, r, w, l, y, mid) { // machinery, water tanks, dishes, solar panels, helipads and big signs
    const p = b.parts, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, m = Math.min(w, l), at = (q) => [x + (r() - 0.5) * Math.max(0, w - q), z + (r() - 0.5) * Math.max(0, l - q)]; if (m < 9 || !mid) return;
    if (m > 24 && y > 45 && r() < 0.22) { p.push(['pad', x, y, z, 1, 1, 1, '#fff']); return; }
    for (let k = 0, n = 1 + Math.floor(r() * (m > 20 ? 4 : 2)); k < n; k++) { const [a, c] = at(9); p.push(['hvac', a, y, c, 1, 1, 1, '#fff']); }
    if (b.st === 2 || r() < 0.2) { const [a, c] = at(6); p.push(['tank', a, y, c, 1, 1, 1, '#fff']); } if (r() < 0.4) { const [a, c] = at(6); p.push(['dish', a, y, c, 1, 1, 1, '#fff']); }
    if (y < 40 && m > 16 && r() < 0.4) for (let k = 0; k < 3; k++) p.push(['solar', x - w / 2 + 6 + k * 6.6, y, z + l * 0.22, 1, 1, 1, '#fff']);
    if (y > 16 && y < 75 && r() < 0.34) { const s = r() < 0.5 ? 1 : -1, wd = Math.min(w * 0.7, 16), zz = z + s * (l / 2 - 1.2); for (const e of [-0.4, 0, 0.4]) p.push(['metal', x + e * wd, y, zz - s * 0.4, 0.25, 3.4 + wd * 0.5, 0.25, '#3a3d41']); p.push(['ad', x, y + 3, zz, wd, wd * 0.5, 0.5, '#fff']); } // billboard on legs
  }
  crown(b, r, w, l, y) { // tops of the tallest towers
    const p = b.parts, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, S = SHAPES[b.shp || 0], k = S?.top || 1, cp = S?.cap ? 'cap_' + S.cap : 'part', q = r(), c = new THREE.Color(b.c), tone = (v) => '#' + c.clone().multiplyScalar(v).getHexString(), W = w * k, L = l * k, gc = ['#ff2f7d', '#35b6ff', '#ffd9a0', '#7dffcf', '#b06bff', '#ffffff'][Math.floor(r() * 6)]; let top = y; if (b.shp === 6) { b.tip = y - 2; return; }
    if (q < 0.34) { let t = y, f = 0.74; for (let i = 0; i < 3; i++) { const hh = 7 + r() * 5 - i * 1.5; p.push([cp, x, t, z, W * f, hh, L * f, tone(1 - i * 0.06)]); p.push([S?.cap === 'round' || S?.cap === 'squ' || S?.cap === 'tw' ? 'glor' : 'glo', x, t + hh, z, W * f * 0.96, 0.6, L * f * 0.96, gc]); t += hh + 0.6; f *= 0.66; } top = t + 22 + r() * 20; p.push(['cone', x, t, z, 2.6, top - t, 2.6, '#aeb4b9']); }
    else if (q < 0.52 && (b.shp || 0) !== 2) { const hh = Math.min(W, L) * (0.7 + r() * 0.5); p.push(['pyr', x, y, z, W * 0.98, hh, L * 0.98, ['#4f8a78', '#b5903f', '#3f474d', '#7a3f30'][Math.floor(r() * 4)]]); top = y + hh + 12; p.push(['metal', x, y + hh - 1, z, 0.4, 13, 0.4, '#c9ccd0']); }
    else if (q < 0.72) { const hh = 9 + r() * 7; if (!b.shp) for (const s of [-1, 1]) { for (let i = 0; i <= 6; i++) { p.push(['metal', x + (i / 6 - 0.5) * W, y, z + s * L / 2, 0.5, hh, 0.7, '#c4c9cd'], ['metal', x + s * W / 2, y, z + (i / 6 - 0.5) * L, 0.7, hh, 0.5, '#c4c9cd']); } p.push(['glo', x, y + hh, z + s * L / 2, W, 0.7, 0.7, gc], ['glo', x + s * W / 2, y + hh, z, 0.7, 0.7, L, gc]); } else { p.push([cp, x, y, z, W * 0.82, hh, L * 0.82, tone(0.8)]); for (let i = 0; i < 4; i++) p.push([S.cap === 'round' || S.cap === 'squ' || S.cap === 'tw' ? 'glor' : cp, x, y + 1.5 + i * hh / 4, z, W * 0.86, 0.6, L * 0.86, gc]); } top = y + hh + 2; }
    else { if (b.shp === 2 || b.shp === 3) { p.push(['dome', x, y, z, W * 0.9, W * 0.32, L * 0.9, '#7e8c92']); top = y + W * 0.32; } for (let i = 0; i < 2; i++) { const e = 18 + r() * 24, ox = (i - 0.5) * W * 0.4; p.push(['metal', x + ox, y, z, 0.45, e, 0.45, '#c33b2e'], ['metal', x + ox, y + e * 0.55, z, 2.2, 0.3, 0.3, '#d9dcde']); top = Math.max(top, y + e); } }
    b.tip = top;
  }
  makeSprawl(hit, solid, west) { // low districts beyond the grid, so the city fades out instead of stopping
    const r = rng(777), L = []; for (let i = -30; i < 30; i++) for (let j = -30; j < 30; j++) { if (i >= -N && i < N && j >= -N && j < N) continue; const cx = i * BLOCK + 50, cz = j * BLOCK + 50, d = Math.hypot(cx, cz); if (d > 3000 || cx < -1650 || west && at(cx, cz) || r() < 0.12 + d / 9000) continue; for (const s of r() < 0.5 ? [[0, 62]] : [[-19, 33], [19, 33]]) { const w = s[1] * (0.7 + r() * 0.3), l = 40 + r() * 28, h = 8 + r() * 16 + (r() < 0.07 ? 30 + r() * 40 : 0), x = cx + s[0], z = cz, st = [2, 3, 1, 6, 4][Math.floor(r() * 5)], b = { x0: x - w / 2, x1: x + w / 2, z0: z - l / 2, z1: z + l / 2, y0: 0, h, st, sd: r(), c: pick2(r, PAL[st]) }; if (!hit(b.x0, b.x1, b.z0, b.z1, h, 1)) { L.push(b); solid.push(b); } } } return L;
  }
  makeTraffic() { // cars that keep moving along the streets
    const r = rng(4242), list = [], per = KINDS.map(() => []);
    for (let i = 0; i < 230; i++) { const ax = r() < 0.5, line = Math.round((r() - 0.5) * 20), dir = r() < 0.5 ? 1 : -1; const c = { n: i, ax, line: line * 100 + (ax ? 1 : -1) * dir * (r() < 0.7 ? 1.9 : 5.4), dir, o: (r() - 0.5) * 2400, v: 9 + r() * 7, k: kindOf(r()), c: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] }; per[c.k].push(c); list.push(c); }
    const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, this.mats.prop, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, new THREE.Color()); this.group.add(m); return m; };
    this.trafficMesh = per.map((l, k) => { const M = [mk(this.geo['car' + k], l.length), mk(this.lo['car' + k], l.length)]; dress(M[0], k); dress(M[1], k, true); return M; }); for (const l of per) for (const c of l) c.rgb = new THREE.Color(c.c).toArray();
    return per;
  }
  // what the camera sees from here, worked out anew when it has moved or turned enough
  glance(eye) { const E = this.sight; if (E.stale(eye)) { E.aim(eye); this.turned = true; } return E; }
  update(dt, cam, eye) { // move traffic, hide far-away small props; eye: the camera, when only what it sees is wanted
    const S = Math.sin, C = Math.cos;
    if (this.halo) this.halo.visible = U.fogP.value[2] > 0.2; if (this.cone) { this.cone.visible = U.fogP.value[2] > 0.5; this.cone.count = this.sets.lamp?.mesh[0].count || 0; } const fine2 = this.sharp * this.sharp, E = eye ? this.glance(eye) : null;
    const drv = this.driven; this.traffic.forEach((l, k) => { const M = this.trafficMesh[k]; M[0].count = M[1].count = 0; for (const c of l) {
      if (drv) { if (c.dead || c.near || c.x == null) continue; } else {
      if (c.n >= 150) continue;
      c.o += c.v * c.dir * dt; if (c.o > 1500) c.o -= 3000; else if (c.o < -1500) c.o += 3000; }
      const x = drv ? c.x : c.ax ? c.o : c.line, z = drv ? c.z : c.ax ? c.line : c.o; if (!drv && this.blocked && this.blocked.has((Math.round(x / 10)) * 10007 + Math.round(z / 10))) continue;
      if (E && !E.seen(x, 1 + (drv && c.g || 0), z, 4) && !E.lights(x, 1, z)) continue; const y = drv ? c.y : c.ax ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI), m = M[cam && (cam.x - x) ** 2 + cam.y * cam.y + (cam.z - z) ** 2 < fine2 ? 0 : 1], a = m.instanceMatrix.array, o = m.count * 16;
      a.fill(0, o, o + 16); a[o] = a[o + 10] = C(y); a[o + 2] = -S(y); a[o + 5] = 1; a[o + 8] = S(y); a[o + 12] = x; a[o + 13] = (drv ? c.g || 0 : -KERB) - 0.05; a[o + 14] = z; a[o + 15] = 1; m.instanceColor.array.set(c.rgb, m.count * 3); m.count++; }
      for (const m of M) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
    this.marks.update(dt); if (!cam) return;
    this.lay(cam); this.fill(cam, this.baking(), E);
    this.trim.update(cam, false, E);
  }
  // what is too small to be seen in the reflections on a car
  small() { const l = [...this.trafficMesh.flat(), ...this.stock.small()]; for (const k in this.sets) if (!/^(leaf|trunk|fuel)/.test(k)) l.push(...this.sets[k].mesh); return l; }
  // the batches sorted for the view ahead, which the picture in the mirrors leaves out
  ahead() { const l = [this.trim.g]; for (const s of [...Object.values(this.stock.sets).map((q) => q.m), ...Object.values(this.sets).map((q) => q.mesh)]) l.push(...s); return l; }
  // the photographs of the surroundings (probes in main.js) look in all directions: they also draw what is out of the picture. Needs `wide`
  around(on) { this.stock.around(on); for (const k in this.sets) for (const m of this.sets[k].mesh) if (m.full != null) m.count = on ? m.full : m.main; }
  // choose which props to draw: full detail close by, simple shapes further out, nothing beyond `near`.
  // `all` puts in every tree and every big thing, for the one-off picture of all shadows in the city (its dots are 1.5 m wide, nothing small shows on it)
  // Each batch starts with the things that throw a sharp shadow, `cast` says how many those are. Then comes the rest of the picture (`main`), and
  // for the photographs of the surroundings what is out of the picture (`full`).
  fill(cam, all, E) {
    const L = this.last, rest = this.wide; let only = null; if (L && L.all === all && L.near === this.near && L.rest === rest && L.E === E && !(E && this.turned) && L.v.distanceToSquared(cam) < 144) { if (!this.touched.size) return; only = this.touched; } else this.last = { all, near: this.near, rest, E, v: new THREE.Vector3().copy(cam) }; this.turned = false; if (all) E = null;
    if (!only) this.stock.fill(cam, E, rest, all);
    const g2 = this.fine ** 2, c2 = this.sharp ** 2;
    for (const k in this.sets) { if (only && !only.has(k)) continue; const s = this.sets[k], f2 = k.startsWith('car') ? c2 : g2, [hi, lo] = s.mesh, tree = /^(leaf|trunk)/.test(k), n2 = all && /^(leaf|trunk|tank|shelter|kiosk|fuel)/.test(k) ? 1e12 : this.near ** 2, r2 = /^(car|planter|cafe|bench|awn|dump|crates|bulbs|pit|es[cb])/.test(k) || !all && k.startsWith('kiosk') ? Math.min(n2, 270 * 270) : n2 * (/^(hvac|solar|dish)/.test(k) ? 0.6 : 1), r1 = Math.sqrt(r2); let h = 0, l = 0, hs = 0, ls = 0, w = 0, v = 0; const M = s.mat, K = s.col, loCast = f2 === c2, rad = k.startsWith('fuel') ? 28 : tree || k === 'shelter' ? 9 : 5, high = tree ? 12 : 8.5;
      const put = (m, o, i) => { const A = m.instanceMatrix.array, B = m.instanceColor.array; for (let q = 0; q < 16; q++) A[o * 16 + q] = M[i * 16 + q]; B[o * 3] = K[i * 3]; B[o * 3 + 1] = K[i * 3 + 1]; B[o * 3 + 2] = K[i * 3 + 2]; const e = s.dent && m.geometry.attributes.aDent; if (e) for (let q = 0; q < 4; q++) { e.array[o * 4 + q] = s.dent[i * 8 + q]; m.geometry.attributes.aDent2.array[o * 4 + q] = s.dent[i * 8 + 4 + q]; } }, tail = (W, n) => { for (let j = 0; j < n; j++) { const i = W[j]; if (i >= 0) put(hi, h++, i); else put(lo, l++, -1 - i); } };
      for (const c of s.cells) { const e = Math.max(0, Math.hypot(c.x - cam.x, c.z - cam.z) - c.r); if (e > r1) continue; let see = true, sun = true; if (E) { see = E.faces(c.x, c.top / 2, c.z, Math.hypot(c.r, c.top / 2)) && !E.hz.hides(c.x, c.top, c.z, c.r); sun = (loCast ? e < this.near : e * e < f2) && E.shades(c.x, c.z, c.r, c.top); if (!see && !sun && !(rest && tree)) continue; }
        for (const i of c.l) { const x = M[i * 16 + 12], y = M[i * 16 + 13], z = M[i * 16 + 14], dx = x - cam.x, dz = z - cam.z, d = dx * dx + dz * dz + cam.y * cam.y; if (d > r2) continue; const fine = d < f2;
          if (E) { if (!(sun && (fine || loCast) && E.lights(x, y, z))) { if (see && E.sees(x, y + 3, z, rad, y + high)) WAIT[w++] = fine ? i : -1 - i; else if (rest && tree) REST[v++] = fine ? i : -1 - i; continue; } if (fine) hs++; else ls++; }
          if (fine) put(hi, h++, i); else put(lo, l++, i); } }
      tail(WAIT, w); hi.main = h; lo.main = l; tail(REST, v); hi.cast = E ? hs : hi.main; lo.cast = E ? ls : lo.main; hi.castShadow = hi.cast > 0; lo.castShadow = (all || loCast) && lo.cast > 0;
      for (const [m, n] of [[hi, h], [lo, l]]) { m.full = n; m.count = m.main; m.visible = n > 0; if (n) { send(m, n); const e = s.dent && m.geometry.attributes; if (e?.aDent) e.aDent.needsUpdate = e.aDent2.needsUpdate = true; } } }
    this.touched.clear();
  }
  // place everything that the track does not pass through; returns the solid boxes for the physics
  cull(path) { const g = this.steps(path); let r; do r = g.next(); while (!r.done); r.value.go(); return r.value.solid; }
  // The city around a new track, in small steps so it can be prepared while the player drives. Nothing changes until go() of the result is called; with
  // `soft` it returns a list of small jobs to run one after the other
  * steps(path, keep = null) { // keep: free roam's own plan: { marks: fixed places for the landmarks, blocks: blocks left empty for houses, clear(x, z): no street furniture here }
    // coarse grid of track points for quick "is the track here" tests
    const grid = new Map(), key = (x, z) => Math.floor(x / 20) * 10007 + Math.floor(z / 20), blocked = new Set(), sets = {};
    const addPt = (x, y, z, m) => { const k = key(x, z); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push([x, y, z, m]); if (y < 9) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) blocked.add((Math.round(x / 10) + i) * 10007 + Math.round(z / 10) + j); };
    if (path) {
      path.samples.forEach((s, i) => { if (i % 3 === 0) addPt(s.p.x, s.p.y, s.p.z, (s.pipe ? path.PR * 1.2 : path.W / 2) + 4); });
      path.stands?.forEach((q) => { for (let a = -15; a <= 15; a += 5) for (const b of [2, 7]) addPt(q.p.x + q.T.x * a + q.R.x * b, 0, q.p.z + q.T.z * a + q.R.z * b, 4); });
      path.track.pieces.forEach((pc, k) => {
        if (pc.type !== 'gap') return; const a = path.pieceStart[k].p, b = path.pieceStart[k + 1]?.p; if (!b) return;
        const n = Math.ceil(a.distanceTo(b) / 5); for (let j = 0; j <= n; j++) { const t = j / n; addPt(a.x + (b.x - a.x) * t, Math.min(a.y, b.y) - 5, a.z + (b.z - a.z) * t, path.W / 2 + 8); }
      });
    }
    const hit = (x0, x1, z0, z1, h, ex = 0) => { for (let i = Math.floor((x0 - 20) / 20); i <= Math.floor((x1 + 20) / 20); i++) for (let j = Math.floor((z0 - 20) / 20); j <= Math.floor((z1 + 20) / 20); j++) { const a = grid.get(i * 10007 + j); if (a) for (const [x, y, z, m0] of a) { const m = m0 + ex; if (x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m && y < h + 7) return true; } } return false; };
    const solid = [], S = {};
    const DET = /^(hvac|tank|pad|dish|solar|awn|es[cb])/; // small details join the distance-sorted props, everything else on a house goes with it (stock.js)
    const put = (t, k, v) => (t[k] || (t[k] = [])).push(v), kept = [];
    const fuel = [], place = (b) => {
      if (b.fuel) { const o = b.fuel; if (!hit(o.x - 17, o.x + 17, o.z - 17, o.z + 17, 7, 1)) { solid.push(...solids(o)); fuel.push(o); put(S, 'fuel' + o.b, { ...o, s: 1 }); return; } if (path) return; }
      if (hit(b.x0, b.x1, b.z0, b.z1, b.h, 1)) return; // the parts on top go with it
      solid.push(b); kept.push(b);
      b.parts?.forEach((p) => { if (DET.test(p[0])) put(S, p[0], { x: p[1], h: p[2], z: p[3], y: p[8] || 0, sv: [p[4], p[5], p[6]], c: p[7] }); }); b.sub.forEach(place);
    };
    yield; const lm0 = this.marks.place(path, (a, b, c, d, h) => !hit(a, b, c, d, h, 3), keep?.marks); if (keep) for (const b of keep.blocks) lm0.blocks.add(b); solid.push(...lm0.solid); const tips = lm0.beacons;
    { let n = 0; for (const b of this.blds) { if (!lm0.blocks.has(b.bl)) place(b); if (++n % 150 === 0) yield; } }
    for (const b of kept) if (b.tip) tips.push((b.x0 + b.x1) / 2, b.tip + 0.8, (b.z0 + b.z1) / 2);
    let bcn; { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tips, 3)); bcn = new THREE.Points(g, this.bcnM ||= beaconMaterial()); bcn.frustumCulled = false; bcn.renderOrder = 5; }
    yield; const spr = this.makeSprawl(hit, solid, !!keep?.west || !!path?.track.west); let np = 0;
    for (const p of this.props) { if (++np % 2500 === 0) yield; if (p.bl != null && lm0.blocks.has(p.bl) || keep?.clear(p.x, p.z, p.k)) continue; const e = p.k === 'tree' ? 2.2 * p.s : p.k === 'signal' ? 3 : 0.8; if (hit(p.x - e, p.x + e, p.z - e, p.z + e, p.k === 'tree' ? 8 : 6)) continue;
      if (p.box) solid.push({ x0: p.x - p.box[0], x1: p.x + p.box[0], z0: p.z - p.box[1], z1: p.z + p.box[1], h: p.box[2] });
      if (p.k === 'tree') { put(S, 'trunk' + p.v, p); put(S, 'leaf' + p.v, p); if (p.bl == null) put(S, 'pit', { x: p.x, z: p.z, h: -0.055, y: 0, s: 1 }); } else put(S, p.k, p);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const stock = yield* sort([...kept, ...spr], DET);
    for (const k in S) { yield; const l = S[k], n = l.length, mat = new Float32Array(n * 16), cl = new Float32Array(n * 3);
      l.forEach((p, i) => { m4.compose(v.set(p.x, p.h || 0, p.z), q.setFromAxisAngle(up, p.y), p.sv ? sc.fromArray(p.sv) : sc.setScalar(p.s)).toArray(mat, i * 16); if (p.c) col.set(p.c); else if (k.startsWith('leaf')) { const h = Math.abs((p.x * 7.3 + p.z * 3.1) % 1); col.setRGB(0.85 + 0.3 * h, 0.92 + 0.12 * h, 0.8); } else col.setRGB(1, 1, 1); col.toArray(cl, i * 3); });
      const mesh = [this.geo[k], this.lo[k] || this.geo[k]].map((g) => own(g)).map((g) => { const m = shadowFirst(new THREE.InstancedMesh(g, this.mats[this.matOf[k]], n)); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; return m; });
      if (k.startsWith('car')) { dress(mesh[0], +k.slice(3)); dress(mesh[1], +k.slice(3), true); } sets[k] = { n, mat, col: cl, mesh, cells: squares(mat, n, k.startsWith('fuel') ? 28 : 14) }; }
    const pave = { free: (x, z) => !hit(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 6) && !keep?.clear(x, z, 'folk'), blocks: lm0.blocks }; // where people can walk
    const occ = yield* this.occlusion(kept);
    const old = { sets: this.sets }, jobs = [];
    const swap = () => {
      lm0.put?.(); this.sets = sets; this.blocked = blocked; this.pave = pave; this.fuel = fuel; this.last = null; this.stock.set(stock); this.sight.hz.set([...kept, ...spr]); this.sight.on = false; this.trim.set(kept); for (const k in old.sets) for (const m of old.sets[k].mesh) { this.group.remove(m); m.dispose(); if (m.geometry.lent) release(m.geometry); } for (const k in sets) this.group.add(...sets[k].mesh);
      if (this.bcn) { this.group.remove(this.bcn); this.bcn.geometry.dispose(); } this.group.add(this.bcn = bcn); this.lamps(); setOcclusion(occ, 400);
    };
    jobs.push(swap);
    return { solid, jobs, marks: lm0, go() { for (const j of jobs) j(); } };
  }
  lamps() { const m4 = new THREE.Matrix4();
    // halos round the street lamps after dark
    if (this.halo) { this.group.remove(this.halo); this.halo.geometry.dispose(); } const lm = this.sets.lamp; if (lm) { const P = new Float32Array(lm.n * 3), e = new THREE.Vector3(); for (let i = 0; i < lm.n; i++) { e.set(0, 7.84, 2.5).applyMatrix4(m4.fromArray(lm.mat, i * 16)).toArray(P, i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.halo = new THREE.Points(g, this.haloM ||= haloMaterial()); this.halo.frustumCulled = false; this.halo.renderOrder = 5; this.group.add(this.halo);
      // visible shafts of light under the nearest lamps; they share the lamps' own positions
      if (this.cone) this.group.remove(this.cone); this.cone = new THREE.InstancedMesh(this.coneG ||= new THREE.CylinderGeometry(0.22, 3.6, 7.8, 16, 1, true).translate(0, 3.95, 2.5), this.coneM ||= coneMaterial(), 1); this.cone.instanceMatrix = lm.mesh[0].instanceMatrix; this.cone.frustumCulled = false; this.cone.renderOrder = 5; this.group.add(this.cone); }
  }
  * occlusion(list) { // how much sky each spot in the streets can see, from the building heights
    const n = 400, c = OCC_SIZE / n, H = new Float32Array(n * n), w = OCC_SIZE / 2;
    for (const b of list) { const i0 = Math.max(0, Math.round((b.x0 + w) / c)), i1 = Math.min(n - 1, Math.round((b.x1 + w) / c) - 1), j0 = Math.max(0, Math.round((b.z0 + w) / c)), j1 = Math.min(n - 1, Math.round((b.z1 + w) / c) - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) H[j * n + i] = Math.max(H[j * n + i], b.h); }
    const out = new Uint8Array(n * n * 4), D = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]], ST = [1, 2, 3, 4.5, 6.5, 9.5];
    for (let j = 0; j < n; j++) { if (j % 12 === 0) yield; for (let i = 0; i < n; i++) { let s = 0, near = 0; for (const [dx, dy] of D) { let t = 0; for (const k of ST) { const x = Math.round(i + dx * k), y = Math.round(j + dy * k); if (x < 0 || y < 0 || x >= n || y >= n) break; const h = H[y * n + x]; if (h > 0) { t = Math.max(t, h / (k * c)); if (k < 5) near = Math.max(near, h); } } s += 1 / (1 + t * t); }
      const o = (j * n + i) * 4; out[o] = Math.min(255, 255 * Math.pow(s / 8, 0.8)); out[o + 1] = Math.min(255, near); out[o + 3] = 255; } }
    // two soft passes hide the grid
    for (let p = 0; p < 2; p++) { const a = out.slice(); for (let j = 1; j < n - 1; j++) { if (j % 100 === 0) yield; for (let i = 1; i < n - 1; i++) for (let q = 0; q < 2; q++) { const o = (j * n + i) * 4 + q; out[o] = (a[o] * 2 + a[o - 4] + a[o + 4] + a[o - n * 4] + a[o + n * 4]) / 6; } } }
    return out;
  }
}
