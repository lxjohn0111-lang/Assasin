// Minimal, clean HUD built from DOM elements (crisp at any resolution).
import * as THREE from 'three';
import { ITEMS } from '../game/items.js';

const _v = new THREE.Vector3(), _c = new THREE.Vector3();
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };

export class HUD {
  constructor(game, root) {
    this.g = game;
    this.root = el('div', 'hud', root);
    this.world = el('div', 'hud-world', this.root);
    this.cross = el('div', 'crosshair', this.root);
    this.prompt = el('div', 'prompt', this.root);
    this.promptKey = el('span', 'key', this.prompt, 'E');
    this.promptText = el('span', 'ptext', this.prompt);
    this.ring = el('div', 'ring', this.prompt, '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" class="bg"/><circle cx="18" cy="18" r="15" class="fg"/></svg>');
    this.ringFg = this.ring.querySelector('.fg');
    this.inv = el('div', 'inv', this.root);
    this.invLabel = el('div', 'inv-label', this.root);
    this.obj = el('div', 'objective', this.root);
    this.status = el('div', 'status', this.root);
    this.toasts = el('div', 'toasts', this.root);
    this.subs = el('div', 'subs', this.root);
    this.stampEl = el('div', 'stamp', this.root);
    this.cardEl = el('div', 'card', this.root);
    this.hintEl = el('div', 'hint', this.root);
    this.scopeEl = el('div', 'scope', this.root);
    this.flashEl = el('div', 'flashfx', this.root);
    this.wp = el('div', 'waypoint', this.root, '<div class="wp-arrow"></div><div class="wp-pin"><span></span></div><div class="wp-d"></div>');
    this.wpArrow = this.wp.querySelector('.wp-arrow'); this.wpIcon = this.wp.querySelector('.wp-pin span'); this.wpDist = this.wp.querySelector('.wp-d');
    this.clues = new Map();
    this.meters = new Map();
    this.bubbles = new Map();
    this.markers = [];
    this.tag = null;
    this.visible = true;
    this.subQ = [];
  }
  show(v) { this.visible = v; this.root.style.display = v ? '' : 'none'; }
  reset() {
    for (const m of this.meters.values()) m.el.remove(); this.meters.clear();
    for (const b of this.bubbles.values()) b.el.remove(); this.bubbles.clear();
    for (const m of this.markers) m.el.remove(); this.markers = [];
    for (const c of this.clues.values()) c.remove(); this.clues.clear(); this.wp.className = 'waypoint';
    this.targetTag(null); this.root.classList.remove('killcam');
    this.subs.innerHTML = ''; this.toasts.innerHTML = ''; this.stampEl.className = 'stamp'; this.cardEl.className = 'card'; this.hintEl.className = 'hint';
  }

  inventory(p) {
    this.inv.innerHTML = '';
    p.inv.forEach((k, i) => {
      const d = ITEMS[k];
      const s = el('div', 'slot' + (i === p.sel ? ' sel' : '') + (d && d.illegal ? ' illegal' : ''), this.inv);
      el('div', 'ic', s, d ? d.icon : '?');
      el('div', 'num', s, String(i + 1));
      if (p.counts[k] > 1) el('div', 'cnt', s, '×' + p.counts[k]);
    });
    const d = ITEMS[p.item];
    this.invLabel.textContent = d ? d.name : '';
    this.invLabel.classList.remove('pop'); void this.invLabel.offsetWidth; this.invLabel.classList.add('pop');
  }
  objective(d) {
    let h = `<div class="ot">${d.title}</div>`;
    if (d.next && d.next.go) h += `<div class="onext go">${d.next.icon} ${d.next.text}</div>`;
    else {
      if (d.target) h += `<div class="otg">🎯 ${d.target}</div>`;
      if (d.next) h += `<div class="oopp"><span class="dots">${d.dots.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>${d.opp}</div><div class="onext">▸ ${d.next.text}</div>`;
      else if (d.idle) h += `<div class="oidle">👂 Listen in for ideas · hold <span class="k">${this.g.mobile ? '👁' : 'R'}</span> to snoop</div>`;
    }
    if (h !== this._objH) { this._objH = h; this.obj.innerHTML = h; this.obj.classList.remove('pop'); void this.obj.offsetWidth; this.obj.classList.add('pop'); }
  }
  setStatus(disguise, security, extra = '') {
    const pips = [0, 1, 2].map(i => `<span class="pip ${i < security ? 'on' : ''}"></span>`).join('');
    this.status.innerHTML = `<div class="dz">🎭 ${disguise}</div><div class="sec" title="Security level">${pips}</div>${extra}`;
  }
  toast(text, kind = 'info', dur = 2.6) {
    const t = el('div', 'toast ' + kind, this.toasts, text);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, dur * 1000);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }
  subtitle(name, text, dur, important) {
    const html = `<b>${name}:</b> ${text}`;
    for (const c of this.subs.children) if (!c.classList.contains('out') && c.innerHTML === html) return; // two guests gasping the same line
    const s = el('div', 'sub' + (important ? ' imp' : ''), this.subs, html);
    setTimeout(() => { s.classList.add('out'); setTimeout(() => s.remove(), 300); }, dur * 1000 + 300);
    while (this.subs.children.length > 2) this.subs.firstChild.remove();
  }
  stamp(text, cls = '', dur = 1.6) {
    this.stampEl.textContent = text; this.stampEl.className = 'stamp show ' + cls;
    clearTimeout(this._st); this._st = setTimeout(() => { this.stampEl.className = 'stamp'; }, dur * 1000);
  }
  card(html, cls = '', dur = 0) {
    this.cardEl.innerHTML = html; this.cardEl.className = 'card show ' + cls;
    clearTimeout(this._ct); if (dur) this._ct = setTimeout(() => { this.cardEl.className = 'card'; }, dur * 1000);
  }
  hideCard() { this.cardEl.className = 'card'; }
  hint(html, dur = 5) { this.hintEl.innerHTML = html; this.hintEl.className = 'hint show'; clearTimeout(this._ht); this._ht = setTimeout(() => { this.hintEl.className = 'hint'; }, dur * 1000); }
  flash(color = '#fff', ms = 160) { this.flashEl.style.background = color; this.flashEl.classList.remove('go'); void this.flashEl.offsetWidth; this.flashEl.classList.add('go'); }

  // world-space suspicion meter above an NPC
  meter(npc, v, alerted) {
    let m = this.meters.get(npc);
    if (v < 0.02 && !alerted) { if (m) { m.el.remove(); this.meters.delete(npc); } return; }
    if (!m) { const e = el('div', 'meter', this.world, '<div class="q"><div class="fill"></div><span>?</span></div>'); m = { el: e, fill: e.querySelector('.fill'), span: e.querySelector('span') }; this.meters.set(npc, m); }
    m.v = v; m.alerted = alerted || v >= 1;
    m.fill.style.height = Math.min(100, v * 100) + '%';
    m.el.classList.toggle('alert', m.alerted);
    m.span.textContent = m.alerted ? '!' : '?';
  }
  clearMeter(npc) { const m = this.meters.get(npc); if (m) { m.el.remove(); this.meters.delete(npc); } }
  bubble(npc, text, dur, o = {}) {
    let b = this.bubbles.get(npc);
    if (!b) { b = { el: el('div', 'bubble', this.world) }; this.bubbles.set(npc, b); }
    b.el.textContent = text.length > 60 ? text.slice(0, 57) + '…' : text;
    b.t = dur; b.el.classList.add('show');
  }
  marker(obj, icon, cls = '') { const m = { obj, el: el('div', 'marker ' + cls, this.world, icon) }; this.markers.push(m); return m; }
  removeMarker(m) { const i = this.markers.indexOf(m); if (i >= 0) { this.markers.splice(i, 1); m.el.remove(); } }
  targetTag(npc, name) {
    if (this.tag) { this.tag.el.remove(); this.tag.arrow.remove(); }
    this.tag = npc ? {
      npc, el: el('div', 'nametag', this.world, `<span class="tt">TARGET</span>${name}`),
      arrow: el('div', 'tarrow', this.world, '<div class="ta-d"></div><svg class="ta-a" viewBox="0 0 28 24"><path d="M3 3h22L14 21z"/></svg>'),
    } : null;
    if (this.tag) this.tag.dist = this.tag.arrow.querySelector('.ta-d');
  }

  _project(p, out) {
    const cam = this.g.camera; _v.copy(p).project(cam);
    const w = this.g.renderer.size.x, h = this.g.renderer.size.y;
    out.x = (_v.x * 0.5 + 0.5) * w; out.y = (-_v.y * 0.5 + 0.5) * h; out.z = _v.z;
    return out.z < 1 && out.z > -1;
  }

  update(dt) {
    const g = this.g, p = g.player;
    if (!p) return;
    const sp = { x: 0, y: 0, z: 0 };
    // prompt
    const it = p.focus;
    if (it && !g.paused) {
      const can = p.canDo(it);
      const label = typeof it.label === 'function' ? it.label(p) : it.label;
      const needTxt = !can && it.need ? ' <i>needs ' + it.need.map(k => ITEMS[k].icon).join(' / ') + '</i>' : '';
      const txt = label + needTxt;
      if (this._lastP !== txt) { this.promptText.innerHTML = txt; this._lastP = txt; }
      this.prompt.className = 'prompt show' + (can ? '' : ' dim') + (it.illegal ? ' illegal' : '') + (it.time ? ' hold' : '');
      const f = p.holdI === it ? p.holdT / it.time : 0;
      this.ringFg.style.strokeDashoffset = String(94.2 * (1 - f));
    } else if (p.carrying) { this.promptText.innerHTML = 'Drop body'; this.prompt.className = 'prompt show'; this._lastP = null; }
    else { this.prompt.className = 'prompt'; this._lastP = null; }
    this.cross.className = 'crosshair' + (it ? ' on' : '') + (p.scope > 0.6 ? ' hide' : '');
    this.scopeEl.style.opacity = p.scope > 0.6 ? String((p.scope - 0.6) / 0.4) : '0';
    // meters
    for (const [npc, m] of this.meters) {
      const vis = this._project(npc.headPos(_v.clone()).add(new THREE.Vector3(0, 0.45, 0)), sp) && !npc.hidden;
      m.el.style.display = vis ? '' : 'none';
      if (vis) m.el.style.transform = `translate(${sp.x}px,${sp.y}px) translate(-50%,-100%)`;
    }
    for (const [npc, b] of this.bubbles) {
      b.t -= dt;
      if (b.t <= 0 || npc.hidden) { b.el.remove(); this.bubbles.delete(npc); continue; }
      const d = g.camera.position.distanceTo(npc.pos);
      const vis = d < 16 && this._project(npc.headPos(_v.clone()).add(new THREE.Vector3(0, 0.62, 0)), sp);
      b.el.style.display = vis ? '' : 'none';
      if (vis) { const s = Math.max(0.6, Math.min(1, 6 / d)); b.el.style.transform = `translate(${sp.x}px,${sp.y}px) translate(-50%,-100%) scale(${s})`; }
    }
    for (const m of this.markers) {
      const o = m.obj; const wp = o.isVector3 ? o : (o.getWorldPosition ? o.getWorldPosition(new THREE.Vector3()) : o.pos());
      const vis = (m.always || g.snoop > 0.5) && this._project(wp, sp);
      m.el.style.display = vis ? '' : 'none';
      if (vis) m.el.style.transform = `translate(${sp.x}px,${sp.y}px) translate(-50%,-50%)`;
    }
    this._clues(sp);
    this._waypoint();
    if (this.tag) {
      const n = this.tag.npc;
      const d = g.camera.position.distanceTo(n.pos);
      const vis = !n.hidden && !n.dead && (d < 30 || g.snoop > 0.5) && this._project(n.headPos(_v.clone()).add(new THREE.Vector3(0, 0.75, 0)), sp);
      const k = Math.max(0.55, Math.min(1, 9 / d));
      this.tag.el.style.display = vis ? '' : 'none';
      if (vis) this.tag.el.style.transform = `translate(${sp.x}px,${sp.y}px) translate(-50%,-100%) scale(${k})`;
      // the arrow over his head is always there: any distance, through walls
      const av = !n.hidden && !n.dead && !g.killcam && this._project(n.headPos(_v.clone()).add(_c.set(0, 0.75, 0)), sp);
      this.tag.arrow.style.display = av ? '' : 'none';
      if (av) {
        const ak = Math.max(0.7, Math.min(1, 12 / d));
        this.tag.arrow.style.transform = `translate(${sp.x}px,${sp.y - (vis ? 46 * k : 0) - 4}px) translate(-50%,-100%) scale(${ak})`;
        const txt = vis ? '' : Math.round(Math.hypot(n.pos.x - g.player.pos.x, n.pos.z - g.player.pos.z)) + 'm';
        if (this.tag.dist.textContent !== txt) this.tag.dist.textContent = txt;
      }
    }
  }

  // 👂 badge over anyone currently saying something useful the player hasn't heard yet
  _clues(sp) {
    const g = this.g, seen = new Set();
    if (!g.targetDown && !g.killcam) for (const n of g.npcs) {
      const t = n.task;
      if (!t || !t.onHeard || t._heard || n.isDown || n.hidden || n.state !== 'routine') continue;
      const d = g.camera.position.distanceTo(n.pos);
      if (d > 24 || !this._project(n.headPos(_v.clone()).add(_c.set(0, 0.05, 0)), sp)) continue;
      let e = this.clues.get(n); if (!e) { e = el('div', 'clue', this.world, '👂'); this.clues.set(n, e); }
      const k = Math.max(0.7, Math.min(1, 8 / d));
      e.style.transform = `translate(${sp.x - (30 + 26 * k) * k}px,${sp.y}px) translate(-50%,-50%) scale(${k})`;
      seen.add(n);
    }
    for (const [n, e] of this.clues) if (!seen.has(n)) { e.remove(); this.clues.delete(n); }
  }
  // the one place to go next: pinned in the world, or an arrow on the screen edge
  _waypoint() {
    const g = this.g, w = !g.paused && !g.killcam && g.mode === 'mission' ? g.waypoint() : null;
    if (!w) { this.wp.className = 'waypoint'; return; }
    const cam = g.camera, W = g.renderer.size.x, H = g.renderer.size.y, m = 56;
    const dist = Math.hypot(w.pos.x - g.player.pos.x, w.pos.z - g.player.pos.z);
    _c.copy(w.pos).applyMatrix4(cam.matrixWorldInverse);
    let x, y, on = false;
    if (_c.z < 0) { _v.copy(w.pos).project(cam); x = (_v.x * 0.5 + 0.5) * W; y = (-_v.y * 0.5 + 0.5) * H; on = x > m && x < W - m && y > m && y < H - m; }
    let cls = 'waypoint show';
    if (on) {
      if (w.target) { this.wp.className = 'waypoint'; return; } // the arrow over his head already marks him
      if (dist < 2.2) cls += ' near';
    } else {
      let dx = _c.x, dy = _c.y; if (Math.abs(dx) + Math.abs(dy) < 1e-3) dy = -1;
      const l = Math.hypot(dx, dy); dx /= l; dy /= l;
      const t = Math.min((W / 2 - m) / Math.max(1e-3, Math.abs(dx)), (H / 2 - m) / Math.max(1e-3, Math.abs(dy)));
      x = W / 2 + dx * t; y = H / 2 - dy * t; cls += ' edge';
      this.wpArrow.style.transform = `rotate(${Math.atan2(-dy, dx)}rad)`;
    }
    if (this.wpIcon.textContent !== w.icon) this.wpIcon.textContent = w.icon;
    this.wpDist.textContent = dist > 3 ? Math.round(dist) + 'm' : '';
    if (this.wp.className !== cls) this.wp.className = cls;
    this.wp.style.transform = `translate(${x}px,${y}px)`;
  }
}
