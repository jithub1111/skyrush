// Fetches and unpacks models beside the game, and works out the sound of its engines, so nothing on the screen waits for it.
import { open } from './packed.js';
import { VOICES, steps, renderLoop, pipes } from './engines.js';
async function engine(id, sr, car) { // the loops of one car, with a breath between them so that a model that is waiting gets its turn
  await pipes(); const v = VOICES[car], out = []; for (const w of steps(v)) { const on = renderLoop(v, w, 1, sr), off = renderLoop(v, w, 0, sr); out.push({ rpm: on.rpm, on: on.x, off: off.x }); await new Promise((r) => setTimeout(r)); }
  self.postMessage({ id, out }, out.flatMap((l) => [l.on.buffer, l.off.buffer]));
}
self.onmessage = ({ data: { id, url, fresh, car, sr } }) => (car ? engine(id, sr, car).catch((e) => self.postMessage({ id, error: e.message || 'engine' })) : open(url, fresh).then((o) => self.postMessage({ id, ...o }, [o.glb, ...(o.pics || []).map((p) => p.buffer)]), (e) => self.postMessage({ id, error: e.message || 'model' })));
self.postMessage({ up: 1 });
