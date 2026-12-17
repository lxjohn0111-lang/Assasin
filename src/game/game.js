// Game: owns the scene, loop, mission runtime (opportunities, challenges,
// alarms, kill-cam, scoring) and hands off to the HQ / results screens.
import * as THREE from 'three';
import { Renderer } from '../engine/renderer.js';
import { Input } from '../engine/input.js';
import { audio } from '../engine/audio.js';
import { SDK } from '../engine/sdk.js';
import { Particles } from '../engine/particles.js';
import { HUD } from '../ui/hud.js';
import { Player, DISGUISES } from './player.js';
import { NPC, pick } from './npc.js';
import { Cat } from './cat.js';
import { Character } from './character.js';
import { ITEMS, itemModel } from './items.js';
import { ENVS, buildSky, buildLights } from '../world/env.js';
import { Save, CONTRACTS, rankProgress, OUTFITS } from './progress.js';
import { MISSIONS } from '../missions/index.js';
import { Menus } from '../ui/menus.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _wp = new THREE.Vector3(), _wp2 = new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Game {
  constructor(root) {
    this.rootEl = root;
    this.renderer = new Renderer(root);
    this.input = new Input(this.renderer.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.05, 900);
    this.camera.layers.enable(0);
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(58, 16 / 9, 0.01, 10);
    const vl = new THREE.HemisphereLight('#fff4e0', '#5a4a40', 1.6); this.vmScene.add(vl);
    const vd = new THREE.DirectionalLight('#fff2dc', 2.2); vd.position.set(0.5, 1, 0.6); this.vmScene.add(vd);
    this.vmScene.environment = this.renderer.envMap;
    this.scene = new THREE.Scene();
    this.renderer.setup(this.scene, this.camera, this.vmScene, this.vmCamera);
    this.particles = new Particles(this.scene);
    this.hud = new HUD(this, root);
    this.save = new Save();
    this.menus = new Menus(this, root);
    this.time = 0; this.timeScale = 1; this.paused = false; this.mode = 'none';
    this.npcs = []; this.cats = []; this.pickups = []; this.timers = [];
    this.snoop = 0; this.security = 0;
    this.fovBase = 72;
    this.mobile = false;
    this._last = performance.now();
    this.input.onLockChange = (locked) => {
      if (this.mode === 'mission' && !locked && !this.mobile && !this.killcam && !this.ending) this.pause(true);
    };
    this.input.onLockFail = () => { if (this.mode === 'mission' && !this.mobile) this.hud.hint('Drag with the mouse to look around · click to act', 7); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'mission' && !this.paused) this.pause(true); });
  }

  // ---------------------------------------------------------------- loop
  start() { const loop = (t) => { requestAnimationFrame(loop); this.frame(t); }; requestAnimationFrame(loop); }
  frame(now) {
    let dt = (now - this._last) / 1000; this._last = now;
    dt = Math.min(dt, 1 / 20);
    this.fpsAcc = (this.fpsAcc || 0) * 0.95 + dt * 0.05;
    if (this.mode === 'mission') this.updateMission(dt);
    else if (this.mode === 'hq') this.menus.updateHQ(dt);
    this.renderer.render(dt);
    this.input.endFrame();
    this._autoQuality(dt);
  }
  _autoQuality(dt) {
    if (this.save.d.settings.quality !== 'auto') return;
    this._qT = (this._qT || 0) + dt;
    if (this._qT < 4) return;
    this._qT = 0;
    const fps = 1 / (this.fpsAcc || 0.016);
    const q = this.renderer.quality;
    if (fps < 38 && q === 'high') this.renderer.setQuality('medium');
    else if (fps < 30 && q === 'medium') this.renderer.setQuality('low');
    else if (fps > 58 && q === 'medium' && !this._qDowned) this.renderer.setQuality('high');
    if (fps < 38) this._qDowned = true;
  }

  // ---------------------------------------------------------------- mission setup
  async loadMission(id, o = {}) {
    this.clearWorld();
    this.mode = 'loading';
    const def = MISSIONS[id];
    this.missionDef = def; this.missionId = id;
    this.contract = CONTRACTS.find(c => c.id === id);
    const env = ENVS[def.env || 'day'];
    this.env = env;
    this.scene = new THREE.Scene();
    this.scene.environment = this.renderer.envMap; this.scene.environmentIntensity = env.envI ?? 0.45;
    this.scene.fog = new THREE.Fog(env.fog, env.fogD[0], env.fogD[1]);
    this.scene.add(buildSky(env));
    this.lights = buildLights(this.scene, env);
    this.renderer.setScene(this.scene, this.camera);
    this.renderer.renderer.toneMappingExposure = env.exposure;
    const gr = this.renderer.grade; gr.uTint.value.set(...env.tint); gr.uSat.value = env.sat; gr.uRed.value = 0; gr.uSnoop.value = 0; gr.uFlash.value = 0;
    this.particles.setScene(this.scene);
    this.npcs = []; this.cats = []; this.pickups = []; this.timers = []; this.spots = {};
    this.security = 0; this.alarms = 0; this.spotted = false; this.bodiesFound = 0; this.kos = 0; this.collateral = 0; this.confiscated = 0;
    this.targets = []; this.targetDown = false; this.ending = false; this.killcam = null; this.result = null;
    this.missionT = 0; this.usedDisguises = new Set(['agent']); this.oppsDone = new Set(); this.events = [];
    this.waterLevelAt = null; this.stepSound = 'step'; this._waterMats = null; this.fx = [];
    this.player = new Player(this, { outfit: { palette: (OUTFITS.find(x => x.id === this.save.d.outfit) || OUTFITS[0]).palette, hat: this.save.d.hat } });
    this.player.sens = this.save.d.settings.sens; this.input.invertY = this.save.d.settings.invert; this.fovBase = this.save.d.settings.fov || 72;
    // mission content
    this.M = def.build(this, o);
    const L = this.level = this.M.level;
    this.scene.add(L.root);
    L.finalize();
    if (!L.nav) L.buildNav();
    this.player.pos.copy(this.M.spawn.pos); this.player.yaw = this.M.spawn.yaw || 0;
    // loadout
    for (const k of this.save.d.loadout) if (ITEMS[k] && this.save.d.owned[k]) this.player.give(k, k === 'coin' ? 3 : 1);
    this.player.select(0);
    this.hud.reset(); this.hud.show(true);
    this.hud.inventory(this.player);
    this.opps = this.M.opportunities || [];
    this.challenges = this.M.challenges || [];
    this.tracked = null;
    this.updateObjective();
    this.mode = 'mission'; this.paused = false;
    this.menus.hideAll();
    audio.startMusic(def.music || 'mission');
    audio.setIntensity(0);
    SDK.gameplayStart();
    this.save.d.plays++;
    if (this.mobile) { this.input.enableTouch(this.rootEl); this.input.setTouchVisible(true); }
    else { this.input.wantLock = true; }
    // intro card
    this.hud.card(`<div class="c-kicker">🎯 TARGET</div><div class="c-title">${this.contract.targetName}</div><div class="c-sub">Make it look like an accident</div><div class="c-go">${this.mobile ? 'Tap to start' : 'Click to start'}</div>`, 'intro', 5);
    if (this.save.d.tutorial && id === 'manor') this._tutorial();
    this.M.start && this.M.start(this);
    for (const t of this.targets) this.hud.targetTag(t, t.name); // targets exist now
    this.updateObjective();
  }
  clearWorld() {
    if (this.player) { this.player.vm.removeFromParent(); this.player.char.root.removeFromParent(); }
    this.vmScene.children.filter(c => c.type === 'Group').forEach(c => this.vmScene.remove(c));
    for (const n of this.npcs || []) n.root.removeFromParent();
    this.level && this.level.root.removeFromParent();
    this.level = null; this.player = null; this.npcs = []; this.cats = [];
    this.hud.reset(); this.hud.targetTag(null);
  }
  _tutorial() {
    const steps = this.mobile
      ? ['Left stick: move · right side: look', '<b>E</b> interact · <b>USE</b> item', '👂 Listen to people for ideas · hold <b>👁</b> to snoop']
      : ['<b>WASD</b> move · <b>Shift</b> run · <b>C</b> sneak', '<b>E</b> interact · <b>Click</b> use item', '👂 Listen to people for ideas · hold <b>R</b> to snoop'];
    steps.forEach((s, i) => this.after(6 + i * 7, () => this.hud.hint(s, 6.5)));
    this.after(28, () => { this.save.d.tutorial = false; });
  }

  missions() { return MISSIONS; }
  allAccidents() { const out = []; for (const [id, m] of Object.entries(MISSIONS)) for (const a of m.oopsies || []) out.push({ ...a, mission: m.name || id }); return out; }
  async startContract(id) {
    SDK.loadingStart();
    this.menus.hideAll();
    this.menus.layer.className = 'mlayer loading'; this.menus.layer.innerHTML = '<div class="loadcard"><div class="spinner"></div>Briefing...</div>';
    await new Promise(r => setTimeout(r, 30));
    await this.loadMission(id);
    SDK.loadingStop();
    this.input.requestLock();
  }

  // ---------------------------------------------------------------- portraits (rendered from the real sculpted cast)
  portrait(key, w = 200, h = 250, o = {}) {
    this._portraits = this._portraits || {};
    const ck = key + (o.expr || '');
    if (this._portraits[ck]) return this._portraits[ck];
    const r = this.renderer.renderer;
    const scene = new THREE.Scene(); scene.environment = this.renderer.envMap;
    scene.background = new THREE.Color(o.bg || '#e9dcc0');
    scene.add(new THREE.HemisphereLight('#fff6e8', '#7a6a5a', 1.4));
    const dl = new THREE.DirectionalLight('#fff1dc', 2.4); dl.position.set(1, 2, 3); scene.add(dl);
    const ch = new Character(key); scene.add(ch.root);
    if (o.expr) ch.setExpression(o.expr, 99);
    for (let i = 0; i < 30; i++) ch.update(0.033);
    ch.root.updateMatrixWorld(true);
    const hp = ch.headFrame.getWorldPosition(new THREE.Vector3()); hp.y += 0.2;
    const cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 20); cam.position.set(hp.x + 0.25, hp.y + 0.08, hp.z + 1.75); cam.lookAt(hp.x, hp.y - 0.04, hp.z);
    const prev = new THREE.Vector2(); r.getSize(prev); const pr = r.getPixelRatio();
    r.setPixelRatio(1); r.setSize(w, h, false);
    r.setRenderTarget(null); r.render(scene, cam);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(r.domElement, 0, 0, w, h);
    r.setPixelRatio(pr); r.setSize(prev.x, prev.y, false); this.renderer.resize();
    const res = { canvas: c, url: c.toDataURL('image/jpeg', 0.85) };
    this._portraits[ck] = res;
    return res;
  }
  portraitTexture(key) { const p = this.portrait(key); const t = new THREE.CanvasTexture(p.canvas); t.colorSpace = THREE.SRGBColorSpace; return t; }

  // ---------------------------------------------------------------- API used by missions
  spot(name) { if (!name) return null; if (name.isVector3) return name; const s = this.spots[name] || (this.level && this.level.spots[name]); return s || null; }
  addSpot(name, x, z, y) { const v = new THREE.Vector3(x, y ?? 0, z); this.spots[name] = v; return v; }
  addNPC(key, o = {}) { const n = new NPC(this, key, o); this.npcs.push(n); if (n.role === 'target') this.targets.push(n); return n; }
  npcByKey(k) { return this.npcs.find(n => n.key === k || n.o.id === k); }
  addCat(key, pos, o = {}) {
    const c = new Cat(key); c.root.position.copy(pos); c.home = pos.clone(); c.found = false; c.state = 'idle'; c.stT = 0; c.o = o;
    this.scene.add(c.root); this.cats.push(c);
    this.level.addInteract({ pos: () => _v2.copy(c.root.position).setY(c.root.position.y + 0.3), radius: 1.8, label: () => 'Pet ' + c.name, action: () => this.petCat(c) });
    return c;
  }
  after(t, fn) { this.timers.push({ t: this.missionT + t, fn }); }
  every(t, fn) { const T = { t: this.missionT + t, fn: () => { fn(); T.t = this.missionT + t; this.timers.push(T); } }; this.timers.push(T); }
  spawnPickup(kind, pos, vel, o = {}) {
    const m = itemModel(kind);
    m.position.copy(pos); this.scene.add(m);
    const pk = { kind, m, vel: vel ? vel.clone() : new THREE.Vector3(), rest: !vel, spin: Math.random() * 6, o };
    pk.it = this.level.addInteract({ pos: () => m.position, radius: 1.8, label: () => 'Pick up ' + ITEMS[kind].name, action: (p) => { p.give(kind, o.count || (kind === 'coin' ? 2 : 1)); audio.play('pickup'); this.removePickup(pk); o.onPick && o.onPick(p); } });
    if (o.marker !== false) pk.marker = this.hud.marker(m, ITEMS[kind].icon, 'item');
    this.pickups.push(pk);
    return pk;
  }
  removePickup(pk) { pk.m.removeFromParent(); this.level.removeInteract(pk.it); if (pk.marker) this.hud.removeMarker(pk.marker); const i = this.pickups.indexOf(pk); if (i >= 0) this.pickups.splice(i, 1); }
  noise(pos, radius, kind = 'noise') { for (const n of this.npcs) n.hear(pos, kind, radius); }
  disguiseLabel(d) { return DISGUISES[d] ? DISGUISES[d].label : d; }

  // opportunities
  opp(id) { return this.opps.find(o => o.id === id); }
  discover(id, quiet = false) {
    const o = this.opp(id); if (!o || o.found) return;
    o.found = true; this.tracked = o;
    if (!quiet) { this.hud.toast('💡 <b>' + o.name + '</b>', 'opp', 3.5); audio.play('chime'); }
    this.updateObjective(); this._autoSteps();
  }
  step(id, i) {
    const o = this.opp(id); if (!o) return;
    if (!o.found) this.discover(id, true);
    if (o.steps[i].done) return;
    o.steps[i].done = true; this.tracked = o;
    if (o.steps.every(s => s.done) || i === o.steps.length - 1) { this.hud.toast('✔ ' + o.steps[i].text, 'good'); }
    else this.hud.toast('✔ ' + o.steps[i].text, 'good');
    audio.play('step_done');
    this.updateObjective(); this._autoSteps();
  }
  challenge(id) {
    const c = this.challenges.find(x => x.id === id); if (!c || c.done) return;
    c.done = true; c.new = !(this.save.d.stars[this.missionId] || {})[id];
    if (c.new) { this.hud.toast('⭐ Challenge: <b>' + c.name + '</b>', 'star', 3.5); audio.play('star'); }
  }
  // one glance: target, and the single next thing to do (with progress dots)
  updateObjective() {
    const t = this.targets[0], o = this.tracked;
    const d = { title: this.contract ? this.contract.name : '', target: t ? t.name : '' };
    if (this.targetDown) d.next = { icon: this.M.exitIcon || '🚐', text: this.M.exitText || 'Escape! Get back to the van', go: true };
    else if (o) { const s = o.steps.find(x => !x.done) || o.steps[o.steps.length - 1]; d.opp = o.name; d.dots = o.steps.map(x => x.done); d.next = { text: s.text }; }
    else d.idle = true;
    this.hud.objective(d);
    this._statusDirty = true;
  }
  // where to head next: the tracked opportunity's current step, or the exit once the target is down
  waypoint() {
    if (this.targetDown) return this.M.exit ? { pos: _wp.copy(this.M.exit).setY(this.M.exit.y + 1.6), icon: this.M.exitIcon || '🚐' } : null;
    const o = this.tracked; if (!o) return null;
    const s = o.steps.find(x => !x.done); if (!s || !s.at) return null;
    const at = s.at;
    if (Array.isArray(at)) return { pos: _wp.set(at[0], at[1] + 0.5, at[2]), icon: '✋' };
    const [k, v] = at.split(':'), pp = this.player.pos;
    if (k === 'target') { const t = this.targets[0]; return t && !t.isDown && !t.hidden ? { pos: t.headPos(_wp).setY(t.headPos(_wp2).y + 0.9), icon: '🎯', target: true } : null; }
    if (k === 'item') { let best = null, bd = 1e9; for (const pk of this.pickups) if (pk.kind === v) { const dd = pk.m.position.distanceToSquared(pp); if (dd < bd) { bd = dd; best = pk; } } return best ? { pos: _wp.copy(best.m.position).setY(best.m.position.y + 0.5), icon: ITEMS[v].icon } : null; }
    if (k === 'outfit') { let best = null, bd = 1e9; for (const it of this.level.interactables) if (it.outfit === v && it.enabled !== false) { const ip = typeof it.pos === 'function' ? it.pos() : it.pos; const dd = ip.distanceToSquared(pp); if (dd < bd) { bd = dd; best = ip; } } return best ? { pos: _wp.copy(best).setY(best.y + 0.6), icon: '👔' } : null; }
    if (k === 'spot') { const sp = this.level.spots[v]; return sp ? { pos: _wp.copy(sp).setY(sp.y + 2.2), icon: '👂' } : null; }
    return null;
  }
  // tick off "find X" / "get an outfit" steps the player has already covered
  _autoSteps() {
    const o = this.tracked; if (!o || this.targetDown) return;
    o.steps.forEach((s, i) => {
      if (s.done || typeof s.at !== 'string') return;
      const [k, v] = s.at.split(':');
      if ((k === 'item' && this.player.has(v)) || (k === 'outfit' && this.player.disguise === v)) this.step(o.id, i);
    });
  }

  // ---------------------------------------------------------------- perception rules
  offenseFor(npc, d) {
    const p = this.player;
    if (p.hostile >= 3) return 3;
    if (p.hostile >= 2) return 2.5;
    let o = 0;
    const z = this.level.zoneAt(p.pos);
    const zoneBad = z && z.allowed && !z.allowed.includes(p.disguise);
    if (zoneBad) o = Math.max(o, npc.role === 'guard' ? 1.2 : (npc.role === 'staff' || npc.role === 'worker' ? 0.9 : 0.35));
    if (p.holdingIllegal() && p.tpBlend < 0.5) o = Math.max(o, npc.role === 'guard' ? 1.4 : 0.8);
    if (p.crouching && npc.role === 'guard' && d < 7) o = Math.max(o, 0.35);
    if (p.sprinting && npc.role === 'guard' && d < 6) o = Math.max(o, 0.25);
    if (p.pos.y > 1.6 && !(z && z.high)) o = Math.max(o, npc.role === 'guard' ? 0.6 : 0.2); // climbing on furniture
    if (p.disguise !== 'agent' && npc.disguise === p.disguise && d < 3 && npc.role !== 'guest') o = Math.max(o, 0.3); // colleagues might notice
    return o;
  }
  raiseAlarm(npc, pos, kind, body) {
    if (kind === 'body' && body && !body._found) { body._found = true; this.bodiesFound++; }
    if (kind === 'spotted') { this.spotted = true; }
    const before = this.security;
    if (kind === 'spotted' || kind === 'body') { this.alarms++; this.security = Math.min(3, this.security + (kind === 'spotted' ? 1 : 0.5)); }
    if (kind === 'woke') this.security = Math.min(3, this.security + 0.34);
    this.alertT = 12;
    // guards converge
    for (const g of this.npcs) {
      if (g.role !== 'guard' || g.isDown || g.hidden || g === npc) continue;
      const d = g.pos.distanceTo(pos);
      if (d < 28 && g.state !== 'chase') {
        if (kind === 'spotted' && d < 14) { g.setState('chase'); g.lastSeen.copy(pos); }
        else { g.setState('investigate'); g.interest = pos.clone(); g.goTo(pos, g.R.run * 0.8); }
      }
    }
    if (Math.floor(this.security) > Math.floor(before)) {
      this.hud.toast('Security level ' + Math.floor(this.security) + '/3' + (this.security >= 3 ? ' · the target is fleeing!' : ''), 'bad');
      audio.play('alarm', { vol: 0.5 });
      if (this.security >= 3) for (const t of this.targets) if (!t.isDown) { t.setState('flee'); t.fleeT = 0; }
    }
    this._statusDirty = true;
  }
  reportSuspicious(npc, pos) { /* civilians mention it to nearby guards */
    for (const g of this.npcs) if (g.role === 'guard' && !g.isDown && g.pos.distanceTo(npc.pos) < 10 && g.state === 'routine') { g.setState('investigate'); g.interest = pos; g.goTo(pos, g.R.speed * 1.4); break; }
  }
  busted(guard) {
    if (this.player.frozen || this.ending) return;
    const p = this.player;
    p.frozen = true; if (p.carrying) p.dropBody();
    this.hud.stamp('BUSTED!', 'bad', 2.2); audio.play('buzzer'); audio.play('crash', { vol: 0.4 });
    this.renderer.grade.uFlash.value = 0.5; this.renderer.grade.uFlashCol.value.set(1, 0.2, 0.15);
    guard.char.play('point'); guard.say(pick(['Gotcha! Out you go!', 'Nice try, sunshine.', 'Escorting you OFF the premises!']));
    this.bustedCount = (this.bustedCount || 0) + 1;
    this.after(2.2, () => {
      // thrown out at the entrance; illegal items confiscated, disguise lost
      p.pos.copy(this.M.spawn.pos); p.yaw = this.M.spawn.yaw || 0; p.vel.set(0, 0, 0);
      for (const k of [...p.inv]) if (ITEMS[k] && ITEMS[k].illegal) p.take(k);
      p.setDisguise('agent'); p.frozen = false;
      for (const n of this.npcs) if (n.state === 'chase' || n.state === 'confront' || n.state === 'investigate') { n.setState('routine'); n.susp = 0; n.warned = false; }
      this.hud.toast('Thrown out! Illegal items confiscated.', 'bad', 3.5);
      this.security = Math.min(3, this.security + 0.5); this._statusDirty = true;
    });
  }

  // ---------------------------------------------------------------- items
  onItemUse(p, kind, use) {
    const def = ITEMS[use.item] || ITEMS.hands;
    const cam = this.camera; const fwd = _v.set(0, 0, -1).applyQuaternion(cam.quaternion).clone();
    const victim = (range, cone = 0.6) => {
      let best = null, bd = 1e9;
      for (const n of this.npcs) {
        if (n.hidden || n.dead || n.carried) continue;
        const bp = n.isDown ? n.bodyPos() : _v2.set(n.pos.x, n.pos.y + 1.0, n.pos.z).clone();
        const d = bp.distanceTo(cam.position); if (d > range) continue;
        const dir = bp.clone().sub(cam.position).normalize();
        if (dir.dot(fwd) < cone || !this.level.los(cam.position, bp)) continue;
        if (d < bd) { bd = d; best = n; }
      }
      return best;
    };
    const k = def.kind;
    if (k === 'push') {
      const n = victim(1.8, 0.55);
      if (n && !n.isDown) {
        const imp = fwd.clone().setY(0).normalize().multiplyScalar(4.2).setY(1.2);
        p.markHostile(2, 1.2);
        audio.play('whack', { vol: 0.5 });
        if (this.M.onShove && this.M.onShove(n, imp)) return;
        n.knockout(imp, { dur: 3, spin: 1 });
        n.shoved = true;
        this.noise(n.pos, 6, 'noise');
      }
    } else if (k === 'melee' || k === 'taser') {
      const n = victim(k === 'taser' ? 2.4 : 2.0, 0.6);
      p.markHostile(2.5, 1.5);
      if (n && !n.isDown) {
        const hitp = n.headPos();
        if (k === 'taser') { audio.play('zap'); this.particles.sparks(hitp, 30); this.hud.flash('rgba(150,220,255,0.35)'); n.char.setExpression('shock', 2); this.renderer.grade.uFlash.value = 0.25; this.renderer.grade.uFlashCol.value.set(0.6, 0.85, 1); }
        else { audio.play(use.item === 'pan' ? 'bonk' : (use.item === 'fish' ? 'splash' : 'whack')); this.particles.stars(hitp, 10); }
        const lethal = n.role === 'target';
        n.knockout(fwd.clone().setY(0.3).multiplyScalar(k === 'taser' ? 1.5 : 3), { dur: 60, lethal, cause: 'sloppy' });
        this.kos++;
        this.noise(n.pos, 7, 'noise');
        if (n.role !== 'target') this.M.onKO && this.M.onKO(n, use.item);
      } else if (k === 'taser') { audio.play('spark'); this.particles.sparks(cam.position.clone().add(fwd.clone().multiplyScalar(0.8)), 8); }
    } else if (k === 'throw') {
      const start = cam.position.clone().add(fwd.clone().multiplyScalar(0.5));
      const vel = fwd.clone().multiplyScalar(11).add(new THREE.Vector3(0, 2.5, 0));
      const pk = this.spawnPickup(use.item, start, vel, { marker: false, count: 1 });
      pk.thrown = true;
      p.take(use.item);
      audio.play('whoosh', { vol: 0.4 });
    } else if (k === 'place') {
      const pos = p.pos.clone().add(fwd.clone().setY(0).normalize().multiplyScalar(0.9));
      pos.y = this.level.ground(pos.x, pos.z, p.pos.y + 0.5);
      this.placePeel(pos);
      p.take('peel');
    } else if (k === 'consume') {
      audio.play('munch'); this.particles.emit({ pos: cam.position.clone().add(fwd.clone().multiplyScalar(0.4)), n: 6, tile: 0, color: '#fff1a8', size: 0.05, speed: 1, life: 0.5, gravity: 4 });
      p.take('banana'); p.give('peel');
      this.hud.toast('Yum. Now place the peel somewhere slippery.', 'info');
    } else if (k === 'camera') {
      this.takePhoto(false);
    } else if (k === 'rifle') {
      audio.play('boom', { vol: 0.8 });
      this.noise(p.pos, 40, 'loud');
      p.markHostile(3, 2);
      const end = cam.position.clone().add(fwd.clone().multiplyScalar(120));
      const tHit = this.level.raycast(cam.position, end);
      let hitN = null, hd = 1e9;
      for (const n of this.npcs) {
        if (n.hidden || n.dead) continue;
        const c = n.isDown ? n.bodyPos() : _v2.set(n.pos.x, n.pos.y + 0.95, n.pos.z).clone();
        const toC = c.clone().sub(cam.position); const along = toC.dot(fwd);
        if (along < 0 || along > tHit * 120) continue;
        const perp = toC.clone().sub(fwd.clone().multiplyScalar(along)).length();
        const r = n.isDown ? 0.4 : 0.5;
        if (perp < r && along < hd) { hd = along; hitN = n; }
      }
      const hp = cam.position.clone().add(fwd.clone().multiplyScalar(hitN ? hd : tHit * 120));
      this.particles.puff(hp, 8, '#ffffff', 0.3);
      if (hitN) {
        const imp = fwd.clone().multiplyScalar(9).setY(2);
        if (hitN.role === 'target') hitN.kill('sniper', imp); else { hitN.knockout(imp, { dur: 70 }); this.collateral++; }
      } else {
        // a miss scares the target off
        for (const t of this.targets) if (!t.isDown && t.pos.distanceTo(hp) < 8) { t.setState('flee'); t.bark('SNIPER! I\'m out of here!', 2); this.security = 3; this._statusDirty = true; this.hud.toast('Missed! The target is fleeing!', 'bad'); }
      }
    }
    this.M.onItemUse && this.M.onItemUse(kind, use);
  }
  placePeel(pos) {
    const m = itemModel('peel'); m.position.copy(pos); m.rotation.y = Math.random() * 6; this.scene.add(m);
    const peel = { pos: pos.clone(), m, live: true };
    (this.peels || (this.peels = [])).push(peel);
    peel.it = this.level.addInteract({ pos: () => peel.pos, radius: 1.4, label: 'Pick up Banana Peel', action: (p) => { p.give('peel'); m.removeFromParent(); peel.live = false; this.level.removeInteract(peel.it); } });
    audio.play('squeak', { vol: 0.4 });
  }
  _updatePeels() {
    if (!this.peels) return;
    for (const pe of this.peels) {
      if (!pe.live) continue;
      for (const n of this.npcs) {
        if (n.isDown || n.hidden || !n.moving) continue;
        if (Math.abs(n.pos.x - pe.pos.x) < 0.38 && Math.abs(n.pos.z - pe.pos.z) < 0.38) {
          pe.live = false; pe.m.removeFromParent(); this.level.removeInteract(pe.it);
          audio.play('slip'); audio.play('slideUp', { delay: 0.05 });
          n.bark(pick(['WHOOOA—', 'Wh-whoops!', 'Bananaaaa!']), 1);
          const f = new THREE.Vector3(Math.sin(n.yaw), 0, Math.cos(n.yaw));
          const imp = f.multiplyScalar(2.5).setY(5.5);
          if (n.role === 'target') { n.slipped = true; n.fatalImpact = 6.5; this.M.onSlip && this.M.onSlip(n); n.knockout(imp, { dur: 8, spin: 0.5 }); }
          else { n.knockout(imp, { dur: 25, spin: 0.5 }); this.kos++; }
          this.challenge('peel_any');
          break;
        }
      }
    }
  }
  takePhoto(auto, caption) {
    // render a small polaroid from the current camera
    const r = this.renderer;
    r.render(0);
    const src = r.renderer.domElement;
    const c = document.createElement('canvas'); c.width = 192; c.height = 144;
    const g = c.getContext('2d');
    const sw = src.width, sh = src.height, s = Math.min(sw / 4, sh / 3);
    g.drawImage(src, (sw - s * 4) / 2, (sh - s * 3) / 2, s * 4, s * 3, 0, 0, 192, 144);
    const data = c.toDataURL('image/jpeg', 0.62);
    audio.play('shutter'); this.hud.flash('#ffffff');
    const target = this.targets[0];
    const withBody = target && target.dead && target.bodyPos().distanceTo(this.player.pos) < 6;
    const cap = caption || (withBody ? 'Selfie with ' + target.name.split(' ').slice(-1)[0] : pick(['Nice view', 'On the job', 'Just tourist things', 'Totally inconspicuous']));
    this.save.d.album.push({ img: data, cap, m: this.missionId, t: Date.now() });
    if (this.save.d.album.length > 30) this.save.d.album.shift();
    if (!auto) { this.hud.toast('📸 Saved to album: ' + cap, 'info'); if (withBody) this.challenge('selfie'); }
    this.menus.polaroid(data, cap);
  }
  petCat(c) {
    c.play && c.play('meow');
    audio.play('purr'); audio.play('meow', { delay: 0.2 });
    this.particles.hearts(_v2.copy(c.root.position).setY(c.root.position.y + 0.5), 6);
    if (!c.found) {
      c.found = true;
      const key = c.key;
      if (!this.save.d.cats[key]) { this.save.d.cats[key] = true; this.hud.toast('🐈 ' + c.name + ' joined your hideout!', 'star', 3.5); this.save.save(); }
      this.challenge('cat');
    }
  }
  onDisguise(d, npc) {
    this.player.setDisguise(d);
    this.usedDisguises.add(d);
    this.hud.toast('Disguised as <b>' + this.disguiseLabel(d) + '</b>', 'good');
    this._statusDirty = true;
    this.M.onDisguise && this.M.onDisguise(d, npc);
  }
  onKnockout(npc) { this.M.onKnockout && this.M.onKnockout(npc); }
  onSplash(npc) { this.M.onSplash && this.M.onSplash(npc); }

  // ---------------------------------------------------------------- deaths & kill-cam
  onDeath(npc, cause, o = {}) {
    if (npc.role !== 'target') { this.collateral++; this.M.onCollateral && this.M.onCollateral(npc); return; }
    const acc = (this.M.accidents || {})[cause];
    this.killInfo = { npc, cause, accident: !!acc, name: acc ? acc.name : (cause === 'sniper' ? 'Sniped' : (cause === 'fall' ? 'A Fatal Tumble' : 'Sloppy Work')), oopsie: acc ? acc.id : null, xp: acc ? 1500 : 400 };
    if (cause === 'fall' && npc.slipped) { const a = (this.M.accidents || {}).slip; if (a) Object.assign(this.killInfo, { accident: true, name: a.name, oopsie: a.id, xp: 1500 }); }
    this.targetDown = true;
    this.hud.targetTag(null);
    this.updateObjective();
    if (this.killInfo.accident) this.oppsDone.add(cause);
    this.M.onTargetDown && this.M.onTargetDown(npc, cause);
    // ghost floats up (cartoon, no gore)
    this._ghost(npc);
    this.startKillcam(npc);
  }
  _ghost(npc) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.arc(64, 52, 34, Math.PI, 0); g.lineTo(98, 104); for (let i = 0; i < 4; i++) g.quadraticCurveTo(90 - i * 17, 92, 81 - i * 17, 104); g.lineTo(30, 104); g.closePath(); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.ellipse(52, 52, 6, 9, 0, 0, 7); g.ellipse(76, 52, 6, 9, 0, 0, 7); g.fill();
    g.strokeStyle = '#ffd23f'; g.lineWidth = 5; g.beginPath(); g.ellipse(64, 10, 22, 6, 0, 0, 7); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 }));
    sp.scale.set(0.8, 0.8, 1); this.scene.add(sp);
    const start = this.missionT;
    const fn = (dt) => {
      const a = this.missionT - start; const hp = npc.headPos();
      sp.position.set(hp.x + Math.sin(a * 2) * 0.15, hp.y + 0.4 + a * 0.45, hp.z);
      sp.material.opacity = Math.min(1, a / 0.6) * Math.max(0, 1 - (a - 4) / 1.5);
      if (a > 5.5) { sp.removeFromParent(); return true; }
    };
    (this.fx || (this.fx = [])).push(fn);
  }
  startKillcam(npc) {
    const p = this.player;
    this.killcam = { t: 0, npc, from: this.camera.position.clone(), q: this.camera.quaternion.clone(), ang: npc.killcamAng ?? Math.atan2(this.camera.position.x - npc.pos.x, this.camera.position.z - npc.pos.z), photo: false };
    this.timeScale = 0.18;
    this.hud.show(true); this.hud.root.classList.add('killcam');
    this.vmScene.visible = false;
    if (this.killInfo.accident) { this.hud.stamp('OOPSIE!', 'oops', 2.6); audio.play('kazoo'); audio.play('drumroll', { vol: 0.5 }); }
    else { this.hud.stamp(this.killInfo.cause === 'sniper' ? 'SNIPED!' : 'SLOPPY!', 'sloppy', 2.2); audio.play('cymbal'); }
    this.renderer.grade.uSat.value = this.env.sat * 1.25;
    p.frozen = true;
    this.input.exitLock && null;
  }
  _updateKillcam(rdt) {
    const k = this.killcam; k.t += rdt;
    const npc = k.npc; const c = npc.bodyPos();
    const ang = k.ang + k.t * 0.5;
    const dist = (npc.killcamDist || 3.2) - Math.min(1, k.t) * 0.6;
    const tgt = _v.set(c.x + Math.sin(ang) * dist, c.y + 1.4, c.z + Math.cos(ang) * dist);
    // keep the camera out of walls
    const tt = this.level.raycast(c.clone().setY(c.y + 0.5), tgt); tgt.lerpVectors(c.clone().setY(c.y + 0.5), tgt, Math.max(0.25, tt - 0.05));
    const f = Math.min(1, k.t * 3);
    this.camera.position.lerpVectors(k.from, tgt, f * f * (3 - 2 * f));
    const m = new THREE.Matrix4().lookAt(this.camera.position, c, new THREE.Vector3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    this.camera.quaternion.slerpQuaternions(k.q, q, f);
    if (k.t > 1.2 && !k.photo) { k.photo = true; this.takePhoto(true, this.killInfo.name); if (this.killInfo.accident) this.hud.card(`<div class="c-kicker">ACCIDENT</div><div class="c-title">${this.killInfo.name}</div>`, 'oops', 2.6); }
    if (k.t > 3.4) {
      this.killcam = null; this.timeScale = 1; this.player.frozen = false; this.vmScene.visible = true;
      this.hud.root.classList.remove('killcam');
      this.renderer.grade.uSat.value = this.env.sat;
      this.hud.toast(this.M.exitText || 'Target down! Get to the exit.', 'good', 4);
      if (this.exitMarker) this.exitMarker.always = true;
      this.hud.hint('Head back to the ' + (this.M.exitIcon || '🚐') + ' exit to finish the contract', 6);
      if (!this.mobile) this.input.requestLock();
    }
  }

  // ---------------------------------------------------------------- end of mission
  finishMission() {
    if (this.ending) return; this.ending = true;
    const ki = this.killInfo || { name: 'Unknown', accident: false, xp: 0 };
    // challenges evaluated at the end
    if (!this.spotted) this.challenge('silent');
    if (this.bodiesFound === 0) this.challenge('nobodies');
    if (this.usedDisguises.size === 1) this.challenge('suitonly');
    if (this.missionT < (this.M.speedrun || 300)) this.challenge('speed');
    if (this.collateral === 0 && ki.accident) this.challenge('clean');
    const base = this.contract.pay;
    const score = [];
    score.push({ k: 'Contract', v: base });
    if (ki.accident) score.push({ k: 'Accident: ' + ki.name, v: 2500 });
    else score.push({ k: ki.cause === 'sniper' ? 'Sniped (not very oopsie)' : 'Sloppy kill', v: 500 });
    if (!this.spotted) score.push({ k: 'Never spotted', v: 1500 });
    if (this.bodiesFound === 0) score.push({ k: 'No bodies found', v: 800 });
    if (this.collateral) score.push({ k: 'Collateral ×' + this.collateral, v: -400 * this.collateral });
    if (this.bustedCount) score.push({ k: 'Busted ×' + this.bustedCount, v: -300 * this.bustedCount });
    const newCh = this.challenges.filter(c => c.done && c.new);
    newCh.forEach(c => score.push({ k: '⭐ ' + c.name, v: 600 }));
    const total = Math.max(500, score.reduce((a, s) => a + s.v, 0));
    const xp = Math.round(total * 0.35) + ki.xp + newCh.length * 250;
    const d = this.save.d;
    const before = rankProgress(d.xp);
    const starsBefore = this.save.totalStars();
    d.stars[this.missionId] = d.stars[this.missionId] || {};
    newCh.forEach(c => { d.stars[this.missionId][c.id] = true; });
    let newOopsie = false;
    if (ki.oopsie && !d.oopsies[ki.oopsie]) { d.oopsies[ki.oopsie] = { name: ki.name, m: this.missionId, t: Date.now() }; newOopsie = true; }
    const firstClear = !d.done[this.missionId];
    d.done[this.missionId] = (d.done[this.missionId] || 0) + 1;
    d.cash += total; d.xp += xp; d.kills++;
    d.best[this.missionId] = Math.max(d.best[this.missionId] || 0, total);
    d.firstRun = false;
    const after = rankProgress(d.xp);
    this.save.save();
    SDK.completion(this.save.completion());
    SDK.gameplayStop();
    if (firstClear || after.rank > before.rank) SDK.happytime();
    this.result = { score, total, xp, before, after, newCh, starsBefore, starsAfter: this.save.totalStars(), newOopsie, ki, firstClear, mission: this.missionId };
    this.input.exitLock();
    audio.play('fanfare');
    audio.startMusic('results');
    this.mode = 'results';
    this.hud.show(false);
    if (this.mobile) this.input.setTouchVisible(false);
    this.menus.results(this.result);
  }
  failMission(reason) {
    if (this.ending) return; this.ending = true;
    this.hud.stamp(reason === 'escaped' ? 'TARGET ESCAPED' : 'MISSION FAILED', 'bad', 3);
    audio.play('buzzer');
    SDK.gameplayStop();
    this.after(2.5, () => { this.input.exitLock(); this.mode = 'results'; this.hud.show(false); if (this.mobile) this.input.setTouchVisible(false); this.menus.failed(reason); });
  }
  abandon() { SDK.gameplayStop(); this.save.save(); this.goHQ(); }
  goHQ() {
    this.clearWorld(); this.mode = 'hq'; this.paused = false; this.hud.show(false);
    this.input.wantLock = false; this.input.exitLock();
    if (this.mobile) this.input.setTouchVisible(false);
    this.menus.showHQ();
    audio.startMusic('hq');
  }
  pause(on) {
    if (this.mode !== 'mission') return;
    this.paused = on;
    if (on) { SDK.gameplayStop(); this.menus.pause(); audio.setIntensity(-1); }
    else { SDK.gameplayStart(); this.menus.hideAll(); if (!this.mobile) this.input.requestLock(); audio.setIntensity(0); }
  }

  // ---------------------------------------------------------------- per-frame mission
  updateMission(rdt) {
    if (this.paused) return;
    const dt = rdt * this.timeScale;
    this.time += dt; this.missionT += dt;
    const p = this.player, inp = this.input;
    if (inp.hit('Escape', 'KeyP') && !this.killcam) { this.pause(true); return; }
    if (inp.hit('Tab')) this.menus.toggleIntel();
    if (this.hud.cardEl.classList.contains('intro') && (inp.mouse.clicked[0] || inp.moveAxis().y)) this.hud.hideCard();
    // snoop vision
    this.snoop = damp(this.snoop, inp.down('KeyR') && !this.killcam ? 1 : 0, 8, rdt);
    this.renderer.grade.uSnoop.value = this.snoop;
    if (this.killcam) this._updateKillcam(rdt); else p.update(dt);
    if (this.killcam) p._updateBody(dt, 0);
    if (this.debugCam) { this.camera.position.fromArray(this.debugCam.pos); this.camera.lookAt(...this.debugCam.look); this.camera.layers.enable(1); }
    this.lights.follow(this.debugCam ? new THREE.Vector3(...this.debugCam.look) : p.pos);
    for (const n of this.npcs) n.update(dt);
    this._updateCats(dt);
    this._updatePickups(dt);
    this._updatePeels();
    this.level.update(dt, this);
    if ((this._autoT = (this._autoT || 0) - dt) <= 0) { this._autoT = 0.3; this._autoSteps(); }
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; if (this.missionT >= t.t) { this.timers.splice(i, 1); t.fn(); } }
    if (this.fx && this.fx.length) { const cur = this.fx; this.fx = []; const keep = cur.filter(f => !f(dt)); this.fx = keep.concat(this.fx); } // effects may spawn effects
    this.M.update && this.M.update(dt, this);
    // alarm decay & music intensity
    const chasing = this.npcs.some(n => n.state === 'chase');
    const susp = Math.max(0, ...this.npcs.map(n => n.susp));
    this.alertT = Math.max(0, (this.alertT || 0) - dt);
    audio.setIntensity(chasing ? 2 : (susp > 0.4 || this.alertT > 0 ? 1 : 0));
    this.renderer.grade.uRed.value = damp(this.renderer.grade.uRed.value, chasing ? 1 : 0, 3, rdt);
    this.renderer.grade.uFlash.value = damp(this.renderer.grade.uFlash.value, 0, 6, rdt);
    // targets escaping
    for (const t of this.targets) if (!t.isDown && t.state === 'flee' && this.security >= 3) {
      t.fleeT = (t.fleeT || 0) + dt;
      const s = this.spot(t.fleeSpot || 'escape');
      if (s && t.pos.distanceTo(s) < 1.5 && t.fleeT > 4) { t.hide(); this.failMission('escaped'); }
    }
    // exit
    if (this.targetDown && !this.killcam && this.M.exit && p.pos.distanceTo(this.M.exit) < (this.M.exitR || 2.5)) this.finishMission();
    if (this._statusDirty) { this._statusDirty = false; this.hud.setStatus(this.disguiseLabel(p.disguise), Math.floor(this.security)); }
    this.particles.update(rdt);
    this.hud.update(rdt);
    // animated water
    this.scene.traverse && this._tickWater(this.time);
  }
  _tickWater(t) { if (!this._waterMats) { this._waterMats = []; this.scene.traverse(o => { if (o.material && o.material.userData && o.material.userData.tick && !this._waterMats.includes(o.material)) this._waterMats.push(o.material); }); } for (const m of this._waterMats) m.userData.tick(t); }
  _updatePickups(dt) {
    for (const pk of this.pickups) {
      if (pk.rest) { pk.spin += dt * 1.4; pk.m.rotation.y = pk.spin; continue; }
      pk.vel.y -= 14 * dt; pk.m.position.addScaledVector(pk.vel, dt); pk.m.rotation.x += dt * 8;
      const g = this.level.ground(pk.m.position.x, pk.m.position.z, pk.m.position.y + 0.1, 0.1);
      const hitWall = this.level.collide(pk.m.position, 0.08, pk.m.position.y - 0.05, 0.1, 0);
      if (hitWall) { pk.vel.x *= -0.4; pk.vel.z *= -0.4; }
      if (pk.m.position.y <= g + 0.04) {
        pk.m.position.y = g + 0.04;
        if (Math.abs(pk.vel.y) > 2.5) { pk.vel.y *= -0.3; pk.vel.x *= 0.5; pk.vel.z *= 0.5; this._landNoise(pk); }
        else { pk.rest = true; pk.m.rotation.x = 0; this._landNoise(pk); }
      }
    }
  }
  _landNoise(pk) {
    if (pk.noised) return; pk.noised = true;
    const def = ITEMS[pk.kind];
    if (pk.thrown) {
      if (pk.kind === 'coin') { audio.play('coin'); this.noise(pk.m.position, 9, 'coin'); }
      else if (pk.kind === 'duck') { audio.play('squeak'); this.noise(pk.m.position, 11, 'squeak'); }
      else { audio.play('clink'); this.noise(pk.m.position, 8, 'noise'); }
      if (!pk.marker) pk.marker = this.hud.marker(pk.m, def.icon, 'item');
    }
  }
  _updateCats(dt) {
    const p = this.player;
    for (const c of this.cats) {
      c.stT -= dt;
      const pos = c.root.position;
      const fish = p.item === 'fish' && p.pos.distanceTo(pos) < 9;
      if (fish) {
        const d = p.pos.distanceTo(pos);
        const dir = _v.subVectors(p.pos, pos).setY(0);
        c.root.rotation.y = damp(c.root.rotation.y, Math.atan2(dir.x, dir.z), 6, dt);
        if (d > 1.3) { dir.normalize(); pos.addScaledVector(dir, Math.min(d - 1.2, 2.5 * dt)); c.setMove(2.5); } else { c.setMove(0); c.play('meow'); }
        if (Math.random() < dt * 0.5) audio.play('meow', { vol: 0.3 });
      } else if (c.stT <= 0) {
        const r = Math.random();
        if (r < 0.35) { c.goal = this.level.randomWalkable(c.home.x, c.home.z, 5); c.play('idle'); }
        else { c.goal = null; c.play(pick(['sit', 'loaf', 'sleep', 'lick', 'stretch'])); }
        c.stT = 4 + Math.random() * 8;
      }
      if (!fish && c.goal) {
        const dir = _v.subVectors(c.goal, pos).setY(0); const d = dir.length();
        if (d < 0.2) { c.goal = null; c.setMove(0); }
        else { dir.normalize(); pos.addScaledVector(dir, 0.9 * dt); c.root.rotation.y = damp(c.root.rotation.y, Math.atan2(dir.x, dir.z), 5, dt); c.setMove(0.9); }
      } else if (!fish) c.setMove(0);
      pos.y = this.level.ground(pos.x, pos.z, pos.y + 0.3);
      this.level.collide(pos, 0.15, pos.y, 0.3, 0.3);
      c.update(dt, this.camera.position);
    }
  }
}
