// Fetches and unpacks models beside the game, so nothing on the screen waits for it.
import { open } from './packed.js';
self.onmessage = ({ data: { id, url, fresh } }) => open(url, fresh).then((o) => self.postMessage({ id, ...o }, [o.glb, ...(o.pics || []).map((p) => p.buffer)]), (e) => self.postMessage({ id, error: e.message || 'model' }));
self.postMessage({ up: 1 });
