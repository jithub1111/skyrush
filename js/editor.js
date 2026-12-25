// Track builder: add/insert/edit modular pieces, test drive, save, share as JSON.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PIECE_TYPES, FLAG_LABELS, defaultPiece, pieceHighlight } from './track.js';
import { NEW_TRACK } from './tracks.js';

const PALETTE = [
  ['Straight', 'straight', {}], ['Turn left', 'turn', { angle: 90 }], ['Turn right', 'turn', { angle: -90 }],
  ['Ramp up', 'ramp', { rise: 30 }], ['Ramp down', 'ramp', { rise: -30 }], ['Level out', 'incline', { len: 25, angle: 0 }],
  ['Kicker', 'incline', { len: 20, angle: 14 }], ['Jump gap', 'gap', {}], ['Loop', 'loop', {}],
  ['Spiral up', 'spiral', { rise: 40 }], ['Spiral down', 'spiral', { rise: -40 }], ['Wall ride', 'turn', { angle: 120, radius: 50, bank: 70 }],
  ['Tube', 'straight', { pipe: true }], ['Tube turn', 'turn', { angle: 90, bank: 0, pipe: true }], ['Boost pad', 'straight', { len: 40, boost: true }],
];
const PARAM_LABEL = { pitch: 'Landing slope (°)', len: 'Length (m)', bank: 'Bank (°)', angle: 'Angle (°)', radius: 'Radius (m)', rise: 'Rise (m)', side: 'Exit side' };

export class Editor {
  constructor(app) {
    this.app = app; this.track = null; this.sel = -1; this.hist = []; this.hl = null;
    const { $ } = app;
    this.controls = new OrbitControls(app.camera, app.renderer.domElement);
    this.controls.enabled = false; this.controls.enableDamping = true; this.controls.maxPolarAngle = Math.PI * 0.49; this.controls.maxDistance = 2500;
    $('edPal').innerHTML = PALETTE.map(([n], i) => `<button data-i="${i}">${n}</button>`).join('');
    $('edPal').querySelectorAll('button').forEach((b) => (b.onclick = () => { const [, t, o] = PALETTE[+b.dataset.i]; this.add({ ...defaultPiece(t), ...o }); }));
    $('edExit').onclick = () => { this.controls.enabled = false; this.app.go('menu'); };
    $('edTest').onclick = () => this.test(null);
    $('edTestHere').onclick = () => this.test(Math.max(0, this.sel));
    $('edSave').onclick = () => this.save();
    $('edUndo').onclick = () => this.undo();
    $('edExport').onclick = () => app.modal({ title: 'Share this track', value: JSON.stringify(this.track),
      text: 'Copy this code and send it to a friend. They paste it into Race › Import a shared track. You can also paste a code below and press Load to open it here.', ok: 'Load into builder',
      onOk: (v) => { const t = app.parseTrack(v); if (!t) return 'That does not look like a track code.'; this.snap(); this.track = t; this.sel = t.pieces.length - 1; this.rebuild(true); } });
    $('edName').oninput = (e) => (this.track.name = e.target.value.slice(0, 60));
    $('edLaps').oninput = (e) => (this.track.laps = Math.max(1, Math.min(9, +e.target.value | 0)));
    addEventListener('keydown', (e) => {
      if (app.$('ed').classList.contains('on') === false || e.target.matches('input,textarea,select')) return;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); this.undo(); }
      else if (e.code === 'Delete' || e.code === 'Backspace') this.remove();
    });
  }
  enter(track) {
    if (track) { this.track = structuredClone(track); this.hist = []; }
    if (!this.track) this.track = NEW_TRACK();
    this.sel = this.track.pieces.length - 1;
    this.controls.enabled = true; this.app.camera.up.set(0, 1, 0); this.app.camera.fov = 55; this.app.camera.updateProjectionMatrix();
    this.rebuild(true);
  }
  resume() { this.controls.enabled = true; this.app.camera.up.set(0, 1, 0); this.rebuild(true); }
  focus() { return this.controls.target; }
  update() { this.controls.update(); }
  snap() { this.hist.push(JSON.stringify(this.track)); if (this.hist.length > 80) this.hist.shift(); }
  undo() { const h = this.hist.pop(); if (!h) return; this.track = JSON.parse(h); this.sel = Math.min(this.sel, this.track.pieces.length - 1); this.rebuild(); }
  add(pc) { this.snap(); this.track.pieces.splice(this.sel + 1, 0, pc); this.sel++; this.rebuild(true); }
  remove() { if (this.sel < 0 || this.track.pieces.length <= 1) return; this.snap(); this.track.pieces.splice(this.sel, 1); this.sel = Math.min(this.sel, this.track.pieces.length - 1); this.rebuild(); }
  move(d) { const i = this.sel, j = i + d, P = this.track.pieces; if (j < 0 || j >= P.length) return; this.snap(); [P[i], P[j]] = [P[j], P[i]]; this.sel = j; this.rebuild(); }
  test(fromPiece) { this.controls.enabled = false; this.app.startRace(this.track, { test: true, fromPiece }); }
  save() {
    const l = this.app.userTracks().filter((t) => t.id !== this.track.id); l.push(structuredClone(this.track)); this.app.saveUserTracks(l);
    this.status = 'Saved to this browser. Find it under Race.'; this.stats();
  }
  rebuild(refocus = false) {
    const app = this.app, $ = app.$;
    const path = app.loadTrack(this.track); this.path = path;
    if (this.hl) { app.scene.remove(this.hl); this.hl.geometry.dispose(); this.hl = null; }
    this.hl = pieceHighlight(path, this.sel); if (this.hl) app.scene.add(this.hl);
    $('edName').value = this.track.name; $('edLaps').value = this.track.laps || 1;
    this.renderList(); this.renderProps(); this.renderStart(); this.stats();
    if (refocus) this.frameSel();
  }
  frameSel() {
    const r = this.path.pieceRange[this.sel]; const S = this.path.samples; if (!S.length) return;
    const s = S[r ? r[1] : S.length - 1] || S[S.length - 1];
    const off = this.app.camera.position.clone().sub(this.controls.target);
    if (off.length() < 20 || off.length() > 1500) off.set(-120, 110, -160);
    this.controls.target.copy(s.p); this.app.camera.position.copy(s.p).add(off);
  }
  label(p) {
    const f = [p.pipe && 'tube', p.boost && 'boost', p.walls && 'walls'].filter(Boolean).join(', ');
    let d = '';
    if (p.type === 'straight') d = `${p.len} m${p.bank ? `, bank ${p.bank}°` : ''}`;
    if (p.type === 'turn') d = `${Math.abs(p.angle)}° ${p.angle > 0 ? 'left' : 'right'}, r ${p.radius}${p.bank ? `, bank ${p.bank}°` : ''}`;
    if (p.type === 'ramp') d = `${p.rise > 0 ? '+' : ''}${p.rise} m over ${p.len} m`;
    if (p.type === 'incline') d = `to ${p.angle}° over ${p.len} m`;
    if (p.type === 'loop') d = `r ${p.radius}, exit ${p.side >= 0 ? 'left' : 'right'}`;
    if (p.type === 'spiral') d = `${Math.abs(p.angle)}° ${p.angle > 0 ? 'left' : 'right'}, ${p.rise > 0 ? '+' : ''}${p.rise} m`;
    if (p.type === 'gap') d = `${p.len} m, ${p.rise} m`;
    return `${PIECE_TYPES[p.type].label}: ${d}${f ? ' · ' + f : ''}`;
  }
  renderList() {
    const el = this.app.$('edList');
    el.innerHTML = this.track.pieces.map((p, i) => `<div class="pc${i === this.sel ? ' sel' : ''}" data-i="${i}"><b>${i + 1}</b><span>${this.app.esc(this.label(p))}</span></div>`).join('');
    el.querySelectorAll('.pc').forEach((d) => (d.onclick = () => { this.sel = +d.dataset.i; this.rebuild(true); }));
    el.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  }
  renderProps() {
    const el = this.app.$('edProps'), p = this.track.pieces[this.sel];
    if (!p) { el.innerHTML = ''; return; }
    const defs = PIECE_TYPES[p.type].params;
    el.innerHTML = `<h3>Piece ${this.sel + 1}: ${PIECE_TYPES[p.type].label}</h3>` + Object.entries(defs).map(([k, [, a, b, s]]) => k === 'side'
      ? `<div class="tune"><label>${PARAM_LABEL[k]}</label><select data-k="side"><option value="1"${p.side >= 0 ? ' selected' : ''}>Left</option><option value="-1"${p.side < 0 ? ' selected' : ''}>Right</option></select><span></span></div>`
      : `<div class="tune"><label>${PARAM_LABEL[k]}</label><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${p[k] ?? 0}"><input type="number" data-n="${k}" min="${a}" max="${b}" step="${s}" value="${p[k] ?? 0}" style="width:70px;padding:4px"></div>`).join('')
      + (p.type !== 'gap' ? `<div class="flags">${Object.entries(FLAG_LABELS).map(([k, n]) => `<label><input type="checkbox" data-f="${k}"${p[k] ? ' checked' : ''}> ${n}</label>`).join('')}</div>` : '')
      + `<div class="row" style="margin-top:10px"><button class="sm" data-a="up">Move up</button><button class="sm" data-a="down">Move down</button><button class="sm" data-a="dup">Duplicate</button><button class="sm" data-a="del">Delete</button></div>`;
    let t = 0; const later = () => { clearTimeout(t); t = setTimeout(() => this.rebuild(), 90); };
    el.querySelectorAll('input[type=range]').forEach((i) => {
      i.addEventListener('pointerdown', () => this.snap());
      i.oninput = () => { p[i.dataset.k] = +i.value; el.querySelector(`[data-n=${i.dataset.k}]`).value = i.value; this.renderListOnly(); later(); };
    });
    el.querySelectorAll('input[type=number]').forEach((i) => (i.onchange = () => { this.snap(); p[i.dataset.n] = +i.value; this.rebuild(); }));
    el.querySelector('select')?.addEventListener('change', (e) => { this.snap(); p.side = +e.target.value; this.rebuild(); });
    el.querySelectorAll('[data-f]').forEach((c) => (c.onchange = () => { this.snap(); p[c.dataset.f] = c.checked; this.rebuild(); }));
    el.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.a; if (a === 'up') this.move(-1); if (a === 'down') this.move(1); if (a === 'del') this.remove();
      if (a === 'dup') this.add(structuredClone(p));
    }));
  }
  renderListOnly() { const d = this.app.$('edList').querySelector('.sel span'); if (d) d.textContent = this.label(this.track.pieces[this.sel]); }
  renderStart() {
    const el = this.app.$('edStart'), st = this.track.start, th = this.track.theme || (this.track.theme = { a: '#ff4d2e', b: '#1fb6ff' });
    const f = (k, l, v, a, b, s) => `<div class="tune"><label>${l}</label><input type="range" data-s="${k}" min="${a}" max="${b}" step="${s}" value="${v}"><span>${v}</span></div>`;
    el.innerHTML = f('x', 'Start X (m)', st.pos[0], -1500, 1500, 10) + f('z', 'Start Z (m)', st.pos[2], -1500, 1500, 10) + f('y', 'Start height (m)', +st.pos[1].toFixed(2), 0.25, 300, 0.25)
      + f('h', 'Start heading (°)', st.heading, -180, 180, 15) + f('w', 'Track width (m)', this.track.width || 14, 10, 24, 1)
      + `<div class="row" style="margin-top:6px"><label>Side colour <input type="color" data-c="a" value="${th.a}"></label><label>Glow colour <input type="color" data-c="b" value="${th.b}"></label></div>`
      + `<p class="muted" style="font-size:13px">Streets run every 100 m on X and Z, so starts on a multiple of 100 sit on a road.</p>`;
    let t = 0;
    el.querySelectorAll('[data-s]').forEach((i) => {
      i.addEventListener('pointerdown', () => this.snap());
      i.oninput = () => {
        const v = +i.value; i.nextElementSibling.textContent = v; const k = i.dataset.s;
        if (k === 'x') st.pos[0] = v; if (k === 'z') st.pos[2] = v; if (k === 'y') st.pos[1] = v; if (k === 'h') st.heading = v; if (k === 'w') this.track.width = v;
        clearTimeout(t); t = setTimeout(() => this.rebuild(), 120);
      };
    });
    el.querySelectorAll('[data-c]').forEach((i) => (i.onchange = () => { this.snap(); th[i.dataset.c] = i.value; this.rebuild(); }));
  }
  stats() {
    const p = this.path; if (!p) return; let maxY = 0; for (const s of p.samples) maxY = Math.max(maxY, s.p.y);
    this.app.$('edstats').innerHTML = `${(p.length / 1000).toFixed(2)} km · highest point ${Math.round(maxY)} m · ${this.track.pieces.length} pieces · ${p.cps.length} checkpoints<br>`
      + (p.closed ? 'The end meets the start, so laps are on.' : 'Point-to-point race. End near the start to make a lap circuit.')
      + (this.status ? `<br><b>${this.app.esc(this.status)}</b>` : '') + '<br><span class="muted">Drag to orbit · right-drag to pan · scroll to zoom · Ctrl+Z undo · Delete removes the piece</span>';
    this.status = '';
  }
}
