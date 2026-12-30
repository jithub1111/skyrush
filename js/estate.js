// The houses in the city: seven of them, each on a block of its own with a drive, a gate and a garden. They were modelled and lit offline
// (tools/homes: Blender, real bounced light). What travels is the shape and two pictures per house, the light of its own lamps and how much sky
// every spot sees; the sun, the street and the headlights of free roam do the rest. A house is fetched when you come near and let go behind you.
import * as THREE from 'three';
import { model } from './unpack.js';
import { noiseTex } from './citymats.js';
import { Garden } from './garden.js';

const DIR = './models/homes/', PHONE = matchMedia('(pointer:coarse)').matches;
// at: the block of the city, side: which way the gate looks (quarter turns, 0 is z up), look: how it is furnished until you change it
export const HOMES = [
  { id: 'vista', name: 'Vista House', kind: 'White villa', price: 0, at: [-2, -5], side: 2, look: 'villa', perk: 'Your first house', text: 'White walls, oak and glass over a garage for five cars, with a long pool behind it.' },
  { id: 'driftwood', name: 'Driftwood', kind: 'Beach cabin', price: 4000, at: [-16, 4], side: 2, look: 'gallery', perk: '10% more credits in free roam', text: 'White boards and blue shutters on a deck in the sand, a fire by the pool and the sea behind it.' },
  { id: 'canopy', name: 'Canopy House', kind: 'Rainforest villa', price: 8000, at: [-12, 12], side: 2, look: 'loft', perk: 'Skill points pay 25% more', text: 'Thatched halls on timber decks between palms and ferns, with a waterfall in the garden.' },
  { id: 'palmera', name: 'Casa Palmera', kind: 'Hacienda', price: 14000, at: [2, -14], side: 2, look: 'villa', perk: 'One more rewind in every race', text: 'Arches, clay roofs and a bell tower around a paved court with a fountain.' },
  { id: 'ashford', name: 'Ashford Manor', kind: 'Brick manor', price: 24000, at: [7, 8], side: 2, look: 'villa', perk: 'Parts cost 15% less', text: 'Red brick, white stone and slate. Clipped hedges, a round drive and a coach house for the cars.' },
  { id: 'glasswater', name: 'Glasswater', kind: 'Glass house', price: 38000, at: [-16, 2], side: 2, look: 'midnight', perk: '1,000 credits every day you play', text: 'Concrete, stone and glass over the water, with a pool that runs from the terrace to the drive.' },
  { id: 'ravenstone', name: 'Ravenstone Castle', kind: 'Castle', price: 65000, at: [13, 12], side: 2, look: 'loft', perk: '25% more credits in every race', text: 'Four towers, a great hall and a gatehouse with torches. The walls are more than a metre thick.' },
];
for (const h of HOMES) { h.cx = h.at[0] * 100 + 50; h.cz = h.at[1] * 100 + 50; h.yaw = h.side * Math.PI / 2; h.s = Math.round(Math.sin(h.yaw)); h.c = Math.round(Math.cos(h.yaw)); h.block = h.at[0] * 100 + h.at[1]; }
export const homeOf = (id) => HOMES.find((h) => h.id === id);
export const out = (h, x, z) => [h.cx + x * h.c + z * h.s, h.cz - x * h.s + z * h.c]; // from the plan of the house to the city
export const into = (h, x, z) => { const a = x - h.cx, b = z - h.cz; return [a * h.c - b * h.s, a * h.s + b * h.c]; };
for (const h of HOMES) { const [x, z] = out(h, 0, 50); h.street = { x, z, h: h.yaw + Math.PI / 2 }; h.sale = out(h, 0, 45.2); }
const MATS = { // colour, roughness, metalness, picture, metres it spans, bumps
  brick: ['#ffffff', 0.88, 0, 'brick', 1.35, 1], oldbrick: ['#ffffff', 0.92, 0, 'oldbrick', 1.9, 1], lime: ['#ffffff', 0.85, 0, 'lime', 2.2, 1], ashlar: ['#ffffff', 0.9, 0, 'ashlar', 2.0, 1], darkstone: ['#ffffff', 0.9, 0, 'darkstone', 2.6, 1],
  stack: ['#ffffff', 0.85, 0, 'stack', 2.4, 1], conc: ['#ffffff', 0.8, 0, 'conc', 3.5, 1], rock: ['#ffffff', 0.9, 0, 'rock', 3, 1], slate: ['#ffffff', 0.5, 0, 'slate', 2.4, 1], pantile: ['#ffffff', 0.8, 0, 'pantile', 2.0, 1],
  claytile: ['#ffffff', 0.82, 0, 'claytile', 3.0, 1], shingle: ['#ffffff', 0.9, 0, 'shingle', 2.0, 1], thatch: ['#ffffff', 0.98, 0, 'thatch', 2.4, 1], herring: ['#ffffff', 0.7, 0, 'herring', 2.2, 1], cobble: ['#ffffff', 0.72, 0, 'cobble', 1.9, 1],
  flag: ['#ffffff', 0.75, 0, 'flag', 3.2, 1], terra: ['#ffffff', 0.6, 0, 'terra', 2.4, 1], gravel: ['#ffffff', 0.95, 0, 'gravel', 1.7, 1], sand: ['#ffffff', 1, 0, 'sand', 4, 1], grass: ['#ffffff', 1, 0, 'grass', 3, 1],
  boards: ['#ffffff', 0.75, 0, 'boards', 1.5, 1], siding: ['#ffffff', 0.7, 0, 'siding', 1.6, 1], deck: ['#ffffff', 0.75, 0, 'deck', 1.1, 1], bamboo: ['#ffffff', 0.6, 0, 'bamboo', 1.2, 1], ivy: ['#ffffff', 0.55, 0, 'ivy', 1.6, 1],
  hedge: ['#d8e8c8', 0.6, 0, '../../house/tex/leaves', 1.5, 1], pool: ['#ffffff', 0.4, 0, '../../house/tex/mosaic', 1.6, 0], pale: ['#ffffff', 0.6, 0, 'pale', 1.6, 1], pavers: ['#ffffff', 0.5, 0, '../../house/tex/pavers', 4.8, 1], setts: ['#ffffff', 0.55, 0, '../../house/tex/setts', 2.4, 1],
  oak: ['#ffffff', 0.5, 0, '../../house/tex/oak', 1.6, 0], walnut: ['#ffffff', 0.45, 0, '../../house/tex/walnut', 1.8, 0], travertine: ['#ffffff', 0.5, 0, '../../house/tex/travertine', 2.4, 0], white: ['#efece4', 0.5, 0], trim: ['#d3c8b2', 0.85, 0],
  stucco: ['#e8e2d6', 0.95, 0], cream: ['#e3cfa6', 0.95, 0], dark: ['#1c1d20', 0.45, 0.5], iron: ['#101012', 0.42, 0.7], brass: ['#d8ab66', 0.28, 1],
  door: ['#18342c', 0.35, 0], red: ['#7c1f1c', 0.4, 0], sea: ['#5c8c9c', 0.55, 0], bark: ['#ffffff', 1, 0, 'trunk', 1.0, 1], moss: ['#ffffff', 1, 0, 'moss', 3.5, 1],
  soil: ['#2a2018', 1, 0], leaf: ['#3f652f', 0.5, 0], fern: ['#2b5320', 0.42, 0], bloom1: ['#c42a68', 0.7, 0], bloom2: ['#f0ead8', 0.7, 0],
  bloom3: ['#7a4fb0', 0.7, 0], cushion: ['#d9d2c6', 0.95, 0], canvas: ['#ece5d6', 0.95, 0], banner: ['#7a1520', 0.9, 0], timber: ['#3a2a1e', 0.75, 0],
  fall: ['#dff2f6', 0.2, 0], glass: ['#ffffff', 0.02, 0], water: ['#ffffff', 0.02, 0], pane: ['#ffcf98', 0.05, 0], lamp: ['#fff0dd', 0.5, 0],
  lampwarm: ['#ffc78a', 0.5, 0], shade: ['#ffdcae', 0.5, 0], fire: ['#ff8a30', 0.5, 0],
};const LEAF = /^(leaf|fern|bloom\d|canvas|island_tree_01_leaves)$/, WET = /^(herring|cobble|flag|terra|pavers|setts|deck|travertine)$/, DAMP = /^(sand|gravel|soil|moss|conc|shingle|slate|pantile|claytile)$/, THIN = /^(bloom\d|cushion|brass|lamp|lampwarm|shade|fern|glass|water|fall|fire|soil|pane|canvas)$/, LAMPS = { lamp: ['#fff0dd', 6], lampwarm: ['#ffc78a', 3.4], shade: ['#ffdcae', 1.6], fire: ['#ff8a30', 5] };
const PLASTER = /^(stucco|cream|white|trim|conc)$/, _p = new THREE.Vector3();
const lin = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);
const COMMON = /* glsl */`uniform sampler2D uSky, uW; uniform float uLamp; uniform float uT;
float hh(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
`;
// a room behind every window: the ray from the eye goes on into a box with a floor, a picture on the wall, a sofa, a lamp and curtains
const ROOM = /* glsl */`flat varying vec4 vWin; varying vec2 vPos;
float rbox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) - r; }
vec3 room(vec2 q, vec3 d, float lit, float px) {
  float s = vWin.w, h1 = hh(s * 1.7 + 0.3), h2 = hh(s * 3.1 + 0.7), h3 = hh(s * 7.3 + 2.1), W = vWin.x, H = vWin.y, fl = H > 2.2 ? 0.02 : -0.85, ce = max(fl + 2.8, H + 0.12), mx = 0.5 + h1, D = 3.4 + 2.4 * h2;
  vec3 wall = h1 < 0.3 ? vec3(0.36, 0.42, 0.40) : h1 < 0.65 ? vec3(0.70, 0.64, 0.55) : vec3(0.52, 0.38, 0.28), c; float tx = (d.x > 0.0 ? W + mx - q.x : -mx - q.x) / d.x, ty = (d.y > 0.0 ? ce - q.y : fl - q.y) / d.y, tz = D / d.z, t = min(min(tx, ty), tz); vec3 p = vec3(q, 0.0) + d * t;
  float lx = W * (0.15 + 0.7 * h3), zf = D * 0.62; vec3 L = vec3(lx, fl + 1.55, zf); float fine = clamp(0.03 / px, 0.0, 1.0);
  float up = 0.0; for (int i = 0; i < 2; i++) { vec3 l = vec3(W * (0.25 + 0.5 * float(i)), ce - 0.25, D * 0.5) - p; up += 1.6 / (1.4 + dot(l, l)); }
  if (t == tz) { c = wall; vec2 a = p.xy - vec2(W * (0.35 + 0.3 * h2), fl + 1.62), b = vec2(0.55 + 0.5 * h3, 0.42); float e = rbox(a, b, 0.0); if (e < 0.0) c = e > -0.05 ? vec3(0.08, 0.06, 0.05) : mix(mix(vec3(0.75, 0.70, 0.62), 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.6) + h3 + a.x * 0.4)), 0.55), vec3(0.12, 0.16, 0.2), smoothstep(-0.05, 0.05, a.y + 0.15 * sin(a.x * 5.0 + s))) * 0.45; c = mix(c, vec3(0.75), step(p.y - fl, 0.12)); }
  else if (t == ty) { if (d.y < 0.0) { float b = floor(p.x / 0.18); c = vec3(0.32, 0.19, 0.10) * (0.75 + 0.5 * hh(b + 17.0 * floor(p.z / 1.6 + hh(b)))); c = mix(c, vec3(0.45, 0.40, 0.36) * (0.8 + 0.2 * h1), 1.0 - smoothstep(0.0, 0.02, rbox(p.xz - vec2(W * 0.5, D * 0.5), vec2(1.3, 0.9), 0.05))); } else c = vec3(0.78, 0.74, 0.68) + 2.2 * smoothstep(0.09, 0.07, min(length(p.xz - vec2(W * 0.25, D * 0.5)), length(p.xz - vec2(W * 0.75, D * 0.5)))); }
  else { c = wall * 0.86; if (abs(p.z - D * 0.55) < 0.45 && p.y - fl < 2.1) c = vec3(0.24, 0.15, 0.09); }
  float dl = dot(L - p, L - p); vec3 lum = vec3(1.0, 0.86, 0.68) * (0.16 + up + 0.75 / (0.5 + dl)); c *= lum;
  float tf = zf / d.z; if (tf < t) { vec2 f = q + d.xy * tf - vec2(0.0, fl); // what stands in the room
    float sx = W * (0.62 - 0.35 * h3), so = min(rbox(f - vec2(sx, 0.34), vec2(1.05, 0.26), 0.1), rbox(f - vec2(sx, 0.60), vec2(0.95, 0.22), 0.1)); vec3 sc = h2 < 0.4 ? vec3(0.55, 0.50, 0.44) : h2 < 0.7 ? vec3(0.20, 0.25, 0.32) : vec3(0.42, 0.20, 0.12);
    if (so < 0.0) c = sc * (0.35 + 0.9 * f.y) * (0.9 + 0.3 * step(0.5, fract((f.x - sx) / 0.95 + 0.5))) * (0.5 + 0.8 / (0.6 + abs(f.x - lx)));
    if (abs(f.x - lx) < 0.014 && f.y < 1.4) c = vec3(0.05); float sh = rbox(f - vec2(lx, 1.55), vec2(0.17 + 0.05 * (1.6 - f.y), 0.15), 0.02); if (sh < 0.0) c = vec3(3.2, 2.3, 1.35);
    vec2 g = f - vec2(W - lx, 0.9); float a = atan(g.x, g.y), r = length(g); if (h3 > 0.35 && r < 0.62 * (0.55 + 0.45 * abs(sin(a * 4.5 + s))) && a > -2.2 && a < 2.2) c = vec3(0.06, 0.13, 0.04) * (0.5 + up); if (h3 > 0.35 && rbox(f - vec2(W - lx, 0.2), vec2(0.17, 0.2), 0.02) < 0.0) c = vec3(0.35, 0.3, 0.26) * 0.6; }
  c *= mix(0.07, 1.0, smoothstep(0.1, 0.9, lit));
  vec2 k = q + d.xy * (0.14 / d.z); float cw = min(W * (0.10 + 0.14 * h2), 0.8), e = min(k.x, W - k.x); if (e < cw) { float w = k.x * 38.0 + 1.5 * sin(k.x * 7.0 + s); c = mix(vec3(0.72, 0.66, 0.56), wall * 1.3, step(0.7, h3)) * mix(0.72, 0.55 + 0.45 * sin(w), fine) * (0.12 + 0.88 * smoothstep(0.1, 0.9, lit)) * (0.55 + 0.35 * smoothstep(0.0, H, k.y)); }
  return c;
}
`;
const FALL = { vs: 'varying vec2 v; varying vec3 n, e; void main(){ v = uv; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); e = p.xyz; gl_Position = projectionMatrix * p; }', fs: 'uniform float t, k; uniform sampler2D w; varying vec2 v; varying vec3 n, e; void main(){ float a = texture2D(w, vec2(v.x * 0.55, v.y * 0.10 + t * 0.42)).r, b = texture2D(w, vec2(v.x * 1.7 + 0.3, v.y * 0.22 + t * 0.75)).g; float s = smoothstep(0.30, 0.85, a * 0.6 + b * 0.55); gl_FragColor = vec4(vec3(0.62, 0.80, 0.90) * (0.07 + 0.75 * s) * k, 0.12 + 0.45 * s); }' };
const FIRE = { vs: 'attribute vec4 i; varying vec2 u; varying float s; void main(){ u = uv; s = i.w; vec4 c = modelViewMatrix * vec4(i.xyz, 1.0); float z = fract(i.w) * 10.0; vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; c.xyz += vec3(position.x * z * 0.62, 0.0, 0.0) + up * position.y * z * 1.25; gl_Position = projectionMatrix * c; }',
  fs: 'uniform float t, k; varying vec2 u; varying float s; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main(){ vec2 p = u; float o = floor(s) * 1.7, d = n(vec2(p.x * 3.0 + o * 9.0, p.y * 3.0 - t * 2.6)) - 0.5, e = n(vec2(p.x * 7.0 + o, p.y * 6.0 - t * 4.2)) - 0.5; p.x += (d * 0.55 + e * 0.2) * p.y; float w = 0.42 * pow(1.0 - p.y, 0.75) * smoothstep(0.0, 0.12, p.y + 0.06), f = smoothstep(w, w * 0.25, abs(p.x - 0.5)) * smoothstep(1.0, 0.55, p.y + d * 0.5); gl_FragColor = vec4(mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.72, 0.28), f) * f * k, 1.0); }' };

export class Estates {
  // x: { scene, renderer, camera, city, owned(id), homeId(), prepare(group): programs ahead of time, cast(mesh): lays its shadow into the picture of the city }
  constructor(x) {
    this.x = x; this.on = false; this.t = 0; this.live = {}; this.pics = {}; this.kept = {}; this.queue = []; this.uT = { value: 0 }; this.uLamp = { value: 1 }; this.uK = { value: 1 }; this.plans = null; this.solids = []; this.lots = {}; this.garden = new Garden({ renderer: x.renderer, uT: this.uT, uLamp: this.uLamp });
    for (const h of HOMES) { const g = new THREE.Group(); g.position.set(h.cx, -0.025, h.cz); g.rotation.y = h.yaw; g.visible = false; g.updateMatrixWorld(); x.scene.add(g); this.lots[h.id] = { h, g, state: 0, open: 0, door: 0, wall: { x0: 0, x1: 0, z0: 0, z1: 0, h: 3 } }; }
  }
  prepare() { return (this.job ||= fetch(DIR + 'plans.json').then((r) => { if (!r.ok) throw new Error('plans ' + r.status); return r.json(); }).then((p) => { this.plans = p; this.makeSolids(); return p; }).catch((e) => { this.job = null; console.warn('houses', e.message); })); }
  makeSolids() { // walls, trees and water of every house as boxes in the city
    this.solids = []; const add = (h, [x0, x1, z0, z1, y], o = {}) => { const a = out(h, x0, z0), b = out(h, x1, z1); const s = Object.assign(o, { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]), h: Math.max(1.3, y), home: true }); this.solids.push(s); return s; };
    for (const h of HOMES) { const p = this.plans[h.id]; if (!p) continue; for (const s of p.solids) add(h, s); const [a, b] = p.marks.gate; add(h, [a[0], b[0], a[2] - 0.15, a[2] + 0.15, 3], this.lots[h.id].wall); h.ring = out(h, ...p.marks.ring); h.door = out(h, p.marks.door[0], p.marks.door[2]); h.gate = out(h, 0, a[2]); }
  }
  show(on) { this.on = on; if (on) return; this.x.city.holes(null); this.shown = ''; for (const l of Object.values(this.lots)) { l.g.visible = false; if (PHONE || l.h.id !== this.x.homeId()) this.drop(l); } }
  want(id) { const l = this.lots[id]; if (l.state < 1) this.fetch(l); } // the house you are about to drive out of
  stands(id) { return this.lots[id].state === 3 && !this.queue.length; }
  inside(P) { for (const h of HOMES) { const [a, b] = into(h, P.x, P.z); if (Math.abs(a) < 38 && Math.abs(b) < 38) return h; } return null; }

  // ---------- fetching and letting go ----------
  pic(n, o = {}) { // a surface picture, shared by the houses; smaller on phones
    const P = this.pics; if (P[n]) return P[n].t; const t = new THREE.Texture(), S = o.size || (PHONE ? 512 : 1024); const p = (P[n] = { t }); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = PHONE ? 4 : 8;
    p.job = fetch(`${DIR}tex/${n}.webp`).then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return r.blob(); }).then((b) => window.createImageBitmap(b, { resizeWidth: S, resizeHeight: S, resizeQuality: 'high', colorSpaceConversion: 'none' })).then((i) => { if (P[n]?.t !== t) { i.close(); return; } t.image = i; return new Promise((ok) => { this.queue.push(() => { t.needsUpdate = true; this.x.renderer.initTexture(t); ok(); }); }); }).catch((e) => console.warn('house picture', e.message)); return t;
  }
  light(l, tag) { return fetch(`${DIR}${l.h.id}_${tag}.webp`).then((r) => { if (!r.ok) throw new Error(tag + ' ' + r.status); return r.blob(); }).then((b) => window.createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then(async (i) => { // unpacked beside the page, then handed over in strips, one a picture: 2048 dots square, 16 MB, take a phone too long in one go
    const N = 16, H = Math.ceil(i.height / N), w = i.width, h = i.height, bits = await Promise.all(Array.from({ length: Math.ceil(h / H) }, (_, k) => window.createImageBitmap(i, 0, k * H, w, Math.min(H, h - k * H), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))); i.close();
    const t = new THREE.Texture({ width: w, height: h }), R = this.x.renderer; let gone = false; t.addEventListener('dispose', () => { gone = true; }); t.source.dataReady = false; t.needsUpdate = true; t.colorSpace = tag === 'lamp' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.channel = 1;
    this.queue.push(() => { if (!gone) R.initTexture(t); }); bits.forEach((q, k) => this.queue.push(() => { if (!gone) { const c = new THREE.Texture(q); c.flipY = false; R.copyTextureToTexture(c, t, null, new THREE.Vector2(0, k * H)); } q.close(); })); return t; }); }
  fetch(l) {
    l.state = 1; const key = (l.key = {}); const old = () => l.key !== key;
    Promise.all([this.prepare(), model(`${DIR}${l.h.id}.json`), this.light(l, 'lamp'), this.light(l, 'sky')]).then(([plans, g, lamp, sky]) => {
      if (old()) { lamp.dispose(); sky.dispose(); g.scene.traverse((o) => o.geometry?.dispose()); return; } l.lamp = lamp; l.sky = sky; l.plan = plans[l.h.id]; l.mats = {}; const list = []; g.scene.traverse((o) => { if (o.isMesh) list.push(o); });
      l.nodes = {}; const [a, b] = l.plan.marks.gate, piv = { gateL: a, gateR: b }; const ready = []; for (const o of list) this.queue.push(() => { if (old()) return; const [node, name] = (o.userData.name || o.name).split('|'); const n = (l.nodes[node] ||= new THREE.Group()), q = piv[node]; if (!n.parent) { l.g.add(n); if (q) n.position.set(...q); } if (q) o.position.set(-q[0], -q[1], -q[2]); else o.position.set(0, 0, 0); if (name === 'pane') this.windows(o.geometry); o.material = this.surface(l, name); o.castShadow = !THIN.test(name); o.receiveShadow = !o.material.transparent; if (o.material.transparent) o.renderOrder = name === 'water' ? 3 : 4; o.visible = false; ready.push(o); n.add(o); });
      this.queue.push(() => { if (old()) return; this.extras(l); l.g.traverse((o) => { o.updateMatrix(); }); l.g.updateMatrixWorld(true); l.state = 2; const go = () => { if (old()) return; l.state = 3; for (const o of ready) this.queue.push(() => { if (old()) return; o.visible = true; if (o.castShadow) this.x.cast(o); }); }; const p = this.x.prepare(l.g); this.queue.push(() => { if (!old()) this.garden.plant(l, (f) => this.queue.push(() => { if (!old()) f(); })); }); Promise.all([p, ...Object.values(this.pics).map((q) => q.job)]).then(go, go); });
    }).catch((e) => { if (!old()) { l.state = -1; l.wait = this.t + 12; } console.warn('house', e.message); });
  }
  drop(l) {
    l.key = null; if (!l.state) return; l.state = 0; l.off = l.far = null; this.garden.drop(l); l.g.traverse((o) => { if (o !== l.g) { o.geometry?.dispose(); if (o.userData.own) o.material.dispose(); } }); l.g.clear(); for (const [n, m] of Object.entries(l.mats || {})) if (this.kept[n]) m.dispose(); else this.kept[n] = m; /* one of each kind stays, so its program is there for the next house */ l.lamp?.dispose(); l.sky?.dispose(); l.lamp = l.sky = l.mats = l.nodes = null; l.sign = null;
    if (!Object.values(this.lots).some((q) => q.state)) { for (const p of Object.values(this.pics)) { p.t.image?.close?.(); p.t.dispose(); } this.pics = {}; }
  }

  // ---------- surfaces ----------
  windows(g) { // every pane learns the size of its window, so the room behind it fits
    const u = g.attributes.uv, n = u.count, B = new Map(), w = new Float32Array(n * 4), p = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const s = Math.floor((u.getX(i) + 0.5) / 64), x = u.getX(i) - s * 64, y = 1 - u.getY(i); p[i * 2] = x; p[i * 2 + 1] = y; let b = B.get(s); if (!b) B.set(s, b = [1e9, -1e9, 1e9, -1e9]); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); }
    for (let i = 0; i < n; i++) { const s = Math.floor((u.getX(i) + 0.5) / 64), b = B.get(s); p[i * 2] -= b[0]; p[i * 2 + 1] -= b[2]; w.set([b[1] - b[0], b[3] - b[2], 0, s % 97], i * 4); } g.setAttribute('win', new THREE.BufferAttribute(w, 4)); g.setAttribute('pos', new THREE.BufferAttribute(p, 2));
  }
  surface(l, name) { name = name.replace(/\.\d+$/, ''); return (l.mats[name] ||= this.make(l, name)); }
  make(l, name) {
    if (LAMPS[name]) { const m = new THREE.MeshBasicMaterial({ color: '#fff' }); m.userData.glow = lin(...LAMPS[name]); return m; }
    if (name === 'fall') return this.fallMat();
    const tree = /^island_tree/.test(name), [col, rough, metal, pic, span, bump] = MATS[name] || ['#ffffff', 0.8, 0]; const m = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, vertexColors: true }); m.name = name; if (name === 'darkstone') m.color.setScalar(1.45); m.lightMap = l.lamp; m.lightMapIntensity = 0;
   
    if (tree) { m.map = this.pic('../../house/tex/' + name + '_d'); if (name === 'island_tree_01') m.normalMap = this.pic('../../house/tex/island_tree_01_n', { linear: 1 }); m.roughness = 0.75; } else if (pic) { m.map = this.pic(pic); if (bump) m.normalMap = this.pic(pic + '_n', { linear: 1 }); }
    if (LEAF.test(name) || name === 'rock') m.side = THREE.DoubleSide; const water = name === 'water', glass = name === 'glass', pane = name === 'pane', pool = name === 'pool', wet = WET.test(name) ? 2 : DAMP.test(name) ? 1 : 0, leaf = LEAF.test(name) || name === 'hedge' || name === 'ivy';
    if (water || glass) { m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; m.color.set('#000'); m.roughness = water ? 0.05 : 0.02; m.side = THREE.DoubleSide; } if (pane) { m.color.set('#050608'); m.roughness = 0.03; }
    const R = l.plan.light.lamp, K = pic && !tree ? 1 / span : 1;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uSky: { value: l.sky }, uW: { value: noiseTex() }, uLamp: this.uLamp, uT: this.uT, uR: { value: R }, uSpan: { value: K } });
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv *= uSpan;\n#endif\n#ifdef USE_NORMALMAP\n vNormalMapUv *= uSpan;\n#endif').replace('#include <common>', '#include <common>\nuniform float uSpan;' + (pane ? '\nattribute vec4 win; attribute vec2 pos; flat varying vec4 vWin; varying vec2 vPos;' : ''));
      if (pane) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWin = win; vPos = pos;');
      let F = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uR;\n' + COMMON + (pane ? ROOM : ''));
      F = F.replace('#include <color_fragment>', `diffuseColor.rgb *= ${pane ? '1.0' : 'vColor.r'}; float eSky = texture2D(uSky, vLightMapUv).r; eSky *= eSky; vec3 eW = vFogW + cameraPosition; float eWet = 0.0;
        ${name === 'fern' ? '{ float a = texture2D(uW, eW.xz * 0.9 + eW.y * 0.7).g, b = texture2D(uW, eW.xz * 0.11 + eW.y * 0.2).r; diffuseColor.rgb *= mix(vec3(0.62, 0.70, 0.7), vec3(1.45, 1.22, 0.9), a * 0.6 + b * 0.4); }' : ''}
        ${name === 'leaf' ? '{ float a = texture2D(uW, eW.xz * 0.55 + eW.y * 0.4).g, b = texture2D(uW, eW.xz * 0.07 + eW.y * 0.11).r; diffuseColor.rgb *= mix(vec3(0.60, 0.72, 0.62), vec3(1.5, 1.28, 0.8), a * 0.45 + b * 0.55); }' : ''}
        ${pic && !leaf ? `{ float a = texture2D(uW, eW.xz * 0.061 + eW.y * 0.047).g, b = texture2D(uW, eW.xz * 0.0137 + eW.yy * 0.021).r; diffuseColor.rgb *= 0.80 + 0.26 * a + 0.16 * b; }` : ''}
        ${name === 'grass' ? '{ float a = texture2D(uW, eW.xz * 0.021 + 0.3).r, b = texture2D(uW, eW.xz * 0.35).g, d = length(vFogW); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.80) * vec3(1.10, 0.98, 0.95); diffuseColor.rgb *= 0.74 + 0.52 * b; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.55, 1.22, 0.85), smoothstep(0.55, 0.85, a * 0.75 + b * 0.35) * 0.6); }' : ''}
        ${name === 'terra' ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.62) * vec3(1.02, 1.05, 1.05);' : ''}
        ${PLASTER.test(name) ? `vec3 pN = inverseTransformDirection(normalize(vNormal), viewMatrix); vec2 pU = abs(pN.y) > 0.7 ? eW.xz : vec2(abs(pN.x) > abs(pN.z) ? eW.z : eW.x, eW.y); float pH = 0.0; if (abs(pN.y) < 0.7) { float s = texture2D(uW, vec2(pU.x * 0.31, pU.y * 0.035)).g, s2 = texture2D(uW, vec2(pU.x * 1.1 + 0.4, pU.y * 0.06)).r, m = texture2D(uW, pU * 0.12).b; diffuseColor.rgb *= 1.0 - ${name === 'trim' || name === 'white' ? '0.16' : '0.24'} * smoothstep(0.52, 0.80, s * 0.65 + s2 * 0.4) - 0.10 * (m - 0.4); float base = smoothstep(0.75, 0.0, eW.y + 0.5 * (s2 - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.54, 0.44), base * 0.6); }
          { float fine = 1.0 - smoothstep(0.004, 0.022, length(fwidth(pU))); pH = (texture2D(uW, pU * 0.55).g * 0.7 + texture2D(uW, pU * 1.9).r * 0.35 + texture2D(uW, pU * 5.3).g * 0.16 * fine) * ${name === 'white' ? '0.35' : '1.0'}; diffuseColor.rgb *= 0.93 + 0.14 * (pH - 0.1) ; }` : ''}
        ${wet ? `if (uFx.x > 0.01) { float up = smoothstep(0.35, 0.95, abs(inverseTransformDirection(normalize(vNormal), viewMatrix).y)) * smoothstep(0.18, 0.5, eSky), pud = smoothstep(0.42, 0.62, texture2D(uW, eW.xz / 23.0).b * 0.7 + texture2D(uW, eW.xz / 5.1).g * 0.35); eWet = uFx.x * up * ${wet === 2 ? 'mix(0.55, 1.0, pud)' : '0.4'}; diffuseColor.rgb *= 1.0 - 0.42 * eWet; }` : ''}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness, ${wet === 2 ? '0.16' : '0.5'}, eWet);`);
      if (water) F = F.replace('#include <normal_fragment_maps>', '{ vec2 q = eW.xz; vec2 g = vec2(0.0); for (int i = 0; i < 5; i++) { float a = float(i) * 2.4 + 0.4, f = 2.6 + float(i) * 2.3; vec2 d = vec2(cos(a), sin(a)); g += d * cos(dot(q, d) * f * 2.0 + uT * (0.8 + f * 0.35) + a) * 0.0085; } normal = normalize((viewMatrix * vec4(-g.x, 1.0, -g.y, 0.0)).xyz); }');
      else if (PLASTER.test(name)) F = F.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float det = dot(sx, a) * faceDirection, k = 0.011 * (1.0 - smoothstep(0.01, 0.06, length(fwidth(pU)))); vec3 g = sign(det) * (dFdx(pH) * a + dFdy(pH) * b); normal = normalize(abs(det) * normal - k * g); }');
      else if (wet === 2) F = F.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, normalize(vNormal), 0.6 * eWet));');
      F = F.replace('#include <aomap_fragment>', `${water || glass ? '' : `{ float o = min(1.0, eSky * mix(1.0, 0.9, vColor.g) / (0.52 + 0.48 * max(0.0, inverseTransformDirection(normalize(vNormal) * faceDirection, viewMatrix).y))); reflectedLight.indirectDiffuse *= 0.16 + 0.84 * o; reflectedLight.indirectSpecular *= 0.08 + 0.92 * smoothstep(0.05, 0.7, o); }`}
        ${leaf && !/hedge|ivy/.test(name) ? '#if NUM_DIR_LIGHTS > 0\n reflectedLight.directDiffuse += sunLit * diffuseColor.rgb * vec3(1.15, 1.2, 0.42) * 0.20 * (0.25 + max(0.0, -dot(normal, directionalLights[0].direction)));\n#endif' : ''}
        #include <aomap_fragment>
        ${water || glass ? 'reflectedLight.directDiffuse = reflectedLight.indirectDiffuse = vec3(0.0);' : `if (uLamp > 0.001) { vec3 e = texture2D(lightMap, vLightMapUv).rgb * uR; vec3 wn = normal, gn = normalize(vNormal) * faceDirection;
          if (vColor.g > 0.5) { float y = inverseTransformDirection(normal, viewMatrix).y; e *= ${leaf ? '0.55 + 0.55 * abs(y)' : '0.55 + 0.45 * y'}; }
          else { float q = dot(e, vec3(0.333)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, gn), b = cross(gn, sx); float det = dot(sx, a); vec3 g = sign(det) * (dFdx(q) * a + dFdy(q) * b) / max(abs(det), 1e-7) / (q + 0.02); float m = length(g); g *= min(1.6, m * 1.5) / max(m, 1e-5); vec3 L = normalize(gn + g); e *= clamp(dot(wn, L) / max(0.35, dot(gn, L)), 0.0, 1.9); }
          ${pool ? '{ vec2 q = eW.xz * 3.4; q += 0.75 * sin(q.yx * 0.83 + uT * vec2(0.7, -0.6)); q += 0.45 * sin(q.yx * 1.9 + uT * vec2(-0.9, 0.8) + 1.7); vec2 r = mat2(0.8, 0.6, -0.6, 0.8) * q * 1.37 + uT * 0.12; float a = 1.0 - abs(sin(q.x) * sin(q.y)), b = 1.0 - abs(sin(r.x) * sin(r.y)), c = pow(a * b, 5.0) * 1.7; e *= 0.8 + 1.5 * c; }' : ''}
          e *= uLamp / (1.0 + 0.5 * max(e.r, e.g)); reflectedLight.indirectDiffuse += e * diffuseColor.rgb * (1.0 - metalnessFactor); reflectedLight.indirectSpecular += e * material.specularColor * 0.6 * (1.0 - roughnessFactor); }`}
        ${pool ? 'reflectedLight.indirectDiffuse *= exp(-max(-0.14 - eW.y, 0.0) * vec3(0.55, 0.10, 0.06)); reflectedLight.directDiffuse *= exp(-max(-0.14 - eW.y, 0.0) * vec3(0.55, 0.10, 0.06));' : ''}
        ${name === 'rock' ? '{ float d = max(-0.02 - eW.y, 0.0); if (d > 0.0) { vec3 t = exp(-d * vec3(2.3, 0.55, 0.42)); vec3 lit = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse; reflectedLight.indirectDiffuse *= t; reflectedLight.directDiffuse *= t; reflectedLight.indirectSpecular *= t; reflectedLight.indirectDiffuse += dot(lit, vec3(0.33)) * (1.0 - exp(-d * 1.6)) * vec3(0.10, 0.62, 0.60); } }' : ''}`);
      if (pane) F = F.replace('#include <emissivemap_fragment>', '{ vec3 n = inverseTransformDirection(normalize(vNormal), viewMatrix), r = normalize(cross(vec3(0.0, 1.0, 0.0), n)), v = normalize(vFogW); vec3 d = vec3(dot(v, r), v.y, max(0.04, -dot(v, n))); float fr = pow(1.0 - clamp(d.z, 0.0, 1.0), 4.0); totalEmissiveRadiance += room(vPos, d + vec3(1e-4), vColor.r, length(fwidth(vPos))) * (1.0 - 0.8 * fr) * mix(0.20, 0.95, smoothstep(0.0, 0.8, uFogP.z)); }');
      if (wet === 2) F = F.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 1.0 - 0.8 * eWet;');
      sh.fragmentShader = F;
    };
    m.customProgramCacheKey = () => ['estate', water, glass, pane, pool, wet, leaf, !!pic, tree, name === 'fern', name === 'leaf', name === 'grass', name === 'terra', name === 'rock', PLASTER.test(name) && name].join(); return m;
  }
  fallMat() { return (this.fallM ||= new THREE.ShaderMaterial({ uniforms: { t: this.uT, k: this.uK, w: { value: noiseTex() } }, vertexShader: FALL.vs, fragmentShader: FALL.fs, transparent: true, depthWrite: false, side: THREE.DoubleSide })); }
  extras(l) { // moving water, flames and the board at the gate
    const M = l.plan.marks, add = (g, m, order = 5) => { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.castShadow = false; l.g.add(o); return o; };
    if (M.fountain) { const [x, , z] = M.fountain, sheet = (r0, y0, r1, y1) => { const n = 32, P = [], T = [], I = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const t = j / 4, r = r0 + (r1 - r0) * Math.sqrt(t), a = i / n * Math.PI * 2; P.push(x + Math.sin(a) * r, y0 + (y1 - y0) * t, z + Math.cos(a) * r); T.push(i / n * Math.round(r0 * 4), -(y0 + (y1 - y0) * t)); if (i < n && j < 4) { const q = j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }; for (const s of [[1.30, 1.71, 1.56, 0.44], [0.74, 2.45, 0.92, 1.68], [0.05, 3.35, 0.5, 2.46]]) add(sheet(...s), this.fallMat(), 4); }
    if (M.fires?.length) { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), a = []; g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (const [x, y, z, r] of M.fires) { const n = r < 0.25 ? 3 : 8; for (let i = 0; i < n; i++) { const b = i * 2.4, s = Math.min(0.095, r * (r < 0.25 ? 0.26 : 0.17) * (0.8 + 0.1 * (i * 5 % 4))); a.push(x + Math.cos(b) * r * 0.45 * (n > 3), y, z + Math.sin(b) * r * 0.45 * (n > 3), i * 3 + s); } } g.setAttribute('i', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = a.length / 4; const o = add(g, new THREE.ShaderMaterial({ uniforms: { t: this.uT, k: { value: 1.7 } }, vertexShader: FIRE.vs, fragmentShader: FIRE.fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.frustumCulled = false; o.userData.own = true; }
    if (l.h.price) { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#f4efe4'; g.fillRect(0, 0, 512, 320); g.fillStyle = '#b3261e'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 92px "Russo One", Arial, sans-serif'; g.fillText('FOR SALE', 256, 97); g.fillStyle = '#1a1714'; g.font = '700 46px "Chakra Petch", Arial, sans-serif'; g.fillText(l.h.name, 256, 196); g.font = '700 58px "Chakra Petch", Arial, sans-serif'; g.fillText(l.h.price.toLocaleString('en') + ' cr', 256, 274); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.06, 0.05), [0, 0, 0, 0, 1, 1].map((f) => (f ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.18 }) : new THREE.MeshStandardMaterial({ color: '#e8e2d6' })))); b.position.y = 1.5; const s = (l.sign = new THREE.Group()), w = new THREE.MeshStandardMaterial({ color: '#efe9dd', roughness: 0.6 }); for (const x of [-0.9, 0.9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.2, 0.09), w); p.position.set(x, 1.1, 0); p.castShadow = true; s.add(p); } s.add(b); s.position.set(-6.4, 0, 39.1); l.g.add(s); l.signT = t; }
  }

  // Behind other houses it is not drawn; from afar without its small things
  veil(l, d) {
    const c = this.x.city, E = c.sight, h = l.h, top = (l.top ||= Math.max(14, ...(l.plan?.solids || []).map((s) => s[4])) + 3), hid = !c.wide && !c.baking() && d > 90 && E.on && E.hz.hides(h.cx, top, h.cz, 58) && !E.shades(h.cx, h.cz, 58, top); if (hid !== !!l.off) { if (hid) { l.off = l.g.children.filter((o) => o.visible); for (const o of l.off) o.visible = false; } else { for (const o of l.off) o.visible = true; l.off = null; } }
    const far = d > (PHONE ? 230 : 420); if (far !== l.far && !this.queue.length) { l.far = far; for (const n of Object.values(l.nodes)) for (const o of n.children) if (/\|(cushion|brass|bloom\d*|canvas|soil|flag)(\.\d+)?$/.test(o.name)) o.visible = !far; }
  }

  // ---------- every frame ----------
  frame(dt, P, night) { // P: where the player is, null while not in free roam
    this.t += dt; this.uT.value = this.t % 600; const K = THREE.MathUtils.smoothstep(night, 0.08, 0.6); this.uLamp.value = K * 1.5; this.uK.value = 0.62 + 0.25 * K;
    for (let n = PHONE ? 1 : 2; n > 0 && this.queue.length; n--) this.queue.shift()();
    if (!this.on || !P) return; let shown = '';
    for (const l of Object.values(this.lots)) {
      const h = l.h, d = Math.hypot(P.x - h.cx, P.z - h.cz); if (l.state === 0 && d < 560 || l.state === -1 && d < 560 && this.t > l.wait) this.fetch(l); else if (l.state && d > 820) { l.g.visible = false; this.drop(l); } const see = l.state === 3 && d < 780; l.g.visible = see; if (see) { shown += h.id; this.veil(l, d); } if (!this.plans?.[h.id]) continue;
      const mine = this.x.owned(h.id), [a, b] = into(h, P.x, P.z), near = mine && Math.abs(a) < 45 && b > 8 && b < 68; l.open += ((near ? 1 : 0) - l.open) * Math.min(1, dt * 1.9); l.wall.h = l.open > 0.62 ? -9 : 3; const R = this.plans[h.id].marks.ring; const at = mine && Math.hypot(a - R[0], b - R[1]) < 13; l.door += ((at ? 1 : 0) - l.door) * Math.min(1, dt * 1.6);
      if (!see) continue; const N = l.nodes, w = l.open * l.open * (3 - 2 * l.open) * 1.5; if (N.gateL) N.gateL.rotation.y = w; if (N.gateR) N.gateR.rotation.y = -w; if (N.garage) N.garage.position.y = l.door * 2.75; if (l.sign) l.sign.visible = !mine; for (const m of Object.values(l.mats)) if (m.userData.glow) m.color.copy(m.userData.glow).multiplyScalar(0.18 + 0.82 * K);
    }
    { const c = this.x.camera.position; let best = null; for (const l of Object.values(this.lots)) if (l.g.visible && l.garden) { const [x, z] = into(l.h, c.x, c.z); if (Math.abs(x) < 46 && Math.abs(z) < 50) { best = l; _p.set(x, c.y, z); } } this.garden.frame(best, _p); }
    if (shown !== this.shown) { this.shown = shown; this.x.city.holes(Object.values(this.lots).filter((l) => l.g.visible).map((l) => [l.h.cx, l.h.cz, 39.4])); }
  }
}

