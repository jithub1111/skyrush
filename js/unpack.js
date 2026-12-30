// Loads a packed model file as a scene. A helper beside the page unpacks it (packed-worker.js); where none may run, the page does it itself.
import { Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { open } from './packed.js';
import { useSide } from './engines.js';
let helper, last = 0; const jobs = new Map(); // helper: undefined not tried yet, null does not work here
function alone() { helper = null; for (const [, q] of jobs) if (q.car) q.no(new Error('alone')); else open(q.url, q.fresh).then(q.ok, q.no); jobs.clear(); }
function start() {
  if (helper !== undefined) return; try { helper = new Worker(new URL('./packed-worker.js', import.meta.url), { type: 'module' }); } catch { helper = null; return; }
  let up = false; const w = helper; w.onerror = () => { if (helper === w) alone(); }; setTimeout(() => { if (!up && helper === w) { w.terminate(); alone(); } }, 5000);
  w.onmessage = ({ data: d }) => { up = true; const q = jobs.get(d.id); if (!q) return; jobs.delete(d.id); if (d.error) q.no(new Error(d.error)); else q.ok(d); };
}
useSide((car, sr) => { start(); if (!helper) return Promise.resolve(null); return new Promise((ok, no) => { const id = ++last; jobs.set(id, { car, ok: (d) => ok(d.out), no }); helper.postMessage({ id, car, sr }); }); });
const fetched = (url, fresh) => { start(); if (!helper) return open(url, fresh); return new Promise((ok, no) => { const id = ++last; jobs.set(id, { url, fresh, ok, no }); helper.postMessage({ id, url, fresh }); }); };
// The pictures of a car stand in the file itself (tools/pics.py) and are decoded from memory
export async function model(file, fresh) {
  const url = new URL(file, document.baseURI).href, { glb, pics: P } = await fetched(url, fresh), L = new GLTFLoader();
  if (P) L.register((parser) => { const load = parser.loadImageSource.bind(parser), done = {};
    parser.loadImageSource = (i, loader) => { const im = parser.json.images[i]; if (im.x == null) return load(i, loader); return done[i] ? done[i].then((t) => t.clone()) : (done[i] = decode(P[im.x], im.mimeType).then((q) => { const t = new Texture(q); t.needsUpdate = true; t.userData.mimeType = im.mimeType; return t; })); }; return { name: 'pictures_inside' }; });
  return L.parseAsync(glb, url.slice(0, url.lastIndexOf('/') + 1));
}
async function decode(data, type) {
  const b = new Blob([data], { type }); if (window.createImageBitmap) try { return await window.createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); } catch { /* an older browser: as an ordinary picture */ }
  const im = new Image(); im.src = URL.createObjectURL(b); await im.decode(); URL.revokeObjectURL(im.src); return im;
}
