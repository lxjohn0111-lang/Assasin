// Out-of-mission screens: HQ hideout (3D backdrop) with Contracts board,
// Armory, Wardrobe, Album, Oopsie collection; results, pause, intel.
import * as THREE from 'three';
import { audio } from '../engine/audio.js';
import { SDK } from '../engine/sdk.js';
import { ITEMS } from '../game/items.js';
import { CONTRACTS, ARMORY, OUTFITS, HATS, RANKS, rankProgress, LOADOUT_SLOTS } from '../game/progress.js';
import { Character } from '../game/character.js';
import { Cat } from '../game/cat.js';
import { CATS } from '../sculpt/cast.js';
import { ENVS, buildLights } from '../world/env.js';
import * as P from '../world/props.js';
import { mat } from '../world/materials.js';

const h = (tag, cls, html, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const OOPSIE_TOTAL = 24;

const HAT_ICON = { fedora: '🕵️', none: '✖️', beanie: '🧶', cap: '🧢', cowboy: '🤠', tophat: '🎩', chef: '👨‍🍳', captain: '⚓', crown: '👑' };

export class Menus {
  constructor(game, root) {
    this.g = game;
    this.root = h('div', 'menus', '', root);
    this.layer = h('div', 'mlayer', '', this.root);
    this.pol = h('div', 'polaroid-pop', '', root);
  }
  hideAll() { this.layer.innerHTML = ''; this.layer.className = 'mlayer'; this.intelOpen = false; }
  click() { audio.play('click', { vol: 0.5 }); }

  // ---------------------------------------------------------------- pause
  pause() {
    const g = this.g;
    this.layer.className = 'mlayer dim';
    this.layer.innerHTML = '';
    const box = h('div', 'panel pause', `<div class="ptitle">Paused</div>`, this.layer);
    const b1 = h('button', 'btn big primary', 'Resume', box);
    b1.onclick = () => { this.click(); g.pause(false); };
    this._settings(box);
    const b3 = h('button', 'btn ghost', 'Abandon contract', box);
    b3.onclick = () => { this.click(); g.abandon(); };
    h('div', 'ptip', g.mobile ? '' : 'Tip: hold <b>R</b> to snoop for opportunities. Eavesdrop on gossip!', box);
  }
  _settings(box) {
    const g = this.g, s = g.save.d.settings;
    const wrap = h('div', 'settings', '', box);
    const row = (label, el) => { const r = h('div', 'srow', `<span>${label}</span>`, wrap); r.appendChild(el); return r; };
    const range = (min, max, step, val, fn) => { const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = val; i.oninput = () => fn(parseFloat(i.value)); return i; };
    row('Mouse sensitivity', range(0.3, 2.5, 0.05, s.sens, v => { s.sens = v; if (g.player) g.player.sens = v; g.save.save(); }));
    row('Field of view', range(60, 90, 1, s.fov || 72, v => { s.fov = v; g.fovBase = v; g.save.save(); }));
    row('Music', range(0, 1, 0.05, s.music, v => { s.music = v; audio.setMusicVolume && audio.setMusicVolume(v); g.save.save(); }));
    const q = document.createElement('select'); ['auto', 'high', 'medium', 'low'].forEach(o => { const op = document.createElement('option'); op.value = o; op.textContent = o[0].toUpperCase() + o.slice(1); if (s.quality === o) op.selected = true; q.appendChild(op); });
    q.onchange = () => { s.quality = q.value; if (q.value !== 'auto') g.renderer.setQuality(q.value); g.save.save(); };
    row('Graphics', q);
    const inv = document.createElement('input'); inv.type = 'checkbox'; inv.checked = !!s.invert; inv.onchange = () => { s.invert = inv.checked; g.input.invertY = inv.checked; g.save.save(); };
    row('Invert Y', inv);
  }

  // ---------------------------------------------------------------- intel (Tab)
  toggleIntel() {
    const g = this.g;
    if (this.intelOpen) { this.hideAll(); return; }
    this.intelOpen = true;
    this.layer.className = 'mlayer intel';
    this.layer.innerHTML = '';
    const box = h('div', 'panel intelp', `<div class="ptitle">Intel · ${g.contract.targetName}</div>`, this.layer);
    const cols = h('div', 'icol2', '', box);
    const a = h('div', 'icol', '<h4>Opportunities</h4>', cols);
    for (const o of g.opps) {
      const done = o.steps.filter(s => s.done).length;
      const d = h('div', 'opp' + (o.found ? '' : ' unknown') + (g.tracked === o ? ' tracked' : ''), o.found ? `<b>${o.name}</b><span>${done}/${o.steps.length}</span>` : '<b>??? Undiscovered</b><span>eavesdrop · explore</span>', a);
      if (o.found) d.onclick = () => { g.tracked = o; g.updateObjective(); this.click(); this.toggleIntel(); this.toggleIntel(); };
    }
    const b = h('div', 'icol', '<h4>Challenges</h4>', cols);
    const owned = g.save.d.stars[g.missionId] || {};
    for (const c of g.challenges) h('div', 'chal' + (c.done || owned[c.id] ? ' done' : ''), `<span>${c.done || owned[c.id] ? '⭐' : '☆'}</span><b>${c.name}</b><i>${c.desc}</i>`, b);
    h('div', 'ptip', 'Click an opportunity to track it · Tab to close', box);
  }

  // ---------------------------------------------------------------- polaroid popup
  polaroid(img, cap) {
    this.pol.innerHTML = `<div class="pol"><img src="${img}"/><div>${cap}</div></div>`;
    this.pol.classList.remove('show'); void this.pol.offsetWidth; this.pol.classList.add('show');
    clearTimeout(this._pt); this._pt = setTimeout(() => this.pol.classList.remove('show'), 2800);
  }

  // ---------------------------------------------------------------- results
  results(r) {
    const g = this.g;
    this.layer.className = 'mlayer results';
    this.layer.innerHTML = '';
    const box = h('div', 'panel res', '', this.layer);
    h('div', 'rk', r.ki.accident ? 'CONTRACT COMPLETE · ACCIDENT' : 'CONTRACT COMPLETE', box);
    h('div', 'rt', r.ki.name, box);
    const photo = g.save.d.album[g.save.d.album.length - 1];
    const top = h('div', 'rtop', '', box);
    if (photo) h('div', 'pol tilt', `<img src="${photo.img}"/><div>${photo.cap}</div>`, top);
    const list = h('div', 'rlist', '', top);
    let delay = 0;
    for (const s of r.score) { const row = h('div', 'rrow', `<span>${s.k}</span><b class="${s.v < 0 ? 'neg' : ''}">${s.v < 0 ? '-' : '+'}${money(Math.abs(s.v))}</b>`, list); row.style.animationDelay = (delay += 0.12) + 's'; }
    const tot = h('div', 'rrow total', `<span>Total</span><b>${money(r.total)}</b>`, list); tot.style.animationDelay = (delay + 0.2) + 's';
    // xp / rank bar
    const xpw = h('div', 'xpwrap', '', box);
    const lvl = r.after.rank > r.before.rank;
    h('div', 'xplabel', `<span>${lvl ? '🎉 RANK UP! ' : ''}<b>${r.after.name}</b></span><span>+${r.xp} XP</span>`, xpw);
    const bar = h('div', 'xpbar', '<div class="xpf"></div>', xpw);
    const f = bar.querySelector('.xpf'); f.style.width = (lvl ? 0 : r.before.f * 100) + '%';
    setTimeout(() => { f.style.width = (r.after.f * 100) + '%'; }, 400 + delay * 1000);
    if (r.after.next) h('div', 'xpnext', `${r.after.toNext.toLocaleString()} XP to <b>${r.after.next}</b>`, xpw);
    // stars + collection
    const st = h('div', 'rstars', '', box);
    h('div', 'rst', `⭐ ${r.starsAfter} stars${r.starsAfter > r.starsBefore ? ` <em>+${r.starsAfter - r.starsBefore}</em>` : ''}`, st);
    h('div', 'rst', `🎭 Oopsies ${Object.keys(g.save.d.oopsies).length}/${OOPSIE_TOTAL}${r.newOopsie ? ' <em>NEW!</em>' : ''}`, st);
    const nextC = CONTRACTS.find(c => !g.save.unlocked(c));
    if (nextC) h('div', 'rst', `🔒 ${nextC.name}: ${Math.max(0, nextC.stars - r.starsAfter)} more ⭐`, st);
    // unlock news
    const unlocked = CONTRACTS.filter(c => c.stars > r.starsBefore && c.stars <= r.starsAfter);
    for (const c of unlocked) h('div', 'unlock', `🔓 New contract unlocked: <b>${c.name}</b>`, box);
    // optional rewarded double cash (never during gameplay)
    const btns = h('div', 'rbtns', '', box);
    const dbl = h('button', 'btn reward', `📺 Watch ad: double cash (+${money(r.total)})`, btns);
    dbl.onclick = async () => {
      this.click(); dbl.disabled = true;
      const ok = await SDK.ad('rewarded', { onStart: () => { audio.setAdPlaying(true); } });
      audio.setAdPlaying(false);
      if (ok) { g.save.d.cash += r.total; g.save.save(); dbl.textContent = '✔ Cash doubled!'; audio.play('cash'); }
      else { dbl.textContent = 'Ad unavailable right now'; }
    };
    const replay = h('button', 'btn', '↻ Replay', btns);
    replay.onclick = () => this._afterResults(() => g.loadMission(r.mission));
    const hq = h('button', 'btn primary big', 'Continue ▸', btns);
    hq.onclick = () => this._afterResults(() => g.goHQ());
    audio.play('cash', { delay: delay + 0.3 });
  }
  async _afterResults(fn) {
    this.click();
    // midgame ad at a natural break
    const g = this.g;
    if (g.save.d.plays > 1) { await SDK.ad('midgame', { onStart: () => audio.setAdPlaying(true) }); audio.setAdPlaying(false); }
    fn();
  }
  failed(reason) {
    const g = this.g;
    this.layer.className = 'mlayer results';
    this.layer.innerHTML = '';
    const box = h('div', 'panel res fail', '', this.layer);
    h('div', 'rk', 'CONTRACT FAILED', box);
    h('div', 'rt', reason === 'escaped' ? 'The target escaped!' : 'Mission failed', box);
    h('div', 'ptip', 'Tip: keep security low. Accidents never raise the alarm, but being seen does.', box);
    const btns = h('div', 'rbtns', '', box);
    const retry = h('button', 'btn primary big', '↻ Try again', btns); retry.onclick = () => this._afterResults(() => g.loadMission(g.missionId));
    const hq = h('button', 'btn', 'Hideout', btns); hq.onclick = () => this._afterResults(() => g.goHQ());
  }

  // ---------------------------------------------------------------- HQ
  showHQ() {
    const g = this.g;
    this._buildHQScene();
    this.layer.className = 'mlayer hq';
    this.layer.innerHTML = '';
    const d = g.save.d;
    const rp = rankProgress(d.xp);
    const top = h('div', 'hqtop', '', this.layer);
    h('div', 'logo', 'OOPSIE<br><span>ASSASSIN</span>', top);
    const stats = h('div', 'hqstats', '', top);
    h('div', 'chip', `💰 <b>${money(d.cash)}</b>`, stats);
    h('div', 'chip', `⭐ <b>${g.save.totalStars()}</b>`, stats);
    h('div', 'chip', `🎭 <b>${Object.keys(d.oopsies).length}/${OOPSIE_TOTAL}</b>`, stats);
    const rk = h('div', 'chip rank', `<span>${rp.name}</span><div class="mini"><div style="width:${rp.f * 100}%"></div></div>`, stats);
    rk.title = rp.next ? `${rp.toNext} XP to ${rp.next}` : 'Max rank';
    const nav = h('div', 'hqnav', '', this.layer);
    const tabs = [['contracts', '🎯 Contracts'], ['armory', '🧰 Armory'], ['wardrobe', '🎩 Wardrobe'], ['oopsies', '🎭 Oopsies'], ['album', '📸 Album'], ['settings', '⚙️ Settings']];
    this.panel = h('div', 'hqpanel', '', this.layer);
    for (const [id, label] of tabs) {
      const b = h('button', 'navb', label, nav);
      b.onclick = () => { this.click(); nav.querySelectorAll('.navb').forEach(x => x.classList.remove('on')); b.classList.add('on'); this['_tab_' + id](); };
      if (id === 'contracts') b.classList.add('on');
    }
    this._tab_contracts();
  }
  _tab_contracts() {
    const g = this.g, d = g.save.d, p = this.panel;
    p.innerHTML = '';
    h('div', 'ptitle', 'The Gilded Club', p);
    h('div', 'psub', 'Four tycoons rule the world\'s money. Topple them all, one "accident" at a time.', p);
    const board = h('div', 'board', '', p);
    const totalStars = g.save.totalStars();
    for (const c of CONTRACTS) {
      const unlocked = g.save.unlocked(c) && !!g.missions()[c.id];
      const done = !!d.done[c.id];
      const card = h('div', 'tcard' + (unlocked ? '' : ' locked') + (done ? ' done' : ''), '', board);
      const img = h('div', 'tphoto', '', card);
      const port = g.portrait(c.target);
      img.innerHTML = `<img src="${port.url}"/>` + (done ? '<div class="xmark">✕</div>' : '');
      h('div', 'tname', c.targetName, card);
      h('div', 'tplace', c.name + ' · ' + c.place, card);
      const ms = g.save.missionStars(c.id);
      h('div', 'tstars', `⭐ ${ms} · best ${money(d.best[c.id] || 0)}`, card);
      if (!g.missions()[c.id]) h('div', 'tlock', '🚧 Coming soon', card);
      else if (!unlocked) h('div', 'tlock', `🔒 Need ${c.stars} ⭐ (you have ${totalStars})`, card);
      else { const b = h('button', 'btn primary', done ? 'Play again' : 'Start contract', card); b.onclick = () => { this.click(); this._briefing(c); }; }
      card.title = c.blurb;
    }
    const allDone = CONTRACTS.every(c => d.done[c.id]);
    h('div', 'goal', allDone ? '👑 The Gilded Club has fallen. Now collect every Oopsie to earn <b>The Golden Oopsie</b> suit!' : `🏆 Long-term goal: topple all ${CONTRACTS.length} members · collect all ${OOPSIE_TOTAL} Oopsies · become a <b>${RANKS[RANKS.length - 1].name}</b>`, p);
  }
  _briefing(c) {
    const g = this.g, d = g.save.d, p = this.panel;
    p.innerHTML = '';
    h('div', 'ptitle', c.targetName, p);
    const row = h('div', 'brief', '', p);
    h('div', 'tphoto big', `<img src="${g.portrait(c.target).url}"/>`, row);
    const info = h('div', 'binfo', `<p>${c.blurb}</p><p class="psub">📍 ${c.place} · 💰 ${money(c.pay)} base pay</p>`, row);
    const lo = h('div', 'loadout', '<h4>Loadout</h4>', info);
    const slots = LOADOUT_SLOTS(g.save.rank);
    const owned = ARMORY.filter(a => d.owned[a.id]);
    d.loadout = d.loadout.filter(k => d.owned[k]).slice(0, slots);
    const render = () => {
      lo.innerHTML = `<h4>Loadout (${d.loadout.length}/${slots})</h4>`;
      const wrap = h('div', 'items', '', lo);
      for (const a of owned) {
        const on = d.loadout.includes(a.id);
        const it = h('div', 'item' + (on ? ' on' : ''), `<span class="ic">${ITEMS[a.id].icon}</span><b>${ITEMS[a.id].name}</b>${ITEMS[a.id].illegal ? '<i>illegal</i>' : ''}`, wrap);
        it.title = ITEMS[a.id].desc || '';
        it.onclick = () => { this.click(); if (on) d.loadout.splice(d.loadout.indexOf(a.id), 1); else if (d.loadout.length < slots) d.loadout.push(a.id); else audio.play('buzzer', { vol: 0.3 }); g.save.save(); render(); };
      }
      h('div', 'psub', 'Illegal items get confiscated at metal detectors. Sneak them in, or find tools on site.', lo);
    };
    render();
    const btns = h('div', 'rbtns', '', p);
    const back = h('button', 'btn', '◂ Back', btns); back.onclick = () => { this.click(); this._tab_contracts(); };
    const go = h('button', 'btn primary big', 'Go! ▸', btns);
    go.onclick = async () => { this.click(); go.disabled = true; this._disposeHQ(); await g.startContract(c.id); };
  }
  _tab_armory() {
    const g = this.g, d = g.save.d, p = this.panel, rank = g.save.rank;
    p.innerHTML = '';
    h('div', 'ptitle', 'Armory', p);
    h('div', 'psub', `Loadout slots: ${LOADOUT_SLOTS(rank)} (more at higher ranks)`, p);
    const grid = h('div', 'shop', '', p);
    for (const a of ARMORY) {
      const def = ITEMS[a.id]; const own = !!d.owned[a.id];
      const c = h('div', 'sitem' + (own ? ' own' : ''), `<div class="sic">${def.icon}</div><b>${def.name}</b><p>${def.desc || ''}</p>`, grid);
      if (own) h('div', 'sown', '✔ Owned', c);
      else if (rank < a.rank) h('div', 'slock', `🔒 Rank: ${RANKS[a.rank].name}`, c);
      else {
        const b = h('button', 'btn primary', 'Buy ' + money(a.price), c);
        b.disabled = d.cash < a.price;
        b.onclick = () => { if (d.cash < a.price) return; d.cash -= a.price; d.owned[a.id] = true; if (d.loadout.length < LOADOUT_SLOTS(rank)) d.loadout.push(a.id); g.save.save(); audio.play('cash'); this.showHQ(); this._tabSwitch('armory'); };
      }
    }
  }
  _tab_wardrobe() {
    const g = this.g, d = g.save.d, p = this.panel, rank = g.save.rank;
    p.innerHTML = '';
    h('div', 'ptitle', 'Wardrobe', p);
    const grid = h('div', 'shop', '', p);
    const allDone = CONTRACTS.every(c => d.done[c.id]);
    for (const o of OUTFITS) {
      const own = !!d.ownedOutfits[o.id] || (o.id === 'golden' && allDone && rank >= o.rank);
      const sw = `<div class="swatch" style="background:linear-gradient(135deg, ${o.palette.cloth1 || '#d6a13f'} 50%, ${o.palette.cloth2 || '#1d6b74'} 50%)"></div>`;
      const c = h('div', 'sitem' + (d.outfit === o.id ? ' on' : ''), `${sw}<b>${o.name}</b>`, grid);
      if (own) { const b = h('button', 'btn' + (d.outfit === o.id ? ' primary' : ''), d.outfit === o.id ? 'Wearing' : 'Wear', c); b.onclick = () => { d.ownedOutfits[o.id] = true; d.outfit = o.id; g.save.save(); this.click(); this._refreshAgent(); this._tab_wardrobe(); }; }
      else if (o.special) h('div', 'slock', '🔒 ' + o.special, c);
      else if (rank < o.rank) h('div', 'slock', `🔒 Rank: ${RANKS[o.rank].name}`, c);
      else { const b = h('button', 'btn primary', 'Buy ' + money(o.price), c); b.disabled = d.cash < o.price; b.onclick = () => { d.cash -= o.price; d.ownedOutfits[o.id] = true; d.outfit = o.id; g.save.save(); audio.play('cash'); this._refreshAgent(); this.showHQ(); this._tabSwitch('wardrobe'); }; }
    }
    h('div', 'psub', 'Hats', p);
    const grid2 = h('div', 'shop', '', p);
    for (const o of HATS) {
      const own = !!d.ownedHats[o.id] || (o.id === 'crown' && d.done.tower);
      const c = h('div', 'sitem' + (d.hat === o.id ? ' on' : ''), `<div class="sic">${HAT_ICON[o.id] || '🎩'}</div><b>${o.name}</b>`, grid2);
      if (own) { const b = h('button', 'btn' + (d.hat === o.id ? ' primary' : ''), d.hat === o.id ? 'Wearing' : 'Wear', c); b.onclick = () => { d.ownedHats[o.id] = true; d.hat = o.id; g.save.save(); this.click(); this._refreshAgent(); this._tab_wardrobe(); }; }
      else if (o.special) h('div', 'slock', '🔒 ' + o.special, c);
      else if (rank < o.rank) h('div', 'slock', `🔒 Rank: ${RANKS[o.rank].name}`, c);
      else { const b = h('button', 'btn primary', 'Buy ' + money(o.price), c); b.disabled = d.cash < o.price; b.onclick = () => { d.cash -= o.price; d.ownedHats[o.id] = true; d.hat = o.id; g.save.save(); audio.play('cash'); this._refreshAgent(); this.showHQ(); this._tabSwitch('wardrobe'); }; }
    }
  }
  _tab_oopsies() {
    const g = this.g, d = g.save.d, p = this.panel;
    p.innerHTML = '';
    h('div', 'ptitle', `Oopsie Collection · ${Object.keys(d.oopsies).length}/${OOPSIE_TOTAL}`, p);
    h('div', 'psub', 'Every unique accident you pull off is collected here. Can you find them all?', p);
    const grid = h('div', 'oops-grid', '', p);
    const all = g.allAccidents();
    for (const a of all) {
      const got = d.oopsies[a.id];
      h('div', 'oop' + (got ? ' got' : ''), got ? `<b>${a.name}</b><span>${a.mission}</span>` : `<b>???</b><span>${a.mission}</span>`, grid);
    }
    for (let i = all.length; i < OOPSIE_TOTAL; i++) h('div', 'oop', '<b>???</b><span>Coming soon</span>', grid);
    h('div', 'psub', 'Cats rescued: ' + (Object.keys(d.cats).map(k => CATS[k] ? CATS[k].name : k).join(', ') || 'none yet. Pet the cats you find on missions!'), p);
  }
  _tab_album() {
    const g = this.g, d = g.save.d, p = this.panel;
    p.innerHTML = '';
    h('div', 'ptitle', 'Album', p);
    if (!d.album.length) h('div', 'psub', 'Empty. Your accidents are photographed automatically, and the camera item takes selfies.', p);
    const grid = h('div', 'album', '', p);
    d.album.slice().reverse().forEach((a, i) => { const e = h('div', 'pol', `<img src="${a.img}"/><div>${a.cap}</div>`, grid); e.style.transform = `rotate(${((i * 37) % 9) - 4}deg)`; });
  }
  _tab_settings() {
    const p = this.panel; p.innerHTML = '';
    h('div', 'ptitle', 'Settings', p);
    this._settings(p);
    h('div', 'psub', 'Progress saves automatically.', p);
  }
  _tabSwitch(id) { const nav = this.layer.querySelector('.hqnav'); if (!nav) return; const idx = ['contracts', 'armory', 'wardrobe', 'oopsies', 'album', 'settings'].indexOf(id); const b = nav.children[idx]; if (b) b.click(); }

  // ---------------------------------------------------------------- HQ 3D backdrop
  _buildHQScene() {
    const g = this.g;
    this._disposeHQ();
    const scene = new THREE.Scene(); scene.environment = g.renderer.envMap;
    scene.background = new THREE.Color('#2a2430');
    scene.fog = new THREE.Fog('#2a2430', 12, 30);
    const env = ENVS.hq;
    const lights = buildLights(scene, env); lights.follow(new THREE.Vector3(0, 0, 0));
    lights.sun.position.set(3, 8, 6);
    const lamp = new THREE.PointLight('#ffcf8a', 6, 9, 2); lamp.position.set(-1.6, 2.4, 0.6); scene.add(lamp);
    // room
    const floor = P.M(new THREE.PlaneGeometry(14, 10), mat('tex', { tex: 'planks', rep: [4, 3] }), 0, 0, 0, { rx: -Math.PI / 2, cast: false }); scene.add(floor);
    const wallM = mat('tex', { tex: 'brick', rep: [4, 1.5], rough: 0.9 });
    scene.add(P.M(new THREE.PlaneGeometry(14, 4.5), wallM, 0, 2.25, -3.5, { cast: false }));
    scene.add(P.M(new THREE.PlaneGeometry(10, 4.5), wallM, -4.5, 2.25, 0, { ry: Math.PI / 2, cast: false }));
    // corkboard with the Gilded Club
    const board = new THREE.Group(); board.position.set(1.7, 1.9, -3.42); scene.add(board);
    board.add(P.M(P.rbox(3.4, 2.0, 0.08, 0.03), mat('paint', { color: '#b9875a', rough: 0.95 }), 0, 0, 0));
    board.add(P.M(P.rbox(3.6, 2.2, 0.05, 0.03), mat('darkwood'), 0, 0, -0.03));
    CONTRACTS.forEach((c, i) => {
      const t = g.portraitTexture(c.target);
      const ph = P.M(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), -1.2 + i * 0.8, 0.3 - (i % 2) * 0.25, 0.06, { rz: ((i * 7) % 5 - 2) * 0.04, cast: false });
      board.add(ph);
      board.add(P.M(new THREE.SphereGeometry(0.03, 8, 6), mat('red'), -1.2 + i * 0.8, 0.66 - (i % 2) * 0.25, 0.08));
      if (g.save.d.done[c.id]) board.add(P.M(new THREE.PlaneGeometry(0.5, 0.06), mat('emissive', { color: '#ff3b3b', i: 1.2 }), -1.2 + i * 0.8, 0.3 - (i % 2) * 0.25, 0.08, { rz: 0.7, cast: false }), P.M(new THREE.PlaneGeometry(0.5, 0.06), mat('emissive', { color: '#ff3b3b', i: 1.2 }), -1.2 + i * 0.8, 0.3 - (i % 2) * 0.25, 0.081, { rz: -0.7, cast: false }));
    });
    const yarn = new THREE.CatmullRomCurve3(CONTRACTS.map((c, i) => new THREE.Vector3(-1.2 + i * 0.8, 0.66 - (i % 2) * 0.25, 0.09)));
    board.add(P.M(new THREE.TubeGeometry(yarn, 40, 0.008, 5), mat('red'), 0, 0, 0, { cast: false }));
    // furniture
    const desk = P.table(1.8, 0.9, 0.78, 'darkwood'); desk.position.set(-2.2, 0, -1.6); scene.add(desk);
    const dl = P.lamp({ base: 'brass', shade: '#2f6b5a' }); dl.position.set(-2.8, 0.78, -1.8); scene.add(dl);
    const sofa = P.sculptProp('sofa', { cloth1: '#7a3a3a', cloth2: '#d6a13f' }); sofa.position.set(2.2, 0, 0.6); sofa.rotation.y = -0.4; scene.add(sofa);
    const plant = P.plant(1.3); plant.position.set(-3.6, 0, -2.8); scene.add(plant);
    const shelf = P.shelf(1.6, 2.2, 0.4, 'darkwood', { seed: 21 }); shelf.position.set(-4.25, 0, 1.2); shelf.rotation.y = Math.PI / 2; scene.add(shelf);
    const rug = P.rug(4, 3, 'rug'); rug.position.set(0.3, 0.012, 0.2); scene.add(rug);
    const tro = P.sculptProp('trophy'); tro.position.set(-1.8, 0.78, -1.5); scene.add(tro);
    // the agent
    const d = g.save.d;
    const outfit = OUTFITS.find(o => o.id === d.outfit) || OUTFITS[0];
    const ag = new Character('agent', { palette: outfit.palette, hat: d.hat === 'none' ? 'none' : d.hat });
    ag.root.position.set(0.1, 0, 0.4); ag.root.rotation.y = 0.25; scene.add(ag.root);
    this.hqAgent = ag;
    // rescued cats lounge around
    const catSpots = [[2.0, 0.42, 0.75, -0.4, 'loaf'], [-0.9, 0, 1.4, 0.8, 'sit'], [-2.4, 0.78, -1.4, 0.3, 'sleep']];
    this.hqCats = [];
    Object.keys(d.cats).forEach((k, i) => { if (!catSpots[i]) return; const c = new Cat(k); const s = catSpots[i]; c.root.position.set(s[0], s[1], s[2]); c.root.rotation.y = s[3]; c.play(s[4]); scene.add(c.root); this.hqCats.push(c); });
    const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
    cam.position.set(0.3, 1.55, 4.4); cam.lookAt(1.6, 1.25, 0);
    this.hq = { scene, cam, t: 0 };
    g.renderer.setScene(scene, cam);
    g.vmScene.visible = false;
    g.renderer.renderer.toneMappingExposure = env.exposure;
    const gr = g.renderer.grade; gr.uTint.value.set(...env.tint); gr.uSat.value = env.sat; gr.uRed.value = 0; gr.uSnoop.value = 0;
    g.renderer.resize();
  }
  _refreshAgent() { if (this.hq) this._buildHQScene(); }
  _disposeHQ() { this.hq = null; }
  updateHQ(dt) {
    if (!this.hq) return;
    const hq = this.hq; hq.t += dt;
    hq.cam.position.x = 0.3 + Math.sin(hq.t * 0.15) * 0.3; hq.cam.position.y = 1.55 + Math.sin(hq.t * 0.2) * 0.06;
    hq.cam.lookAt(1.6, 1.25, 0);
    if (this.hqAgent) {
      const a = this.hqAgent;
      if (!a._next || hq.t > a._next) { a._next = hq.t + 5 + Math.random() * 5; const acts = ['thumbsup', 'wave', null, 'shrug', null]; const act = acts[Math.floor(Math.random() * acts.length)]; if (act) { a.play(act); setTimeout(() => a.stop(), 1800); } }
      a.lookAtPoint = hq.cam.position;
      a.update(dt, hq.cam.position);
    }
    for (const c of this.hqCats) c.update(dt);
  }
}
