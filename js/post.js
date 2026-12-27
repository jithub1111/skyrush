// The way between two phones that always works: when their networks allow no direct line (often on mobile data), the messages go through a
// public message board (MQTT over a web socket). Everything on it is locked with a key made from the room code, so nobody else can read or
// change it, and only what is needed to race is sent.
const enc = new TextEncoder(), dec = new TextDecoder(), STEP = 125, BEAT = 20; // ms between position messages, seconds between signs of life
const text = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function packet(head, ...parts) {
  let n = 0; for (const p of parts) n += p.length; const len = []; let r = n; do { const d = r % 128; r = (r - d) / 128; len.push(r ? d | 128 : d); } while (r);
  const out = new Uint8Array(1 + len.length + n); out[0] = head; out.set(len, 1); let at = 1 + len.length; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
// the room code becomes the name of the place where the room meets, and the key
export async function lockOf(app, code) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-512', enc.encode(`${app}/${code}`)));
  return { topic: 'skyrush/' + Array.from(h.subarray(0, 10), (x) => x.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', h.subarray(32, 64), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}

export class Post {
  // on.up(yes), on.got(text); last: the text the board sends out for us when we vanish
  constructor(url, lock, last, on) { this.url = url; this.lock = lock; this.last = last; this.on = on; this.up = false; this.tries = 0; this.fastT = 0; this.out = this.inn = Promise.resolve(); this.open(); }
  async seal(s) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.lock.key, enc.encode(s))), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
  async unseal(b) { return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, this.lock.key, b.subarray(12))); }
  async open() {
    const will = await this.seal(this.last); if (this.done) return; let W; try { W = this.ws = new WebSocket(this.url, 'mqtt'); } catch { this.again(); return; } W.binaryType = 'arraybuffer'; let buf = new Uint8Array(0); this.heard = Date.now();
    const slow = setTimeout(() => W === this.ws && !this.up && W.close(), 9000);
    W.onopen = () => W.send(packet(0x10, text('MQTT'), [4, 0x06, 0, BEAT * 1.5], text('sr' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (x) => (x % 36).toString(36)).join('')), text(this.lock.topic), [will.length >> 8, will.length & 255], will));
    W.onmessage = ({ data }) => {
      if (W !== this.ws || typeof data === 'string') return; this.heard = Date.now(); const d = new Uint8Array(data), j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j;
      for (;;) { // the next whole packet
        let n = 0, k = 1, m = 1; for (;; k++) { if (k >= buf.length) return; n += (buf[k] & 127) * m; m *= 128; if (!(buf[k] & 128)) break; if (k > 3) { W.close(); return; } } k++; if (n > 60000) { W.close(); return; } if (buf.length < k + n) return;
        const kind = buf[0] >> 4, b = buf.slice(k, k + n); buf = buf.slice(k + n);
        if (kind === 2) { if (b[1]) { W.close(); return; } W.send(packet(0x82, [0, 1], text(this.lock.topic), [0])); }
        else if (kind === 9) { clearTimeout(slow); this.up = true; this.tries = 0; this.on.up(true); }
        else if (kind === 3) { const t = b.length > 1 ? (b[0] << 8 | b[1]) + 2 : 1e9, body = b.subarray(t); if (body.length > 28) this.inn = this.inn.then(() => this.unseal(body)).then((s) => this.done || this.on.got(s)).catch(() => {}); }
      }
    };
    W.onclose = W.onerror = () => { clearTimeout(slow); if (W !== this.ws) return; this.ws = null; const was = this.up; this.up = false; if (was) this.on.up(false); this.again(); };
    this.beat ||= setInterval(() => { const w = this.ws; if (w?.readyState !== 1 || !this.up) return; if (Date.now() - this.heard > BEAT * 2600) { w.close(); return; } w.send(packet(0xc0)); }, BEAT * 1000);
  }
  again() { if (this.done) return; clearTimeout(this.t); this.t = setTimeout(() => !this.done && !this.ws && this.open(), Math.min(20000, 1500 * 2 ** this.tries++)); }
  // to everybody in the room. Positions come many times a second: only the newest is sent, about eight times a second
  send(s, fast) {
    if (!this.up) return; if (fast) { const now = Date.now(); if (now - this.fastT < STEP) return; this.fastT = now; }
    this.out = this.out.then(() => this.seal(s)).then((b) => { const w = this.ws; if (w?.readyState === 1 && this.up && !(fast && w.bufferedAmount > 8000)) w.send(packet(0x30, text(this.lock.topic), b)); }).catch(() => {});
  }
  close() { this.done = true; clearInterval(this.beat); clearTimeout(this.t); const w = this.ws; this.out.then(() => { this.up = false; try { w?.readyState === 1 && w.send(packet(0xe0)); w?.close(); } catch { /* it was gone already */ } }); }
}
