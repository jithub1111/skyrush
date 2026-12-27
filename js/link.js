// Racing by link, with no account and no game server: phones find each other through free public matchmaking and then talk
// straight to one another. It looks for friends in three independent ways at once, so one of them being down does no harm.
// The third one also carries the race itself when two phones can not reach each other directly, see post.js.
// Offers the same calls as the claude.ai live room, so net.js does not need to know which of the two it is using.
import { Post, lockOf } from './post.js';
const APP = 'skyrush-race-1', SLOTS = 10, FAST = new Set(['s', 'T', 'e']), ID = /^[a-z0-9]{6,16}$/, QUIET = 14000, NAP = 5000, BOARDS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => (x % 36).toString(36)).join('');

export class LinkRoom {
  constructor(opts = {}) { this.o = opts; this.id = uid(); this.me = {}; this.mates = new Map(); this.code = null; this.run = 0; this.cbs = {}; this.up = {}; this.eager = 0; this.idle = 0; this.old = []; this.posts = []; this.v = 0; /* counts our changes, so a friend who missed one can ask again */ }
  // ---------- what the game uses ----------
  onPeers(fn) { this.cbs.peers = fn; }
  onConnection(fn) { this.cbs.link = fn; }
  peers() { const l = [{ peer: this.id, kind: 'viewer', sameTab: true, presence: this.me }]; for (const [peer, m] of this.mates) if (m.p) l.push({ peer, kind: 'viewer', sameTab: false, presence: m.p }); return l; }
  async presence(patch) {
    const slow = {}, fast = {}; let ns = 0, nf = 0;
    for (const k in patch) { const v = patch[k]; if (v === null) delete this.me[k]; else this.me[k] = v; if (FAST.has(k)) { fast[k] = v; nf++; } else { slow[k] = v; ns++; } }
    if (ns) this.send({ i: this.id, p: slow, v: ++this.v }, false); if (nf) this.send({ i: this.id, q: fast }, true);
  }
  async enter(code) {
    if (this.code === code) return; this.exit(); this.code = code; this.awake = Date.now(); this.beat = setInterval(() => this.tick(), 2000); await this.start();
  }
  async start() {
    const run = ++this.run, code = this.code; this.up = {}; this.eager = performance.now() + 60000; if (this.o.post !== false) this.byPost(code, run);
    this.lib ||= import('../vendor/p2p.js'); const lib = await this.lib.catch(() => null); if (run !== this.run) return; if (!lib) { this.lib = null; this.state(); return; }
    if (this.o.slots !== false) this.bySlots(lib, code, run); if (this.o.relay !== false) this.byRelay(lib, code, run);
  }
  exit() {
    this.run++; this.code = null; clearInterval(this.beat); this.up = {}; const left = [...this.mates.keys()]; this.send({ i: this.id, bye: 1 }, false); this.hang(250); this.mates.clear(); if (left.length) this.changed([], left);
  }
  hang(ms) { // close every line
    const P = [this.pj, ...this.old].filter(Boolean), R = this.rm, B = this.posts; this.pj = this.rm = null; this.old = []; this.posts = []; this.slot = null; const f = () => { for (const p of P) p.destroy(); }; if (ms) setTimeout(f, ms); else f(); for (const b of B) b.close();
    return (this.bye = new Promise((ok) => setTimeout(ok, ms)).then(() => Promise.race([R?.leave?.(), new Promise((ok) => setTimeout(ok, 800))])).catch(() => {}));
  }
  // back from another app. A phone stops a page that is not on the screen, and afterwards its lines are dead even when they do not say so:
  // after more than a moment away everything is opened anew, and the friend who came in meanwhile is there
  wake() {
    if (!this.code) return; const away = Date.now() - this.awake; this.awake = Date.now(); this.eager = performance.now() + 60000; if (away > NAP) { this.renew(); return; }
    const P = this.pj; if (P && !P.destroyed && P.disconnected) P.reconnect(); if (P && this.slot != null) this.dial(P, this.run);
  }
  renew() { const now = performance.now(); for (const m of this.mates.values()) { m.ways.clear(); m.slot = null; m.seen = now; m.gone = now; } this.run++; this.hang(0); this.lib?.then((l) => { l.setRelayConnectivity('offline'); l.setRelayConnectivity('auto'); }).catch(() => {}); this.start(); }
  // ---------- messages ----------
  send(msg, fast) { const s = JSON.stringify(msg), boards = new Set(); for (const m of this.mates.values()) { const w = this.best(m); if (w?.post) boards.add(w.post); else w?.send(s, fast); } for (const b of boards) b.send(s, fast); } // on a board one message is for everybody
  best(m) { // the most direct way that is still answering: a line can be dead for half a minute before it says so
    let b = null, last = -1e9; for (const w of m.ways) if (w.open() && w.at > last) last = w.at; for (const w of m.ways) if (w.open() && w.at > last - 5000 && (!b || w.rank < b.rank)) b = w; return b;
  }
  hello(way) { way.send(JSON.stringify({ i: this.id, all: this.me, v: this.v, w: this.slot ?? null, known: this.taken() }), false); }
  taken() { const l = this.slot != null ? [this.slot] : []; for (const m of this.mates.values()) if (m.slot != null) l.push(m.slot); return l; }
  got(way, s) {
    if (typeof s !== 'string' || s.length > 24000) return; let m; try { m = JSON.parse(s); } catch { return; } if (!m || !ID.test(m.i) || m.i === this.id || (way.id && way.id !== m.i)) return;
    if (m.bye) { this.drop(m.i); return; }
    let t = this.mates.get(m.i); const fresh = !t; if (!t) { if (this.mates.size > 11) return; this.mates.set(m.i, (t = { ways: new Set(), p: null, slot: null })); }
    way.id = m.i; t.ways.add(way); if (m.new && !m.ask) this.hello(way); t.seen = way.at = performance.now(); const was = !!t.p; if (m.ask) this.hello(way); if (!t.p && !m.all && fresh) way.send(JSON.stringify({ i: this.id, ask: 1 }), false); // heard before we were introduced
    if (m.all && typeof m.all === 'object') { t.p = { ...m.all }; t.v = m.v; if (Number.isInteger(m.w)) this.call((t.slot = m.w)); if (Array.isArray(m.known)) for (const k of m.known.slice(0, SLOTS)) this.call(k); }
    const d = m.p || m.q; if (d && typeof d === 'object') { if (!t.p) return; if (m.q && typeof d.T === 'number' && d.T <= t.p.T) return; for (const k in d) if (d[k] === null) delete t.p[k]; else t.p[k] = d[k]; }
    if (t.p && !m.all && Number.isInteger(m.v)) { if (m.v !== t.v && m.v !== t.v + (m.p ? 1 : 0)) way.send(JSON.stringify({ i: this.id, ask: 1 }), false); else t.v = m.v; } // something got lost on the way
    if (t.p) this.changed(was ? [] : [m.i], [], was ? [m.i] : []);
  }
  drop(id) { const t = this.mates.get(id); if (!t) return; this.mates.delete(id); for (const w of t.ways) w.close(); this.changed([], [id]); }
  lost(way) { const t = way.id && this.mates.get(way.id); if (!t) return; t.ways.delete(way); if (![...t.ways].some((w) => w.open())) t.gone = performance.now(); }
  changed(joined, left, updated = []) { const f = (l) => l.map((id) => this.peers().find((p) => p.peer === id)).filter(Boolean); this.cbs.peers?.({ joined: f(joined), updated: f(updated), left: left.map((peer) => ({ peer, presence: {} })) }); }
  tick() { // a sign of life every two seconds; whoever has been silent for long has left
    const now = performance.now(); if (Date.now() - this.awake > NAP + 2000 && !document.hidden) { this.wake(); return; } this.awake = Date.now(); this.send({ i: this.id, hi: 1, v: this.v }, false); ++this.idle; for (const [id, t] of [...this.mates]) if (now - t.seen > QUIET || (t.gone && now - t.gone > 8000 && !this.best(t))) { this.drop(id); this.eager = now + 30000; } else if (this.best(t)) t.gone = 0;
    const alone = !this.mates.size, far = [...this.mates.values()].some((t) => this.best(t)?.rank !== 0); if (this.pj && this.slot != null && (alone || now < this.eager) && this.idle % (alone ? 2 : 4) === 0) this.dial(this.pj, this.run); // nobody yet, or no direct line yet: keep calling
    if ((alone || (far && now < this.eager)) && this.idle % 3 === 0) for (const b of this.posts) this.shout(b);
  }
  state() { this.cbs.link?.(!!(this.up.slots || this.up.relay || this.posts.some((b) => b.up))); }
  // ---------- way 1: numbered seats. Everyone takes the first free seat of the room and calls the seats before it ----------
  bySlots(lib, code, run) {
    this.idle = 0; this.slot = null; this.calls = new Map(); const seat = (k) => `${APP}-${code}-${k}`; this.seat = seat;
    const take = (k) => {
      if (run !== this.run) return; const P = (this.pj = new lib.Peer(seat(k), { debug: 0, ...this.o.peer })); let ok = false, over = false;
      P.on('open', () => { if (run !== this.run) { P.destroy(); return; } ok = true; this.slot = k; this.up.slots = true; this.state(); this.dial(P, run); });
      P.on('connection', (c) => this.wire(c, run));
      P.on('error', (e) => { if (run !== this.run || over) return; if (e.type === 'unavailable-id' && ok) { over = true; this.old.push(P); this.slot = null; take(0); /* somebody took our seat while we were away: sit down again, and keep the lines that still work */ } else if (e.type === 'unavailable-id') { P.destroy(); if (k + 1 < SLOTS) take(k + 1); else setTimeout(() => take(0), 5000); } else if (e.type === 'peer-unavailable') { const m = /-(\d)$/.exec(e.message || ''); if (m) this.calls.delete(+m[1]); } else if (!ok) { P.destroy(); this.up.slots = false; this.state(); setTimeout(() => take(k), 4000); } });
      P.on('disconnected', () => { if (!ok || over || run !== this.run || P.destroyed) return; this.up.slots = false; this.state(); setTimeout(() => { if (run === this.run && !over && !P.destroyed && P.disconnected) P.reconnect(); }, 1500); });
    };
    take(0);
  }
  dial(P, run) { if (run !== this.run || P !== this.pj || this.slot == null) return; for (let k = 0; k < Math.max(3, this.slot); k++) this.call(k); }
  call(k) {
    const P = this.pj; if (!P || !P.open || !Number.isInteger(k) || k < 0 || k >= SLOTS || k === this.slot) return; for (const m of this.mates.values()) if (m.slot === k && this.best(m)?.rank === 0) return;
    if (performance.now() - (this.calls.get(k) ?? -1e9) < 7000) return; this.calls.set(k, performance.now()); const c = P.connect(this.seat(k), { serialization: 'raw', reliable: true }); if (c) this.wire(c, this.run);
  }
  wire(c, run) {
    let fast = null; const way = { rank: 0, id: null, open: () => c.open, close: () => { try { c.close(); } catch { /* already closed */ } }, send: (s, f) => { try { if (f && fast?.readyState === 'open') { if (fast.bufferedAmount < 20000) fast.send(s); } else if (c.open && !(f && c.dataChannel?.bufferedAmount > 60000)) c.send(s); } catch { /* it reconnects or is dropped */ } } };
    c.on('open', () => { if (run !== this.run) { way.close(); return; } try { fast = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); fast.onmessage = (e) => run === this.run && this.got(way, e.data); } catch { fast = null; } this.hello(way); });
    c.on('data', (s) => run === this.run && this.got(way, s)); c.on('close', () => this.lost(way)); c.on('error', () => this.lost(way));
  }
  // ---------- way 2: a room on public relays ----------
  async byRelay(lib, code, run) {
    await this.bye; if (run !== this.run) return; let R; try { R = this.rm = lib.joinRoom({ appId: APP, password: code, ...this.o.trystero }, code); } catch { return; }
    const say = R.makeAction('say'), ways = new Map(), way = (id) => { let w = ways.get(id); if (!w) { let on = true; w = { rank: 1, id: null, open: () => on, close: () => {}, off: () => { on = false; }, send: (s) => { if (on) Promise.resolve(say.send(s, { target: id })).catch(() => {}); } }; ways.set(id, w); } return w; };
    this.up.relay = true; this.state(); R.onPeerJoin(({ peerId }) => { if (run === this.run) { ways.delete(peerId); this.hello(way(peerId)); } }); R.onPeerLeave(({ peerId }) => { const w = ways.get(peerId); if (w) { w.off(); ways.delete(peerId); this.lost(w); } });
    say.onMessage((s, x) => { if (run === this.run) this.got(way(x.peerId), s); });
  }
  // ---------- way 3: message boards. They need no direct line, so they work on every network ----------
  async byPost(code, run) {
    const lock = await lockOf(APP, code).catch(() => null); if (!lock || run !== this.run) return;
    this.posts = (this.o.post || BOARDS).map((url, k) => {
      const ways = new Map(), way = (id) => { let w = ways.get(id); if (!w) ways.set(id, (w = { rank: 2 + k, id, on: true, post: b, open: () => b.up && w.on, close: () => {}, send: (s, f) => b.send(s, f) })); return w; };
      const b = new Post(url, lock, JSON.stringify({ i: this.id, off: 1 }), {
        up: (yes) => { if (run !== this.run) return; this.state(); if (yes) this.shout(b); else for (const w of ways.values()) this.lost(w); },
        got: (s) => { if (run !== this.run) return; let m; try { m = JSON.parse(s); } catch { return; } if (!m || !ID.test(m.i) || m.i === this.id) return; const w = way(m.i); w.on = !m.off; if (m.off) this.lost(w); else this.got(w, s); }
      }); return b;
    });
  }
  shout(b) { b.send(JSON.stringify({ i: this.id, all: this.me, v: this.v, w: this.slot ?? null, known: this.taken(), new: 1 }), false); } // "I am here, who else is?"
}
