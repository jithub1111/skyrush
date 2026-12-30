// The three regions round the old city, see region.js. Each is written as if it lay in the west: x outwards, z along the edge of the city.
import { S, C, clamp, sm, h2, B, HALF } from './region.js';

// the streets the races of turf.js run on, which stay when the grid is thinned out: [ax, line, from, to]
const KEEP = { heights: [[1, -13, 50, 52], [1, -9, 50, 52], [1, -1, 50, 52], [1, 3, 50, 52], [1, -10, 22, 42], [0, 32, -10, -5], [0, 32, 0, 10], [0, 32, 15, 25], [0, 32, 30, 35], [1, -5, 27, 42], [0, 42, -15, 25], [0, 42, 30, 35], [0, 37, -10, -5], [0, 37, 10, 25], [0, 37, 30, 40], [0, 27, -10, -5], [0, 27, 0, 10], [0, 20, -13, 26], [1, 0, 27, 47], [1, 5, 27, 42], [1, 10, 16, 32], [1, 10, 37, 49], [0, 22, 11, 20], [1, 20, 22, 37], [1, 15, 27, 47], [1, 25, 32, 45], [1, 30, 20, 32], [1, 30, 37, 52], [1, 40, 26, 37], [0, 47, 15, 41], [1, 35, 32, 47], [1, 39, 47, 52]], north: [[1, -4, 42, 44], [1, 4, 42, 44], [1, -5, 22, 39], [0, 29, -10, -5], [0, 29, 0, 10], [1, -10, 24, 41], [0, 24, -10, 5], [0, 34, -10, 5], [1, 5, 24, 39], [1, 10, 26, 39], [1, 0, 24, 39], [0, 39, -10, 10], [0, 44, -11, 9]], south: [[0, 24, -10, 10], [1, -5, 24, 39], [1, -5, 42, 57], [0, 29, -10, 10], [1, -10, 24, 39], [1, -10, 41, 54], [0, 34, -10, 10], [1, 0, 24, 39], [1, 0, 42, 54], [1, 10, 24, 43], [1, 10, 44, 57], [1, 5, 24, 39], [1, 5, 41, 54], [0, 22, -9, 11], [0, 39, -10, 10], [0, 49, -10, 10], [0, 44, -10, 10], [0, 54, -10, 12], [0, 60, -9, 11]] };

// ---------- The Heights ----------
const bendX = (gz) => 56 * S(gz / 205) + 13 * S(gz / 71 + 1), bendZ = (x) => (46 * S((x - 2250) / 185) + 11 * S(x / 66)) * sm(2250, 2700, x);
export const HEIGHTS = {
  swirl: [[41, 4, 9, -0.81, 0], [28, 15.5, 7.5, 0.85, 0], [43, 21.5, 8, 0.85, 0], [29, 32, 8.5, -0.85, 0], [44, 36.5, 6.9, 0.85, 0], [35, 44.5, 5.8, 0.68, 1], [34, -17, 5.5, 0.68, 0], [22.6, 35, 4.9, 0.77, 1], [21.6, 22.6, 4.4, 0.77, 1], [52, 24.5, 9, 0.64, 1], [27, 3.5, 5.5, 0.51, 1], [35.5, 12.5, 5, 0.34, 1], [35, 23.5, 5.4, -0.38, 1], [37, 34, 4.9, 0.38, 1]],
  wind: (i, j) => j > -5, keep: KEEP.heights,
  id: 'heights', REGION: { x0: 1700, x1: 8260, z0: -2560, z1: 5440 }, RING: { i0: 20, i1: 52, j0: -17, j1: 44, r: 3 }, DIST: { i0: 22, i1: 50, j0: -15, j1: 42 }, LAKE: { i: 38, j: 2.5, a: 3.1, b: 2.1, y: 0 },
  LINKS: [-10, 0, 10, 15], WEST: [-10, 0, 10, 20, 30, 39], EAST: [-10, 0, 10, 15, 20, 30, 40], ENDS: [27, 37, 47],
  CANYONS: [{ id: 'serpent', name: 'Serpent Ridge', from: [52, 39], to: [52, 10], via: [[5650, 4150], [6350, 4500], [7050, 4150], [7350, 3300], [7000, 2300], [6500, 1650], [5700, 1250]], amp: 330, n: 7.5, s: 0.6, top: 215 },
    // the runs: narrow roads for racing down the mountain, a rock face on one side and the drop on the other
    { id: 'redstone', run: 1, name: 'Redstone Run', from: [52, -13], to: [52, 3], via: [[5750, -1450], [6200, -1820], [6750, -1700], [7150, -2020], [7650, -1800], [7560, -1250], [7880, -850], [7480, -420], [7760, 60], [7250, 420], [6800, 190], [6300, 520], [5800, 360]], amp: 72, n: 17, s: 0.4, climb: [[0, 0], [0.05, 4], [0.2, 95], [0.3, 88], [0.46, 210], [0.6, 160], [0.72, 170], [0.95, 4], [1, 0]] },
    { id: 'rattle', run: 1, name: 'Rattlesnake Drop', from: [52, -9], to: [52, -1], via: [[5750, -960], [6250, -1230], [6800, -1300], [7080, -1050], [6980, -870], [6600, -850], [6505, -800], [6600, -745], [6980, -730], [7085, -670], [6980, -610], [6600, -605], [6500, -545], [6600, -485], [6960, -470], [7070, -405], [6940, -335], [6500, -290], [6200, -60], [5750, -190]], amp: 14, n: 9, s: 1.2, climb: [[0, 0], [0.05, 4], [0.33, 196], [0.42, 190], [0.93, 5], [1, 0]] },
    { id: 'raven', run: 1, name: 'Raven Stairs', from: [52, 20], to: [52, 30], via: [[5550, 2030], [5760, 2250], [5765, 2620], [5822, 2715], [5885, 2620], [5895, 2330], [5955, 2235], [6015, 2330], [6020, 2660], [6080, 2755], [6140, 2660], [6180, 2420], [6370, 2370], [6470, 2620], [6380, 2900], [6500, 3180], [6380, 3480], [6200, 3560], [6110, 3440], [6100, 3180], [6040, 3085], [5980, 3180], [5975, 3480], [5915, 3575], [5855, 3480], [5840, 3230], [5680, 3040]], amp: 12, n: 9, s: 2.1, climb: [[0, 0], [0.05, 6], [0.47, 262], [0.56, 262], [0.95, 6], [1, 0]] }],
  street: (ax, line, k) => (ax && (line === 30 || line === 40) && k >= 17 && k < 20 || ax && k >= 50 && k < 52 && (line === -13 || line === -9 || line === -1 || line === 3) ? 2 : null), // over to Goldcoast, and out to the runs
  bend: {
    toWorld(gx, gz) { const x = gx + bendX(gz) * clamp((gx - 1700) / 500, 0, 1); return [x, gz + bendZ(x)]; },
    toGrid(x, z) { const gz = z - bendZ(x), F = bendX(gz); let gx = x - F; if (gx < 2200) gx = (x + F * 3.4) / (1 + F / 500); if (gx < 1700) gx = x; return [gx, gz]; },
  },
  soft: (x, z) => { const up = sm(1700, 2300, x) * 3 + sm(2100, 5400, x) * 44; return up + Math.min(1, up / 10) * (5 * S(x / 210 + 1) * S(z / 260) + 3.5 * S(z / 150 + x / 330)); },
  high: 5200, desert: (x, z) => sm(620, 260, z + 110 * S(x / 310) + 50 * S(x / 127 + 1)) * sm(5080, 5420, x),
  mountains: (x, z) => Math.max(sm(5180, 5900, x), Math.max(sm(4700, 5200, z), sm(-1900, -2400, z)) * sm(2000, 2700, x) * 0.55),
  zone: (i, j) => (j >= 26 ? 'crest' : j >= 10 ? 'orchard' : j >= -4 ? 'lake' : 'hill'),
};

// ---------- the narrower regions in the north and south: their bends fade out at both sides, where they meet the others or the sea ----------
function soften(REGION, a, b, p, q) { // a, b: how far the lines swing; p, q: where the swing begins
  const fade = (z) => sm(REGION.z0, REGION.z0 + 380, z) * sm(REGION.z1, REGION.z1 - 380, z), bx = (gz) => a * S(gz / 230 + p) * fade(gz), bz = (x) => b * S(x / 205 + q) * sm(1900, 2400, x);
  return {
    toWorld(gx, gz) { const x = gx + bx(gz) * clamp((gx - 1700) / 500, 0, 1); return [x, gz + bz(x) * fade(gz)]; },
    toGrid(x, z) { const w = bz(x); let gz = z; for (let n = 0; n < 5; n++) gz = z - w * fade(gz); const F = bx(gz); let gx = x - F; if (gx < 2200) gx = (x + F * 3.4) / (1 + F / 500); if (gx < 1700) gx = x; return [gx, gz]; },
    num: [a, b, p, q], // for the graphics chip, see outland.js
  };
}
// what stands on a block, by its area. b: { k: 9 flats, 10 hotel, 11 shed, 12 containers, 13 tank, 14 chimney, 15 a row of old houses, 16 pagoda, 0-3 villas }
function plots(L, i, j, zone, x) {
  const R = (n) => h2(i, j, 300 + n), W = [x.street(0, i, j), x.street(0, i + 1, j)], H = [x.street(1, j, i), x.street(1, j + 1, i)], hw = (s) => (s ? HALF[s] : 0), a0 = hw(W[0]) + 4, a1 = 100 - hw(W[1]) - 4, b0 = hw(H[0]) + 4, b1 = 100 - hw(H[1]) - 4, cu = (a0 + a1) / 2, cv = (b0 + b1) / 2;
  const front = W[0] ? -Math.PI / 2 : W[1] ? Math.PI / 2 : H[0] ? Math.PI : 0;
  const put = (k, u, v, a, w, l, h, c, o) => { const side = Math.abs(S(a)) > 0.5, mu = 2 * Math.min(u - a0, a1 - u) + 2, mv = 2 * Math.min(v - b0, b1 - v) + 2; if (side) { l = Math.min(l, mu); w = Math.min(w, mv); } else { w = Math.min(w, mu); l = Math.min(l, mv); } const g = [i * B + u, j * B + v], [wx, wz] = x.toWorld(...g), aw = x.facing(...g, a); let lo = 1e9, hi = -1e9; for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) { const y = x.height(wx + p * w * 0.5 * C(aw) + q * l * 0.5 * S(aw), wz - p * w * 0.5 * S(aw) + q * l * 0.5 * C(aw)); lo = Math.min(lo, y); hi = Math.max(hi, y); } L.b.push({ x: wx, z: wz, a: aw, w, l, y: lo, up: Math.max(0.1, hi - lo), h, k, c, ...o }); };
  const row = (n, v, s = 0.9) => { for (let q = 0; q < 6; q++) { const t = 0.12 + q * 0.152; if (W[0]) x.tree(i * B + a0 - 0.5, (j + t) * B, s + 0.3 * R(q + n), v); if (W[1]) x.tree((i + 1) * B - (100 - a1) + 0.5, (j + t) * B, s + 0.3 * R(q + n + 6), v); if (H[0]) x.tree((i + t) * B, j * B + b0 - 0.5, s + 0.3 * R(q + n + 12), v); if (H[1]) x.tree((i + t) * B, (j + 1) * B - (100 - b1) + 0.5, s + 0.3 * R(q + n + 18), v); } };
  const park = R(1) < 0.08; if (zone === 'palm') { // the villas of The Heights, with palms
    if (!park) for (const u of [0, 1]) for (const v of [0, 1]) { if (R(2 + u * 2 + v) > 0.9) continue; const wx = u ? W[1] : W[0], a = wx ? (u ? 1 : -1) * Math.PI / 2 : v ? 0 : Math.PI; if (!wx && !H[v]) continue; put(Math.floor(4 * R(6 + u * 2 + v)), wx ? (u ? a1 - 13 : a0 + 13) : 26 + u * 48, wx ? 26 + v * 48 : v ? b1 - 13 : b0 + 13, a, 16, 11.5, 6.4, R(10 + u * 2 + v)); }
    for (let q = 0; q < (park ? 18 : 6); q++) x.tree((i + 0.2 + 0.6 * R(20 + q)) * B, (j + 0.2 + 0.6 * R(40 + q)) * B, 0.8 + 0.5 * R(60 + q), 3); row(80, 4); return true; }
  if (zone === 'strip' || zone === 'resort' || zone === 'marina') {
    if (!park) { if (zone === 'marina') { for (const u of [0, 1]) for (const v of [0, 1]) if (R(2 + u * 2 + v) < 0.85) put(9, u ? a1 - 15 : a0 + 15, v ? b1 - 16 : b0 + 16, u ? Math.PI / 2 : -Math.PI / 2, 26, 22, 8 + 3.3 * Math.floor(4 * R(6 + u * 2 + v)), R(10 + u * 2 + v), { pale: 1 }); }
      else if (zone === 'strip') { const two = R(2) < 0.55; if (two) for (const v of [0, 1]) put(10, cu, v ? b1 - 17 : b0 + 17, front, Math.abs(S(front)) > 0.5 ? 30 : a1 - a0 - 8, Math.abs(S(front)) > 0.5 ? a1 - a0 - 8 : 30, 15 + 48 * R(4 + v) ** 2, R(6 + v)); else { put(10, cu, cv, front, 62, 52, 9 + 6 * R(5), R(6)); put(10, cu, cv, front, 34, 24, 32 + 50 * R(7), R(8), { base: 1 }); } }
      else { put(10, cu, cv + 12, front, 54, 17, 30 + 46 * R(4), R(6)); put(9, cu, b0 + 11, Math.PI, 40, 14, 7, R(7), { pale: 1 }); } }
    for (let q = 0; q < (park ? 20 : zone === 'resort' ? 9 : 2); q++) { const u = a0 + 4 + (a1 - a0 - 8) * R(20 + q), v = b0 + 4 + (b1 - b0 - 8) * R(40 + q), [wx, wz] = x.toWorld(i * B + u, j * B + v); if (L.b.every((o) => Math.hypot(o.x - wx, o.z - wz) > Math.hypot(o.w, o.l) / 2 + 2)) x.tree(i * B + u, j * B + v, 0.8 + 0.5 * R(60 + q), 3); } row(80, 4, 1); return true; }
  if (zone === 'foundry' || zone === 'yards' || zone === 'port' || zone === 'refinery') {
    const f = R(2), bins = (u0, u1, v0, v1, top, gap) => { let n = 0; for (let v = v0 + 6; v < v1 - 5; v += gap) for (let u = u0 + 8; u < u1 - 6; u += 14) { const q = 100 + n++; if (R(q) < 0.24) continue; const lv = 1 + Math.floor(top * R(q + 40)); put(12, u, v, 0, 12.2, 5, 2.6 * lv, R(q + 80), { lv }); } };
    if (zone === 'port' && f < 0.72 || zone === 'yards' && f < 0.45) bins(a0, a1, b0, b1, zone === 'port' ? 4 : 1.4, zone === 'port' ? 15 : 10);
    else if (zone === 'refinery' && f < 0.6) { for (const u of [0, 1]) for (const v of [0, 1]) { const r = 8 + 6 * R(4 + u * 2 + v); if (R(8 + u * 2 + v) < 0.86) put(13, u ? a1 - 18 : a0 + 18, v ? b1 - 18 : b0 + 18, 0, r * 2, r * 2, 8 + 8 * R(12 + u * 2 + v), R(16 + u * 2 + v)); } if (f < 0.4) put(14, cu, cv, 0, 4.5, 4.5, 38 + 26 * R(20), R(21), { fire: f < 0.2 }); }
    else { const v2 = R(3) < 0.6; if (v2) for (const v of [0, 1]) put(11, cu, v ? b1 - 17 : b0 + 17, v ? 0 : Math.PI, Math.min(66, a1 - a0 - 6), 28, 8 + 5 * R(4 + v), R(6 + v)); else put(11, cu, cv, front, 58, 50, 12 + 6 * R(5), R(6)); if (zone === 'foundry' && R(9) < 0.5) put(14, cu, v2 ? cv : b1 - 5, 0, 4.5, 4.5, 30 + 30 * R(10), R(11)); }
    if (R(13) < 0.35) for (let q = 0; q < 3; q++) x.tree(i * B + a0 + 1, (j + 0.3 + q * 0.2) * B, 0.7, 1); return true; }
  // the Old Quarter: rows of narrow houses along every street, a yard behind them
  const rows = (s, len, at) => { if (!s) return; const n = Math.floor((len - 6) / 27.5), o = (len - n * 27.5) / 2; for (let q = 0; q < n; q++) if (R(120 + L.b.length) < 0.93) at(o + 13.75 + q * 27.5, q); }, c = () => R(150 + L.b.length);
  if (zone === 'temple' && R(2) < 0.22) { put(16, cu, cv, front, 17, 17, 21, R(4)); for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283; x.tree(i * B + cu + 27 * C(a), j * B + cv + 27 * S(a), 0.8 + 0.4 * R(q + 5), q % 3); } return true; }
  if (park) { for (let q = 0; q < 16; q++) x.tree((i + 0.18 + 0.64 * R(20 + q)) * B, (j + 0.18 + 0.64 * R(40 + q)) * B, 0.8 + 0.5 * R(60 + q), q % 3); return true; }
  rows(W[0], b1 - b0, (t) => put(15, a0 + 5.5, b0 + t, -Math.PI / 2, 27, 10, 7 + 4.5 * c(), c())); rows(W[1], b1 - b0, (t) => put(15, a1 - 5.5, b0 + t, Math.PI / 2, 27, 10, 7 + 4.5 * c(), c()));
  const l = (W[0] ? 13 : 0) + a0, m = a1 - (W[1] ? 13 : 0); rows(H[0], m - l, (t) => put(15, l + t, b0 + 5.5, Math.PI, 27, 10, 7 + 4.5 * c(), c())); rows(H[1], m - l, (t) => put(15, l + t, b1 - 5.5, 0, 27, 10, 7 + 4.5 * c(), c()));
  for (let q = 0; q < 3; q++) x.tree(i * B + cu - 9 + 18 * R(20 + q), j * B + cv - 9 + 18 * R(40 + q), 0.7 + 0.4 * R(60 + q), q % 3); return true;
}
const RN = { x0: 1700, x1: 7460, z0: -1700, z1: 1500 }, RS = { x0: 1700, x1: 9700, z0: -1500, z1: 1700 };
// Goldcoast: hotels, a strip of neon, palms and a marina, on nearly level ground by the sea
export const NORTH = {
  villas: true,
  swirl: [[36, -5.5, 7, 0.85, 0], [29, 5.2, 5.7, -0.85, 0], [37.4, 5, 5.6, -0.55, 1], [44, -0.6, 7.4, 0.75, 0], [35, -14, 3, 0.75, 1], [39, 12, 3, 0.75, 0], [22, 5, 4.4, 0.75, 1], [22, -5, 4.4, -0.75, 1]], wind: (i, j) => i > 33 || j > -1, keep: KEEP.north, grove: () => 3,
  free: (x, z) => z > 1160 && Math.abs(x - 3281) < 22, // the way up to the bridge
  id: 'north', REGION: RN, RING: { i0: 22, i1: 44, j0: -14, j1: 12, r: 3 }, DIST: { i0: 24, i1: 42, j0: -12, j1: 10 },
  LINKS: [-10, 0, 10], WEST: [-9, 0, 8], EAST: [-10, -5, 0, 5], ENDS: [30, 36],
  CANYONS: [{ id: 'eagle', name: 'Eagle Spine', from: [44, -9], to: [44, 8], via: [[4800, -980], [5500, -1130], [6200, -760], [6550, -50], [6250, 640], [5500, 880], [4800, 800]], amp: 215, n: 6, s: 1.9, top: 170 },
    { id: 'gannet', run: 1, name: 'Gannet Cliffs', from: [44, -4], to: [44, 4], via: [[4850, -470], [5180, -640], [5560, -660], [5760, -440], [5560, -260], [5240, -230], [5150, -150], [5250, -70], [5620, -70], [5760, 60], [5650, 210], [5330, 200], [5230, 290], [5330, 390], [5500, 520], [5180, 640], [4850, 480]], amp: 16, n: 8, s: 0.9, climb: [[0, 0], [0.05, 5], [0.42, 165], [0.55, 150], [0.94, 5], [1, 0]] }],
  street: (ax, line, k) => (!ax && (line === 30 || line === 40) && k >= -17 && k < -14 || ax && k >= 42 && k < 44 && (line === -4 || line === 4) ? 2 : null), // over to The Heights, and out to the run
  plots, bend: soften(RN, 34, 26, 0.4, 1),
  soft: (x, z) => { const up = sm(1700, 2300, x) * 2 + sm(2300, 4600, x) * 9; return up + Math.min(1, up / 6) * (2.2 * S(x / 240 + 1) * S(z / 300) + 1.4 * S(z / 170 + x / 330)); },
  high: 4400, mountains: (x) => sm(4480, 5250, x),
  zone: (i, j) => (i >= 33 ? (j < -1 ? 'resort' : 'palm') : j < -1 ? 'strip' : 'marina'),
};
// Ironside with its works next to the city, and behind it the Old Quarter with its narrow houses and lanterns
export const SOUTH = {
  swirl: [[34, 6, 6, 0.77, 0], [46.5, -4.5, 6.4, 0.85, 0], [54, 5.5, 6, -0.85, 0], [45.5, 6, 6, 0.51, 1], [54, -4.6, 4.8, -0.51, 1], [47, -12, 3, -0.51, 1], [41, 14, 3, 0.51, 0], [52.5, 14, 2.9, 0.51, 1], [60, 2.5, 3.4, 0.51, 1], [60, 9, 2.9, -0.6, 1], [22, 5, 4.4, 0.75, 1], [22, -5, 4.4, -0.75, 1]], wind: (i, j) => i > 41 || j > 1, keep: KEEP.south,
  free: (x, z) => z < -1160 && Math.abs(x - 3309) < 22,
  id: 'south', REGION: RS, RING: { i0: 22, i1: 60, j0: -12, j1: 14, r: 3 }, DIST: { i0: 24, i1: 58, j0: -10, j1: 12 },
  LINKS: [-10, 0, 10], WEST: [-10, -1, 6, 12], EAST: [-10, -5, 0, 5, 10], ENDS: [29, 41, 53],
  CANYONS: [{ id: 'coffin', name: 'Coffin Bend', from: [60, -1], to: [60, 6], via: [[6420, -180], [7100, -340], [7600, 200], [7150, 760], [6450, 690]], amp: 165, n: 5, s: 0.9, top: 130 }, { id: 'wolfjaw', name: 'Wolfjaw Pass', from: [60, -10], to: [60, 12], via: [[6500, -1050], [7300, -1060], [8150, -900], [8720, 60], [8250, 1050], [7300, 1290], [6500, 1260]], amp: 160, n: 8, s: 2.6, top: 210 }],
  plots, bend: soften(RS, 28, 34, 1.7, 0.3),
  soft: (x, z) => { const up = sm(1700, 2300, x) * 2 + sm(3800, 6000, x) * 16; return up + Math.min(1, up / 6) * (2 * S(x / 260) * S(z / 310 + 1) + 1.5 * S(z / 190 - x / 280)); },
  high: 6000, desert: (x) => sm(5750, 6250, x), mountains: (x) => sm(6080, 6800, x),
  zone: (i, j) => (i < 41 ? (i < 32 ? (j < 1 ? 'foundry' : 'yards') : j < 1 ? 'port' : 'refinery') : i < 49 ? (j < 1 ? 'market' : 'temple') : j < 1 ? 'gate' : 'canal'),
};
