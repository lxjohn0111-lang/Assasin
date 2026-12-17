// Player: smooth first-person controller with sculpted viewmodel hands,
// inventory, interactions, body carrying, disguises and a third-person view.
import * as THREE from 'three';
import { Character } from './character.js';
import { CAST } from '../sculpt/cast.js';
import { sculptMesh, fullPalette } from '../engine/sculpts.js';
import { ITEMS, itemModel } from './items.js';
import { audio } from '../engine/audio.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export const DISGUISES = {
  agent: { label: 'Agent', cast: 'agent' },
  guard: { label: 'Guard', cast: 'guard' },
  waiter: { label: 'Waiter', cast: 'waiter' },
  chef: { label: 'Chef', cast: 'chef' },
  gardener: { label: 'Gardener', cast: 'gardener' },
  sailor: { label: 'Deck Guard', cast: 'sailor' },
  dj: { label: 'DJ', cast: 'dj' },
  parkaGuard: { label: 'Lodge Guard', cast: 'parkaGuard' },
  skier: { label: 'Ski Instructor', cast: 'skier' },
  silverGuard: { label: 'Tower Guard', cast: 'silverGuard' },
  tech: { label: 'Technician', cast: 'tech' },
};

export class Player {
  constructor(game, o = {}) {
    this.g = game;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.yawV = 0;
    this.onGround = true; this.coyote = 0; this.jumpBuf = 0; this.airT = 0;
    this.crouch = 0; this.crouching = false; this.sprinting = false;
    this.radius = 0.28; this.height = 1.62;
    this.bobPhase = 0; this.bobAmp = 0; this.stepDist = 0; this.landDip = 0; this.landV = 0; this.stepOff = 0;
    this.roll = 0; this.fov = 72; this.fovKick = 0;
    this.inv = ['hands']; this.counts = {}; this.sel = 0;
    this.outfit = o.outfit || {}; // wardrobe palette overrides + hat
    this.disguise = 'agent';
    this.thirdPerson = false; this.tpBlend = 0;
    this.carrying = null;
    this.use = { t: 0, kind: null, dur: 0.4, fired: false };
    this.cooldown = 0;
    this.holdI = null; this.holdT = 0;
    this.focus = null; // interactable in focus
    this.frozen = false;
    this.noise = 0; // how loud we are this frame (0..1)
    this.hostile = 0; this.hostileT = 0; // seen doing something bad recently
    this.inWater = false;
    this.scope = 0;
    this.sens = 1;
    // ---- viewmodel
    this.vm = new THREE.Group(); game.vmScene.add(this.vm);
    this.arms = {};
    for (const s of ['L', 'R']) {
      const root = new THREE.Group(); this.vm.add(root);
      const holder = new THREE.Group(); holder.rotation.set(Math.PI / 2, Math.PI, 0); root.add(holder);
      const sock = new THREE.Group(); sock.position.set((s === 'L' ? 1 : -1) * -0.012, -0.072, 0); holder.add(sock);
      this.arms[s] = { root, holder, mesh: null, pose: null, sock, item: null, p: new THREE.Vector3(), r: new THREE.Euler() };
    }
    this.vmOff = new THREE.Vector3(); this.vmRot = new THREE.Vector2(); this.vmLag = new THREE.Vector2();
    this._buildBody();
  }

  get item() { return this.inv[this.sel] || 'hands'; }
  get eye() { return 1.45 - this.crouch * 0.5; }
  get camPos() { return this.g.camera.position; }
  get palette() {
    const cast = CAST[DISGUISES[this.disguise].cast];
    const p = Object.assign({}, cast.palette);
    if (this.disguise === 'agent') Object.assign(p, this.outfit.palette || {});
    p.skin = (this.outfit.palette && this.outfit.palette.skin) || CAST.agent.palette.skin;
    return p;
  }

  _buildBody() {
    if (this.char) this.char.root.removeFromParent();
    const cast = CAST[DISGUISES[this.disguise].cast];
    const spec = Object.assign({}, cast, { head: 'agent', hair: this.disguise === 'agent' ? 'slick' : (cast.hat !== 'none' ? 'slick' : 'slick'), facial: 'none', glasses: 'none', brows: 'thick', mouth: 'smile' });
    spec.palette = this.palette; spec.palette.hair = CAST.agent.palette.hair;
    let hat = cast.hat;
    if (this.disguise === 'agent' && this.outfit.hat) hat = this.outfit.hat;
    this.char = new Character(spec, { hat });
    this.char.root.traverse(o => { if (o.isMesh) o.layers.set(1); });
    this.g.scene.add(this.char.root);
    // viewmodel arm meshes
    for (const s of ['L', 'R']) { const a = this.arms[s]; if (a.mesh) { a.holder.remove(a.mesh); a.mesh = null; a.pose = null; } }
    this._armPalette = fullPalette(this.palette, { cloth1: this.palette.cloth1, belt: this.disguise === 'agent' ? (this.palette.belt || '#6b4228') : this.palette.cloth2 });
    this._setArmPose('L', 'relaxed'); this._setArmPose('R', 'relaxed');
    this._attachItem();
  }
  setDisguise(d) {
    if (d === this.disguise) return;
    this.disguise = d; this._buildBody();
    this.g.particles.puff(_v.copy(this.pos).setY(this.pos.y + 1), 18, '#ffffff', 0.6);
    audio.play('poof');
  }
  _setArmPose(s, pose) {
    const a = this.arms[s];
    const avail = { L: ['relaxed', 'grip', 'open', 'hold'], R: ['relaxed', 'grip', 'open', 'point', 'hold', 'fist'] }[s];
    if (!avail.includes(pose)) pose = pose === 'fist' || pose === 'point' ? 'grip' : 'relaxed';
    if (a.pose === pose) return;
    a.pose = pose;
    if (a.mesh) a.holder.remove(a.mesh);
    a.mesh = sculptMesh('fp_' + pose + '_' + s, this._armPalette, { castShadow: false });
    a.holder.add(a.mesh);
  }
  _attachItem() {
    const kind = this.item;
    const R = this.arms.R;
    if (R.item) R.sock.remove(R.item);
    R.item = null;
    if (this.charItem) { this.char.hold('R', null); this.charItem = null; }
    const def = ITEMS[kind];
    if (kind !== 'hands' && def) {
      const m = itemModel(kind); m.position.set(...(def.pos || [0, 0, 0])); m.rotation.set(...(def.rot || [0, 0, 0]));
      m.traverse(o => { if (o.isMesh) o.castShadow = false; });
      R.sock.add(m); R.item = m;
      const cm = itemModel(kind); cm.traverse(o => { if (o.isMesh) o.layers.set(1); });
      this.char.hold('R', cm, [Math.PI / 2, 0, 0]); this.charItem = cm;
      this.char.setHandPose('R', def.pose === 'open' ? 'open' : 'grip');
    } else this.char.setHandPose('R', 'relaxed');
    this.equipT = 0;
  }

  // ---------------------------------------------------------------- inventory
  give(kind, n = 1) {
    const def = ITEMS[kind];
    if (def && def.stack) { this.counts[kind] = (this.counts[kind] || 0) + n; if (!this.inv.includes(kind)) this.inv.push(kind); }
    else if (!this.inv.includes(kind)) this.inv.push(kind);
    else return false;
    if (this.inv.length > 7) this.inv.splice(1, 1);
    this.select(this.inv.indexOf(kind));
    this.g.hud && this.g.hud.inventory(this);
    return true;
  }
  has(kind) { return this.inv.includes(kind); }
  take(kind) {
    const def = ITEMS[kind];
    if (def && def.stack && (this.counts[kind] || 0) > 1) { this.counts[kind]--; this.g.hud && this.g.hud.inventory(this); return; }
    const i = this.inv.indexOf(kind); if (i <= 0) return;
    this.inv.splice(i, 1); delete this.counts[kind];
    if (this.sel >= this.inv.length) this.sel = this.inv.length - 1;
    if (this.sel === i) this.sel = 0;
    this._attachItem(); this.g.hud && this.g.hud.inventory(this);
  }
  select(i) {
    i = (i + this.inv.length) % this.inv.length;
    if (i === this.sel && this.equipT !== undefined && this.equipT > 0) return;
    this.sel = i; this._attachItem(); this.scope = 0;
    audio.play('click', { vol: 0.5 });
    this.g.hud && this.g.hud.inventory(this);
  }
  holdingIllegal() { const d = ITEMS[this.item]; return !!(d && d.illegal); }
  carryingMetal() { return this.inv.some(k => ITEMS[k] && ITEMS[k].metal); }

  // ---------------------------------------------------------------- main update
  update(dt) {
    const g = this.g, inp = g.input, L = g.level;
    if (!this.frozen) {
      // look
      const ld = inp.lookDelta();
      const sc = this.scope > 0.5 ? 0.3 : 1;
      this.yaw -= ld.dx * this.sens * sc; this.pitch -= ld.dy * this.sens * sc;
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
      this.vmLag.x += ld.dx; this.vmLag.y += ld.dy;
      // inventory
      if (inp.mouse.wheel) this.select(this.sel + inp.mouse.wheel);
      if (inp.hit('KeyQ')) this.select(this.sel + 1);
      for (let i = 1; i <= 7; i++) if (inp.hit('Digit' + i) && this.inv[i - 1]) this.select(i - 1);
      if (inp.hit('KeyV')) { this.thirdPerson = !this.thirdPerson; audio.play('whoosh', { vol: 0.3 }); }
      if (inp.hit('KeyG')) this.dropItem();
    }
    // movement input
    const ax = this.frozen ? { x: 0, y: 0 } : inp.moveAxis();
    if (!this.frozen && inp.hit('KeyC', 'ControlLeft')) this.crouching = !this.crouching;
    this.sprinting = !this.frozen && inp.down('ShiftLeft', 'ShiftRight') && ax.y > 0.2 && !this.carrying;
    if (this.sprinting) this.crouching = false;
    const ceil = L.ceiling(this.pos.x, this.pos.z, this.pos.y + 0.5);
    if (!this.crouching && ceil < this.pos.y + this.height) this.crouching = true;
    this.crouch = damp(this.crouch, this.crouching ? 1 : 0, 12, dt);
    let speed = this.crouching ? 1.9 : (this.sprinting ? 5.6 : 3.5);
    if (this.carrying) speed = this.crouching ? 1.5 : 2.4;
    if (this.inWater) speed *= 0.55;
    if (this.scope > 0.5) speed *= 0.4;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wx = (ax.x * cy - ax.y * sy) * speed, wz = (-ax.x * sy - ax.y * cy) * speed;
    const acc = this.onGround ? (Math.hypot(ax.x, ax.y) > 0.01 ? 12 : 10) : 2.5;
    this.vel.x = damp(this.vel.x, wx, acc, dt); this.vel.z = damp(this.vel.z, wz, acc, dt);
    // jump
    this.jumpBuf -= dt; this.coyote -= dt;
    if (!this.frozen && inp.hit('Space')) this.jumpBuf = 0.14;
    if (this.jumpBuf > 0 && (this.onGround || this.coyote > 0) && !this.carrying && ceil > this.pos.y + 2) {
      this.vel.y = this.inWater ? 3.2 : 5.2; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.crouching = false;
      audio.play('jump', { vol: 0.35 });
    }
    // integrate
    const prevY = this.pos.y;
    this.vel.y -= (this.inWater ? 6 : 17) * dt;
    if (this.inWater) this.vel.y = Math.max(this.vel.y, -2);
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    L.collide(this.pos, this.radius, this.pos.y, this.height - this.crouch * 0.6, this.onGround ? 0.45 : 0.2);
    this.pos.y += this.vel.y * dt;
    const gy = L.ground(this.pos.x, this.pos.z, Math.max(prevY, this.pos.y), this.onGround ? 0.45 : 0.1);
    const wasGround = this.onGround;
    if (this.pos.y <= gy) {
      if (!wasGround) {
        const impact = -this.vel.y;
        if (impact > 2) { this.landV -= Math.min(impact * 0.025, 0.14); audio.play('land', { vol: Math.min(1, impact / 9) }); }
      } else if (gy - prevY > 0.05) this.stepOff -= (gy - prevY);
      this.pos.y = gy; this.vel.y = 0; this.onGround = true; this.coyote = 0.1;
    } else if (wasGround && this.pos.y - gy < 0.46 && this.vel.y <= 0) { // stick down steps
      this.stepOff += this.pos.y - gy; this.pos.y = gy; this.vel.y = 0;
    } else { if (wasGround) this.coyote = 0.1; this.onGround = false; }
    if (this.pos.y + this.height > ceil && this.vel.y > 0) this.vel.y = 0;
    // water
    const water = g.waterLevelAt ? g.waterLevelAt(this.pos.x, this.pos.z) : null;
    const nowWater = water !== null && this.pos.y < water - 0.4;
    if (nowWater && !this.inWater) { g.particles.splash(_v.set(this.pos.x, water, this.pos.z), 40); audio.play('splash'); }
    this.inWater = nowWater;
    if (this.inWater && this.pos.y < water - 1.0) { this.pos.y = damp(this.pos.y, water - 1.0, 4, dt); this.onGround = true; }

    // camera feel
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.bobAmp = damp(this.bobAmp, this.onGround ? Math.min(1, hs / 3.5) : 0, 8, dt);
    this.bobPhase += hs * dt * (this.crouching ? 2.4 : 2.0);
    this.stepDist += hs * dt;
    const stride = this.sprinting ? 1.25 : (this.crouching ? 0.75 : 0.95);
    if (this.onGround && this.stepDist > stride) { this.stepDist = 0; if (!this.crouching) audio.play(g.stepSound || 'step', { vol: this.sprinting ? 0.5 : 0.28 }); }
    this.noise = this.sprinting ? 1 : (this.crouching ? 0.05 : (hs > 0.5 ? 0.35 : 0));
    // land spring
    this.landV += (-this.landDip * 90 - this.landV * 12) * dt; this.landDip += this.landV * dt;
    this.stepOff = damp(this.stepOff, 0, 14, dt);
    const strafe = (this.vel.x * cy - this.vel.z * sy);
    this.roll = damp(this.roll, -strafe * 0.006 - ld_or0(this, dt), 6, dt);
    this.fovKick = damp(this.fovKick, this.sprinting && hs > 4 ? 6 : 0, 5, dt);
    this.yawV = 0;

    // ------------------------------------------------ hostile memory
    this.hostileT -= dt; if (this.hostileT <= 0) this.hostile = 0;
    // ------------------------------------------------ interaction
    this.cooldown -= dt; this.equipT = (this.equipT || 0) + dt;
    this._updateFocus();
    if (!this.frozen) this._interactInput(dt);
    if (!this.frozen) this._useInput(dt);
    this._updateCarry(dt);
    this._updateCamera(dt);
    this._updateViewmodel(dt);
    this._updateBody(dt, hs);
  }

  markHostile(level = 2, t = 1.5) { this.hostile = Math.max(this.hostile, level); this.hostileT = Math.max(this.hostileT, t); }

  _updateFocus() {
    const cam = this.g.camera; const fwd = _v.set(0, 0, -1).applyQuaternion(cam.quaternion);
    let best = null, bs = -1e9;
    for (const it of this.g.level.interactables) {
      if (!it.enabled || (it.visible && !it.visible(this))) continue;
      const p = typeof it.pos === 'function' ? it.pos() : it.pos;
      if (!p) continue;
      _v2.subVectors(p, cam.position);
      const d = _v2.length(); if (d > it.radius + (this.thirdPerson ? 2.5 : 0)) continue;
      const dot = _v2.dot(fwd) / (d || 1);
      if (dot < (d < 0.8 ? 0.2 : 0.7)) continue;
      const s = dot * 2 - d * 0.5 + (it.priority || 0);
      if (s > bs) { bs = s; best = it; }
    }
    if (best !== this.focus) { this.focus = best; this.holdI = null; this.holdT = 0; }
  }
  canDo(it) {
    if (!it) return false;
    if (it.need && !it.need.some(k => this.has(k))) return false;
    if (it.cond && !it.cond(this)) return false;
    return true;
  }
  _interactInput(dt) {
    const inp = this.g.input, it = this.focus;
    if (this.carrying && inp.hit('KeyE') && (!it || !it.carry)) { this.dropBody(); return; }
    if (!it) return;
    if (it.carry && !this.carrying) return;
    if (!this.canDo(it)) { if (inp.hit('KeyE')) { audio.play('buzzer', { vol: 0.3 }); this.g.hud && this.g.hud.toast(it.needText ? it.needText(this) : 'You need: ' + it.need.map(k => ITEMS[k].name).join(' / '), 'warn'); } return; }
    if (it.time) {
      if (inp.down('KeyE')) {
        if (this.holdI !== it) { this.holdI = it; this.holdT = 0; it.onStart && it.onStart(this); }
        this.holdT += dt;
        if (it.illegal) this.markHostile(2, 0.4);
        if (Math.random() < dt * 6) audio.play(it.sound || 'grind', { vol: 0.25 });
        if (this.holdT >= it.time) { this.holdI = null; this.holdT = 0; it.action(this); }
      } else { this.holdI = null; this.holdT = 0; }
    } else if (inp.hit('KeyE')) {
      it.action(this);
      if (it.illegal) this.markHostile(2, 1.0);
    }
  }
  _useInput(dt) {
    const inp = this.g.input;
    const kind = this.item; const def = ITEMS[kind];
    if (def && def.kind === 'rifle') {
      this.scope = damp(this.scope, inp.mouse.down[2] || inp.down('KeyZ') ? 1 : 0, 10, dt);
    } else this.scope = damp(this.scope, 0, 10, dt);
    if (this.use.kind) {
      this.use.t += dt / this.use.dur;
      if (!this.use.fired && this.use.t > (this.use.fireAt ?? 0.35)) { this.use.fired = true; this.g.onItemUse(this, this.use.kind, this.use); }
      if (this.use.t >= 1) this.use.kind = null;
      return;
    }
    if (this.carrying) { if (inp.mouse.clicked[0]) this.throwBody(); return; }
    if (inp.mouse.clicked[0] && this.cooldown <= 0 && this.equipT > 0.2) {
      if (!def) return;
      const k = def.kind;
      const durs = { push: [0.45, 0.3], melee: [0.5, 0.38], taser: [0.45, 0.3], throw: [0.55, 0.45], place: [0.6, 0.55], consume: [1.1, 0.8], camera: [0.7, 0.5], rifle: [0.7, 0.05], tool: [0.4, 2], key: [0.4, 2] }[k] || [0.4, 0.3];
      if (k === 'tool' || k === 'key') { audio.play('click', { vol: 0.3 }); this.g.hud && this.g.hud.toast('Use it on something: look for [E] prompts', 'info'); this.cooldown = 0.6; return; }
      this.use = { t: 0, kind, item: kind, dur: durs[0], fireAt: durs[1], fired: false };
      this.cooldown = durs[0] + (k === 'rifle' ? 1.0 : 0.1);
      if (k === 'melee' || k === 'push') audio.play('whoosh', { vol: 0.4 });
    }
  }

  // ---------------------------------------------------------------- carrying
  pickUpBody(npc) {
    if (this.carrying) return;
    this.carrying = npc; npc.carried = true;
    const rd = npc.char.startRagdoll(null, { collide: npc.ragCollide, floor: npc.ragFloor });
    this.select(0);
    audio.play('pickup');
    this.markHostile(3, 0.5);
    this.g.hud && this.g.hud.toast('[E] drop  ·  [Click] throw', 'info');
    rd.sleep = 0;
  }
  dropBody(impulse) {
    const npc = this.carrying; if (!npc) return;
    const rd = npc.char.ragdoll;
    if (rd) { rd.unpin('chest'); rd.unpin('hips'); rd.unpin('head'); if (impulse) rd.kick(impulse, 2); }
    npc.carried = false; this.carrying = null;
    audio.play('drop', { vol: 0.6 });
    return npc;
  }
  throwBody() { const f = _v.set(0, 0.35, -1).applyQuaternion(this.g.camera.quaternion).multiplyScalar(6.5); this.dropBody(f.clone()); }
  _updateCarry(dt) {
    const npc = this.carrying; if (!npc) return;
    const rd = npc.char.ragdoll; if (!rd) { this.carrying = null; return; }
    const cam = this.g.camera;
    const f = _v.set(0, 0, -1).applyQuaternion(cam.quaternion); f.y = 0; f.normalize();
    const base = _v2.copy(this.pos).addScaledVector(f, 0.62);
    const bob = Math.sin(this.bobPhase * 2) * 0.03 * this.bobAmp;
    rd.pin('chest', new THREE.Vector3(base.x, this.pos.y + this.eye - 0.32 + bob, base.z));
    rd.pin('hips', new THREE.Vector3(base.x + f.z * 0.35, this.pos.y + this.eye - 0.42 + bob, base.z - f.x * 0.35));
    this.markHostile(3, 0.2);
  }

  dropItem() {
    const kind = this.item; if (kind === 'hands') return;
    const f = _v.set(0, 0, -1).applyQuaternion(this.g.camera.quaternion);
    this.g.spawnPickup(kind, _v2.copy(this.pos).addScaledVector(f.setY(0).normalize(), 0.8).setY(this.pos.y + 0.6), f.clone().multiplyScalar(2).setY(1));
    this.take(kind);
  }

  // ---------------------------------------------------------------- camera
  _updateCamera(dt) {
    const cam = this.g.camera;
    const bobY = Math.sin(this.bobPhase * 2) * 0.034 * this.bobAmp, bobX = Math.cos(this.bobPhase) * 0.026 * this.bobAmp;
    const eyeP = _v.set(this.pos.x, this.pos.y + this.eye + bobY + this.landDip + this.stepOff, this.pos.z);
    this.tpBlend = damp(this.tpBlend, this.thirdPerson ? 1 : 0, 7, dt);
    _e.set(this.pitch, this.yaw, this.roll * (1 - this.tpBlend), 'YXZ');
    cam.quaternion.setFromEuler(_e);
    if (this.tpBlend > 0.01) {
      const back = _v2.set(0.45, 0.25, 2.7).applyQuaternion(cam.quaternion);
      const target = eyeP.clone().add(back);
      const tt = this.g.level.raycast(eyeP, target);
      target.lerpVectors(eyeP, target, Math.max(0.1, tt - 0.08) * this.tpBlend);
      cam.position.copy(target);
    } else {
      const side = _v2.set(bobX, 0, 0).applyQuaternion(cam.quaternion);
      cam.position.copy(eyeP).add(side);
    }
    const zoom = this.scope > 0.05 ? 72 - 52 * this.scope : 0;
    cam.fov = (this.g.fovBase || 72) + this.fovKick - zoom;
    cam.updateProjectionMatrix();
    this.char.root.visible = true;
    if (this.tpBlend > 0.3) cam.layers.enable(1); else cam.layers.disable(1);
    this.g.vmScene.visible = this.tpBlend < 0.5 && this.scope < 0.6;
  }

  // ---------------------------------------------------------------- viewmodel
  _updateViewmodel(dt) {
    const def = ITEMS[this.item] || ITEMS.hands;
    const k = def.kind;
    // sway lag from mouse
    this.vmRot.x = damp(this.vmRot.x, -this.vmLag.x * 0.08, 10, dt); this.vmRot.y = damp(this.vmRot.y, -this.vmLag.y * 0.08, 10, dt);
    this.vmLag.set(0, 0);
    const t = this.g.time;
    const bob = this.bobAmp;
    const bx = Math.cos(this.bobPhase) * 0.012 * bob, by = -Math.abs(Math.sin(this.bobPhase)) * 0.014 * bob + Math.sin(t * 1.6) * 0.003;
    const eq = Math.min(1, this.equipT / 0.25); const eqDrop = (1 - eq) * (1 - eq) * 0.25;
    const U = this.use.kind ? this.use.t : -1;
    const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const pulse = (a, b, c) => U < a ? 0 : U < b ? ease((U - a) / (b - a)) : U < c ? 1 - ease((U - b) / (c - b)) : 0;
    const R = this.arms.R, Lm = this.arms.L;
    // right hand target
    let rp = [0.2, -0.24, -0.4], rr = [0.1, -0.15, 0.05], rPose = def.pose || 'relaxed';
    let lp = [-0.24, -0.42, -0.34], lr = [0.25, 0.25, -0.1], lPose = 'relaxed', showL = true;
    if (k === 'push') {
      rp = [0.22, -0.36, -0.36]; rr = [0.35, -0.2, 0.1]; lp = [-0.22, -0.36, -0.36]; lr = [0.35, 0.2, -0.1];
      const p = pulse(0, 0.35, 1); rp[2] -= p * 0.25; lp[2] -= p * 0.25; rp[1] += p * 0.12; lp[1] += p * 0.12; rr[0] -= p * 0.6; lr[0] -= p * 0.6;
      if (p > 0.05) { rPose = 'open'; lPose = 'open'; }
    } else if (k === 'melee') {
      const wind = pulse(0, 0.25, 0.4), hit = pulse(0.3, 0.45, 1);
      rp[1] += wind * 0.12 - hit * 0.1; rp[0] += wind * 0.04 - hit * 0.08; rp[2] -= hit * 0.15;
      rr[0] += wind * 0.9 - hit * 1.4; rr[2] += hit * 0.4;
    } else if (k === 'taser') {
      const p = pulse(0, 0.25, 1); rp[2] -= p * 0.22; rp[0] -= p * 0.06; rr[0] -= p * 0.2;
    } else if (k === 'throw') {
      const wind = pulse(0, 0.4, 0.5), fw = pulse(0.4, 0.55, 1);
      rp[1] += wind * 0.15 + fw * 0.05; rp[2] += wind * 0.1 - fw * 0.25; rr[0] += wind * 0.8 - fw * 1.0;
    } else if (k === 'place') {
      const p = pulse(0, 0.5, 1); rp[1] -= p * 0.25; rp[2] -= p * 0.15; rr[0] -= p * 0.8;
    } else if (k === 'consume') {
      const p = pulse(0, 0.25, 0.95); rp[0] -= p * 0.16; rp[1] += p * 0.12; rp[2] += p * 0.18; rr[0] += p * 0.5; rr[1] -= p * 0.5;
    } else if (k === 'camera') {
      const p = pulse(0, 0.3, 1); rp[0] -= p * 0.2; rp[1] += p * 0.1; rr[1] += p * 0.2;
      lp = [-0.1 * p - 0.24 * (1 - p), -0.42 + p * 0.28, -0.34]; lr = [0.25, 0.25 - p * 0.3, -0.1]; lPose = p > 0.3 ? 'grip' : 'relaxed';
    } else if (k === 'rifle') {
      rp = [0.14, -0.2, -0.36]; rr = [0.0, -0.04, 0]; lp = [0.02, -0.22, -0.62]; lr = [0.0, 0.2, -0.4]; lPose = 'grip';
      const kick = pulse(0, 0.08, 0.6); rp[2] += kick * 0.1; rr[0] += kick * 0.25; lp[2] += kick * 0.1;
    } else if (def.pose === 'open') { // trays held flat with both hands
      rp = [0.14, -0.26, -0.42]; rr = [0.4, 0, 0.0]; lp = [-0.14, -0.26, -0.42]; lr = [0.4, 0, 0]; lPose = 'open';
    }
    if (k === 'hands' || k === 'push') { rPose = rPose === 'open' ? 'open' : 'relaxed'; }
    if (this.carrying) { rp = [0.24, -0.12, -0.5]; rr = [0.9, -0.3, 0.2]; lp = [-0.24, -0.12, -0.5]; lr = [0.9, 0.3, -0.2]; rPose = 'grip'; lPose = 'grip'; showL = true; if (R.item) R.item.visible = false; }
    else if (R.item) R.item.visible = true;
    if (this.holdI) { // hands-busy fiddling
      const w = Math.sin(t * 22) * 0.012; rp = [0.12, -0.3 + w, -0.46]; rr = [0.6, -0.2, 0.3 + w * 8]; lp = [-0.12, -0.32 - w, -0.46]; lr = [0.6, 0.2, -0.3]; lPose = 'grip';
    }
    const crouchTilt = this.crouch * 0.05;
    this._setArmPose('R', rPose); this._setArmPose('L', lPose);
    const k1 = 18;
    for (const [arm, p, r, sgn] of [[R, rp, rr, 1], [Lm, lp, lr, -1]]) {
      arm.p.x = damp(arm.p.x, p[0] + bx + this.vmRot.x * 0.3, k1, dt);
      arm.p.y = damp(arm.p.y, p[1] + by - eqDrop - crouchTilt + this.vmRot.y * 0.3, k1, dt);
      arm.p.z = damp(arm.p.z, p[2], k1, dt);
      arm.r.x = damp(arm.r.x, r[0] + this.vmRot.y * 1.2, k1, dt);
      arm.r.y = damp(arm.r.y, r[1] + this.vmRot.x * 1.2, k1, dt);
      arm.r.z = damp(arm.r.z, r[2] + this.roll * 2 * sgn, k1, dt);
      arm.root.position.copy(arm.p); arm.root.rotation.copy(arm.r);
    }
    Lm.root.visible = showL;
  }

  _updateBody(dt, hs) {
    const ch = this.char;
    ch.root.position.copy(this.pos);
    ch.root.rotation.y = this.yaw + Math.PI;
    const style = this.crouching ? 'sneak' : 'walk';
    ch.setMove(hs, style);
    if (this.carrying) ch.play('carry'); else if (ch.action === 'carry') ch.stop();
    // hide head in first person (shadow still renders via layer 1)
    ch.headFrame.visible = true;
    ch.update(dt, null);
  }
}
function ld_or0() { return 0; }
