// Car models travel small: positions, normals and texture coordinates as short whole numbers, delta coded, split into byte planes
// and deflated (tools/pack.py makes them). This turns one back into an ordinary GLB, held in memory only.
import { Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
// a packed file as a scene. The pictures of a car stand in the file itself (tools/pics.py) and are decoded from memory
export async function model(j, dir) {
  const P = j.x_pics; delete j.x_pics; const L = new GLTFLoader(); if (P) for (const im of j.images) if (im.x != null) im.bufferView = 'pic' + im.x; // the loader tells textures apart by this
  if (P) L.register((parser) => { const load = parser.loadImageSource.bind(parser), done = {};
    parser.loadImageSource = (i, loader) => { const im = parser.json.images[i]; if (im.x == null) return load(i, loader); return done[i] ? done[i].then((t) => t.clone()) : (done[i] = decode(P[im.x], im.mimeType).then((q) => { const t = new Texture(q); t.needsUpdate = true; t.userData.mimeType = im.mimeType; return t; })); }; return { name: 'pictures_inside' }; });
  return L.parseAsync(await unpack(j), dir);
}
async function decode(text, type) {
  const b = new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type }); if (window.createImageBitmap) try { return await window.createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { /* an older browser: as an ordinary picture */ }
  const im = new Image(); im.src = `data:${type};base64,${text}`; await im.decode(); return im;
}
export async function unpack(j) { // j: glTF JSON with x_pack; returns an ArrayBuffer
  const { g: groups, z } = j.x_pack; delete j.x_pack; const zip = Uint8Array.from(atob(z), (c) => c.charCodeAt(0));
  const d = new Uint8Array(await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); let o = 0;
  const parts = [], add = (a, to) => { j.accessors[to].bufferView = parts.length; parts.push(a); };
  const plane = (n, b) => { const q = new Uint32Array(n); for (let k = 0; k < b; k++, o += n) { const s = 8 * k; for (let i = 0; i < n; i++) q[i] |= d[o + i] << s; } return q; };
  const column = (n, b, out, c, w) => { const a = plane(n, b); let v = 0; for (let i = 0, e = c; i < n; i++, e += w) { const q = a[i]; v = (v + ((q >>> 1) ^ -(q & 1))) | 0; out[e] = v; } };
  for (const g of groups) {
    const n = g.n; for (const s of g.a) {
      const q = new Int32Array(n * s.c); for (let c = 0; c < s.c; c++) column(n, s.b, q, c, s.c);
      if (s.s) { const w = s.c, f = new Float32Array(n * w); for (let c = 0; c < w; c++) { const b = s.o[c], m = s.s[c]; for (let i = c; i < f.length; i += w) f[i] = b + q[i] * m; } add(f, s.to); continue; }
      const w = s.c === 3 ? 4 : 3, f = new Float32Array(n * w); // a direction folded onto a square
      for (let i = 0; i < n; i++) { let x = q[i * s.c] / s.q, y = q[i * s.c + 1] / s.q; const h = 1 - Math.abs(x) - Math.abs(y); if (h < 0) { const t = x; x = (1 - Math.abs(y)) * (t >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); } const l = 1 / Math.sqrt(x * x + y * y + h * h); f[i * w] = x * l; f[i * w + 1] = y * l; f[i * w + 2] = h * l; if (w === 4) f[i * w + 3] = q[i * s.c + 2] ? 1 : -1; }
      add(f, s.to);
    }
    let top = 0; for (const p of g.i) { const a = j.accessors[p.to].componentType === 5125 ? new Uint32Array(p.n) : new Uint16Array(p.n), q = plane(p.n, p.b); for (let i = 0; i < p.n; i++) { const v = top - q[i]; a[i] = v; if (v === top) top++; } add(a, p.to); }
  }
  let len = 0; j.bufferViews = parts.map((a) => { const v = { buffer: 0, byteOffset: len, byteLength: a.byteLength }; len += (a.byteLength + 3) & ~3; return v; }); j.buffers = [{ byteLength: len }];
  const js = new TextEncoder().encode(JSON.stringify(j)), jl = (js.length + 3) & ~3, glb = new Uint8Array(28 + jl + len), v = new DataView(glb.buffer);
  [0x46546C67, 2, glb.length, jl, 0x4E4F534A].forEach((x, i) => v.setUint32(i * 4, x, true)); glb.fill(0x20, 20, 20 + jl); glb.set(js, 20); v.setUint32(20 + jl, len, true); v.setUint32(24 + jl, 0x004E4942, true);
  parts.forEach((a, i) => glb.set(new Uint8Array(a.buffer), 28 + jl + j.bufferViews[i].byteOffset)); return glb.buffer;
}
