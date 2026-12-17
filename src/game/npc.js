// NPC brain: routines, pathing, perception (vision cones / hearing), suspicion
// meters, alert / chase / panic, knockouts, deaths, conversations.
import * as THREE from 'three';
import { Character } from './character.js';
import { CAST } from '../sculpt/cast.js';
import { ITEMS } from './items.js';
import { audio } from '../engine/audio.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

const ROLE = {
  guard: { range: 13, fov: 1.9, gain: 1.6, speed: 1.35, run: 4.3, pitch: 0.85 },
  staff: { range: 9, fov: 1.8, gain: 0.9, speed: 1.3, run: 3.6, pitch: 1.05 },
  guest: { range: 8, fov: 1.7, gain: 0.55, speed: 1.15, run: 3.4, pitch: 1.1 },
  target: { range: 9, fov: 1.8, gain: 0.8, speed: 1.1, run: 3.3, pitch: 0.95 },
  worker: { range: 9, fov: 1.8, gain: 0.9, speed: 1.25, run: 3.5, pitch: 1.0 },
};

export class NPC {
  constructor(game, key, o = {}) {
    this.g = game; this.key = key; this.o = o;
    const spec = CAST[key];
    this.spec = spec;
    this.char = new Character(key, { palette: o.palette, hat: o.hat });
    this.root = this.char.root;
    game.scene.add(this.root);
    this.role = o.role || (spec.target ? 'target' : 'guest');
    this.R = Object.assign({}, ROLE[this.role], o.stats || {});
    this.name = o.name || spec.name;
    this.disguise = o.disguise || null; // the outfit this NPC wears (takeable)
    this.pos = this.root.position;
    this.pos.copy(o.pos || new THREE.Vector3());
    this.pos.y = game.level.ground(this.pos.x, this.pos.z, this.pos.y + 1);
    this.yaw = o.yaw || 0; this.root.rotation.y = this.yaw;
    this.state = 'routine';
    this.routine = o.routine || [];
    this.ri = 0; this.task = null; this.taskT = 0;
    this.path = null; this.pi = 0; this.moving = false; this.moveSpeed = 0; this.dest = null;
    this.susp = 0; this.alert = 0; this.seen = false; this.lastSeen = new THREE.Vector3(); this.lostT = 0;
    this.percT = Math.random() * 0.1; this.sees = false; this.offense = 0;
    this.koT = 0; this.dead = false; this.ko = false; this.hidden = false; this.carried = false; this.outfitTaken = false;
    this.voicePitch = o.pitch || this.R.pitch * (0.9 + Math.random() * 0.2);
    this.barkT = 0; this.sayT = 0; this.bubble = null;
    this.stuckT = 0; this.lastPos = this.pos.clone();
    this.drowning = 0;
    this.interest = null; // distraction point
    this.ignore = o.ignore || false;
    this.noticedBodies = new Set();
    this.lookTarget = null;
    this.tags = new Set(o.tags || []);
    this.ragCollide = (p, r) => game.level.collide(p, r, p.y - r, r * 2, 0.05);
    this.ragFloor = (x, z, y) => game.level.ground(x, z, y + 0.3, 0.3);
    if (o.held) this.char.hold('R', o.held, o.heldRot || [Math.PI / 2, 0, 0]);
    this._addInteracts();
  }

  get isDown() { return this.ko || this.dead; }
  get head() { return _v3.set(this.pos.x, this.pos.y + 1.45, this.pos.z); }
  headPos(out = new THREE.Vector3()) { if (this.char.ragdoll) return out.copy(this.char.ragdoll.p[2]); return out.set(this.pos.x, this.pos.y + 1.5, this.pos.z); }
  bodyPos(out = new THREE.Vector3()) { if (this.char.ragdoll) return out.copy(this.char.ragdoll.center); return out.set(this.pos.x, this.pos.y + 0.9, this.pos.z); }

  _addInteracts() {
    const L = this.g.level;
    this.iCarry = L.addInteract({
      pos: () => this.bodyPos(), radius: 2.2, priority: 1,
      visible: () => this.isDown && !this.carried && !this.hidden,
      label: () => 'Carry ' + (this.dead ? 'body' : this.name),
      action: (p) => p.pickUpBody(this),
    });
    this.iOutfit = L.addInteract({
      pos: () => this.headPos(), radius: 2.2, priority: 2,
      visible: () => this.isDown && !this.carried && !this.hidden && this.disguise && !this.outfitTaken && this.g.player.disguise !== this.disguise,
      label: () => 'Take ' + (this.g.disguiseLabel(this.disguise)) + ' outfit', time: 1.2, illegal: true, sound: 'pickup',
      action: (p) => { this.outfitTaken = true; this.g.onDisguise(this.disguise, this); },
    });
    this.iTalk = null;
  }

  // ---------------------------------------------------------------- speech
  say(text, o = {}) {
    if (this.dead || this.hidden) return 0;
    const p = this.g.player;
    const d = p.pos.distanceTo(this.pos);
    const hear = o.range ?? 11;
    const dur = Math.max(1.6, text.length * 0.06);
    this.char.say(dur * 0.85);
    this.sayT = dur;
    this.g.hud.bubble(this, text, dur, o);
    if (d < hear) {
      const pan = this._pan();
      audio.voice(text, this.voicePitch, { pan, vol: Math.max(0.15, 1 - d / hear) * (o.vol ?? 0.9) });
      if (o.subtitle !== false) this.g.hud.subtitle(this.name, text, dur, o.important);
    }
    return dur;
  }
  bark(text, cd = 4) { if (this.barkT > 0) return; this.barkT = cd; this.say(text, { subtitle: true }); }
  _pan() {
    const cam = this.g.camera; _v.subVectors(this.pos, cam.position); const r = _v2.set(1, 0, 0).applyQuaternion(cam.quaternion);
    return Math.max(-1, Math.min(1, _v.normalize().dot(r)));
  }

  // ---------------------------------------------------------------- movement
  goTo(target, speed) {
    const t = target.isVector3 ? target : new THREE.Vector3(target[0], 0, target[1]);
    this.path = this.g.level.findPath(this.pos, t);
    this.pi = 0; this.moveSpeed = speed || this.R.speed; this.dest = t.clone(); this.moving = !!this.path;
    if (!this.path) this.moving = false;
    return this.moving;
  }
  stopMove() { this.moving = false; this.path = null; }
  faceTo(yaw, dt, k = 6) { this.yaw += angDiff(this.yaw, yaw) * (1 - Math.exp(-k * dt)); }
  facePoint(p, dt, k = 6) { this.faceTo(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt, k); }
  _move(dt) {
    if (!this.moving || !this.path) { this.char.setMove(damp(this.char.speed, 0, 8, dt), this.char.moveStyle); return true; }
    const wp = this.path[this.pi];
    _v.subVectors(wp, this.pos); _v.y = 0;
    const d = _v.length();
    const last = this.pi >= this.path.length - 1;
    if (d < (last ? 0.25 : 0.5)) {
      this.pi++;
      if (this.pi >= this.path.length) { this.moving = false; this.path = null; this.char.setMove(0, this.char.moveStyle); return true; }
      return false;
    }
    const want = Math.atan2(_v.x, _v.z);
    this.faceTo(want, dt, 8);
    const sp = this.moveSpeed * (last ? Math.min(1, 0.4 + d) : 1);
    const align = Math.max(0.2, Math.cos(angDiff(this.yaw, want)));
    let mx = Math.sin(this.yaw) * sp * align * dt, mz = Math.cos(this.yaw) * sp * align * dt;
    // separation from other NPCs and the player
    for (const n of this.g.npcs) {
      if (n === this || n.isDown || n.hidden) continue;
      const dx = this.pos.x - n.pos.x, dz = this.pos.z - n.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.5 && d2 > 1e-4) { const k = (0.5 - d2) * 1.2 * dt; mx += dx * k; mz += dz * k; }
    }
    this.pos.x += mx; this.pos.z += mz;
    this.g.level.collide(this.pos, 0.24, this.pos.y, 1.6, 0.45);
    const gy = this.g.level.ground(this.pos.x, this.pos.z, this.pos.y + 0.1, 0.5);
    this.pos.y = damp(this.pos.y, gy, 14, dt);
    const style = this.moveSpeed > 2.5 ? 'panic' : (this.o.style || 'walk');
    this.char.setMove(sp * align, style);
    // stuck detection
    if (this.pos.distanceToSquared(this.lastPos) < 0.0004 * (dt * 60)) { this.stuckT += dt; if (this.stuckT > 1.5) { this.stuckT = 0; this.goTo(this.dest, this.moveSpeed); } } else this.stuckT = 0;
    this.lastPos.copy(this.pos);
    return false;
  }

  // ---------------------------------------------------------------- routine
  _nextTask() {
    if (!this.routine.length) { this.task = { type: 'idle', dur: 5 }; this.taskT = 0; return; }
    const t = this.routine[this.ri % this.routine.length]; this.ri++;
    this._startTask(typeof t === 'function' ? t(this) : t);
  }
  _startTask(t) {
    this.task = t; this.taskT = 0; this.taskPhase = 0;
    if (!t) return;
    if (t.at) {
      const p = this.g.spot(t.at);
      if (p && p.distanceTo(this.pos) > 0.35) { this.goTo(p, t.speed); this.taskPhase = 0; }
      else this.taskPhase = 1;
    } else this.taskPhase = 1;
    t.start && t.start(this);
  }
  setRoutine(r, restart = true) { this.routine = r; if (restart) { this.ri = 0; this.task = null; this.char.stop(); this.stopMove(); } }
  doNow(task) { this.char.stop(); this.stopMove(); this._startTask(task); }
  _runTask(dt) {
    const t = this.task;
    if (!t) { this._nextTask(); return; }
    if (this.taskPhase === 0) {
      const arrived = this._move(dt);
      if (arrived) {
        this.taskPhase = 1; this.taskT = 0;
        const p = this.g.spot(t.at); if (p && p.distanceTo(this.pos) > 1.2 && !this.moving) { if (++this._retry < 3) { this.goTo(p, t.speed); this.taskPhase = 0; } }
      }
      return;
    }
    this._retry = 0;
    if (this.taskT === 0) {
      if (t.snap) { const p = this.g.spot(t.at); if (p) { this.pos.x = p.x; this.pos.z = p.z; } }
      if (t.action) this.char.play(t.action, t.opts || {});
      if (t.held !== undefined) this.char.hold('R', t.held, t.heldRot || [Math.PI / 2, 0, 0]);
      if (t.arrive) t.arrive(this);
      this._lineI = 0; this._lineT = 0.3;
    }
    this.taskT += dt;
    if (t.face !== undefined) this.faceTo(t.face, dt, 5);
    else if (t.faceSpot) { const fp = this.g.spot(t.faceSpot); if (fp) this.facePoint(fp, dt, 5); }
    if (t.y !== undefined) this.pos.y = damp(this.pos.y, t.y, 10, dt);
    if (t.lines) { // monologue / conversation lines: [speaker npc-key or 'self', text, delay]
      this._lineT -= dt;
      if (this._lineT <= 0 && this._lineI < t.lines.length) {
        const [who, text] = t.lines[this._lineI++];
        const sp = who === 'self' ? this : this.g.npcByKey(who);
        const d = sp ? sp.say(text, { range: t.range || 10, important: t.important }) : 1;
        this._lineT = d + 0.35;
        if (this._lineI >= t.lines.length && t.onHeard) {
          if (this.g.player.pos.distanceTo(this.pos) < (t.range || 10)) { t._heard = true; t.onHeard(this); }
        }
      }
    }
    t.tick && t.tick(this, dt);
    const done = t.until ? t.until(this) : (t.dur !== undefined ? this.taskT >= t.dur : (t.lines ? this._lineI >= t.lines.length && this._lineT <= 0 : true));
    if (done) { t.end && t.end(this); if (t.action) this.char.stop(); if (t.y !== undefined) this.pos.y = this.g.level.ground(this.pos.x, this.pos.z, this.pos.y + 0.6); this.task = null; }
  }

  // ---------------------------------------------------------------- perception
  _perceive() {
    const g = this.g, p = g.player;
    this.sees = false; this.offense = 0;
    if (this.ignore) return;
    const eye = _v.set(this.pos.x, this.pos.y + 1.45, this.pos.z);
    const ph = _v2.set(p.pos.x, p.pos.y + p.eye - 0.1, p.pos.z);
    const d = eye.distanceTo(ph);
    const asleep = this.char.action === 'sleep';
    if (!asleep && d < this.R.range * (p.crouching ? 0.75 : 1)) {
      const a = Math.atan2(ph.x - eye.x, ph.z - eye.z);
      const inCone = Math.abs(angDiff(this.yaw, a)) < this.R.fov / 2 || d < 1.4;
      if (inCone && g.level.los(eye, ph)) this.sees = true;
    }
    if (this.sees) {
      this.offense = g.offenseFor(this, d);
      this.lastSeen.copy(p.pos);
    }
    // bodies
    if (!asleep && this.state !== 'chase') for (const n of g.npcs) {
      if (n === this || !n.isDown || n.hidden || n.carried || this.noticedBodies.has(n)) continue;
      const bp = n.bodyPos(_v3);
      const db = bp.distanceTo(eye);
      if (db > this.R.range) continue;
      const a = Math.atan2(bp.x - eye.x, bp.z - eye.z);
      if (Math.abs(angDiff(this.yaw, a)) > this.R.fov / 2 && db > 2) continue;
      if (!g.level.los(eye, bp.clone().setY(bp.y + 0.2))) continue;
      this.noticedBodies.add(n);
      this._foundBody(n);
      break;
    }
  }
  _foundBody(n) {
    const g = this.g;
    if (this.role === 'guard') {
      this.bark(pick(['A BODY?! Code red!', 'Man down! MAN DOWN!', 'Is he... napping? No. CODE RED!']), 3);
      this.setState('investigate'); this.interest = n.bodyPos().clone(); this.goTo(this.interest, this.R.run * 0.8);
      g.raiseAlarm(this, n.bodyPos().clone(), 'body', n);
    } else {
      this.bark(pick(['AAAH! Somebody help!', 'SECURITY! There\'s a body!', 'Oh my monocle!']), 3);
      this.setState('panic');
      g.raiseAlarm(this, n.bodyPos().clone(), 'body', n);
    }
  }
  hear(pos, kind, radius) {
    if (this.isDown || this.hidden || this.ignore || this.state === 'chase' || this.state === 'panic' || this.state === 'scripted') return;
    if (this.pos.distanceTo(pos) > radius) return;
    if (this.char.action === 'sleep' && kind !== 'loud') return;
    if (this.role === 'target' && this.task && this.task.busy) return; // mid-routine (often mid-accident): no "Good heavens!" from a man about to be a ghost
    if (kind === 'loud' || kind === 'crash') { this.char.setExpression('shock', 1.5); this.bark(pick(['What was that?!', 'Huh?!', 'Good heavens!']), 3); }
    this.interest = pos.clone();
    this.setState('distracted');
    this.distractT = 0;
    this.goTo(this.interest, this.R.speed * 1.3);
    if (kind === 'coin') this.bark(pick(['Ooh, money!', 'Is that a coin?', 'Finders keepers!']), 4);
    else if (kind === 'squeak') this.bark(pick(['...a duck?', 'Squeak?', 'Who brought a duck?']), 4);
    else this.bark(pick(['Hm?', 'What\'s that?', 'Hello?']), 4);
  }

  setState(s) {
    if (this.state === s) return;
    const prev = this.state; this.state = s; this.stateT = 0;
    if (s === 'chase' || s === 'panic' || s === 'investigate' || s === 'distracted' || s === 'flee') { this.char.stop(); this.task = null; }
    if (s === 'routine' && prev !== 'routine') { this.char.setExpression('neutral'); this.ri = Math.max(0, this.ri - 1); }
  }

  // ---------------------------------------------------------------- damage
  knockout(impulse, o = {}) {
    if (this.dead) return;
    if (this.role === 'target' && o.lethal) return this.kill(o.cause || 'sloppy', impulse, o);
    this.ko = true; this.koT = o.dur ?? 55; this.state = 'ko'; this.task = null; this.stopMove();
    this.char.setExpression('dead', 999);
    this.char.startRagdoll(impulse || new THREE.Vector3(0, 1, 0), { collide: this.ragCollide, floor: this.ragFloor, onImpact: (v, p) => this._impact(v, p), spin: o.spin ?? 2 });
    this.g.hud.clearMeter(this);
    this.starsT = 0;
    this.g.onKnockout && this.g.onKnockout(this, o);
  }
  kill(cause, impulse, o = {}) {
    if (this.dead) return;
    this.dead = true; this.ko = false; this.state = 'dead'; this.task = null; this.stopMove();
    this.char.setExpression('dead', 999); this.char.setMouth && this.char.setMouth('o');
    if (!o.noRagdoll) this.char.startRagdoll(impulse || new THREE.Vector3(0, 1, 0), { collide: this.ragCollide, floor: this.ragFloor, onImpact: (v, p) => this._impact(v, p), spin: o.spin ?? 3, gravity: o.gravity });
    this.g.hud.clearMeter(this);
    this.g.onDeath(this, cause, o);
  }
  _impact(v, p) {
    if (v > 3) { audio.play(v > 7 ? 'thud' : 'bonk', { vol: Math.min(1, v / 10) }); this.g.particles.puff(p, 4, '#ffffff', 0.25); }
    if (this.role === 'target' && !this.dead && v > (this.fatalImpact || 13)) this.kill('fall');
  }
  wake() {
    const rd = this.char.ragdoll; if (!rd) return;
    const c = rd.center;
    this.pos.set(c.x, this.g.level.ground(c.x, c.z, c.y + 0.5), c.z);
    const ch = rd.p[1]; this.yaw = Math.atan2(ch.x - c.x, ch.z - c.z) + Math.PI;
    this.char.stopRagdoll(); this.ko = false;
    this.char.root.updateMatrixWorld(true);
    this.char.setExpression('angry', 4);
    this.g.particles.puff(_v.copy(this.pos).setY(this.pos.y + 0.6), 10);
    this.bark(pick(['Ugh... who did that?!', 'My head... INTRUDER!', 'I\'m awake! I wasn\'t sleeping!']), 3);
    this.setState('investigate'); this.interest = this.pos.clone(); this.alert = 0.5;
    this.g.raiseAlarm(this, this.pos.clone(), 'woke');
  }
  hide() { this.hidden = true; this.root.visible = false; this.g.hud.clearMeter(this); if (this.char.ragdoll) this.char.ragdoll.sleep = 99; }

  // ---------------------------------------------------------------- update
  update(dt) {
    const g = this.g, p = g.player;
    this.barkT -= dt; this.sayT -= dt; this.stateT = (this.stateT || 0) + dt;
    if (this.hidden) return;
    const camD = g.camera.position.distanceTo(this.pos);
    // far NPCs update animation at a lower rate
    this._animAcc = (this._animAcc || 0) + dt;
    const animEvery = camD > 30 ? 0.1 : camD > 18 ? 0.05 : 0;
    if (this.state === 'ko' || this.state === 'dead') {
      if (this.state === 'ko' && !this.carried) { this.koT -= dt; if (this.koT <= 0 && !this.hidden) { this.wake(); } }
      this.starsT = (this.starsT || 0) + dt;
      if (this.state === 'ko' && this.starsT > 0.35 && camD < 20) { this.starsT = 0; const hp = this.headPos(); g.particles.emit({ pos: [hp.x, hp.y + 0.25, hp.z], n: 1, tile: 2, colors: ['#ffd23f'], size: 0.12, speed: 0.5, dir: [0, 0.5, 0], spread: 1, life: 0.7, gravity: 0 }); }
      if (this.state === 'ko' && Math.random() < dt * 0.5 && camD < 15) g.particles.zzz(this.headPos().add(_v.set(0, 0.3, 0)));
      this._waterCheck(dt);
      this.char.update(dt, g.camera.position);
      return;
    }
    // perception at 10Hz
    this.percT -= dt;
    if (this.percT <= 0) { this.percT = 0.1; this._perceive(); }
    this._think(dt);
    this.root.rotation.y = this.yaw;
    if (this.lookTarget) this.char.lookAtPoint = this.lookTarget;
    if (animEvery === 0 || this._animAcc >= animEvery) { this.char.update(this._animAcc, g.camera.position); this._animAcc = 0; }
    this._waterCheck(dt);
  }
  _waterCheck(dt) {
    const g = this.g; if (!g.waterLevelAt) return;
    const c = this.char.ragdoll ? this.char.ragdoll.center : this.pos;
    const w = g.waterLevelAt(c.x, c.z);
    if (w !== null && c.y < w - 0.1) {
      if (!this.wet) { this.wet = true; g.particles.splash(_v.set(c.x, w, c.z), 40); audio.play('splash'); g.onSplash && g.onSplash(this); }
      if (this.char.ragdoll) { // buoyancy: float
        const rd = this.char.ragdoll;
        for (let i = 0; i < rd.n; i++) if (rd.p[i].y < w - 0.15) { rd.p[i].y += (w - 0.15 - rd.p[i].y) * 0.08; rd.o[i].lerp(rd.p[i], 0.1); }
        rd.sleep = 0;
      }
      this.drowning += dt;
      if (Math.random() < dt * 3) g.particles.bubbles(_v.set(c.x, w, c.z), 2);
    } else this.wet = false;
  }

  _think(dt) {
    const g = this.g, p = g.player;
    // suspicion meter
    const off = this.sees ? this.offense : 0;
    if (off > 0) {
      const d = this.pos.distanceTo(p.pos);
      const rate = off * this.R.gain * (1.8 / Math.max(1, d / 2.5)) * (g.difficulty || 1);
      this.susp = Math.min(1.2, this.susp + rate * dt);
      this.lookTarget = p.pos.clone().setY(p.pos.y + 1.4);
      if (off >= 3 && d < this.R.range) this.susp = 1.2;
    } else { this.susp = Math.max(0, this.susp - dt * (this.state === 'routine' ? 0.25 : 0.12)); if (!this.sees) this.lookTarget = null; }
    g.hud.meter(this, this.susp, this.state === 'chase' || this.state === 'alerted');

    if (this.susp >= 1 && this.state !== 'chase' && this.state !== 'panic' && this.state !== 'flee') {
      if (off >= 2 || (this.warned && off > 0) || (this.role === 'guard' && g.security >= 2 && off > 0)) {
        if (this.role === 'guard') { this.setState('chase'); this.bark(pick(['FREEZE!', 'STOP RIGHT THERE!', 'Intruder! GET HIM!', 'Hey! HALT!']), 2); g.raiseAlarm(this, p.pos.clone(), 'spotted'); audio.play('alert'); }
        else if (this.role === 'target') { this.setState('flee'); this.bark(pick(['ASSASSIN! Guards!!', 'Not today! Not my monocle!', 'GUARDS! GUAAARDS!']), 2); g.raiseAlarm(this, p.pos.clone(), 'spotted'); audio.play('alert'); }
        else { this.setState('panic'); this.bark(pick(['AAAAH!', 'HELP! SECURITY!', 'He\'s got a weapon!', 'Somebody call a butler!']), 2); g.raiseAlarm(this, p.pos.clone(), 'spotted'); }
      } else if (off > 0 && !this.warned) {
        this.warned = true; this.warnT = 0;
        if (this.role === 'guard') { this.setState('confront'); this.bark(pick(['Hey! You can\'t be here!', 'Staff only, pal. Out.', 'Hold it. Where do you think you\'re going?']), 3); audio.play('suspicious'); }
        else { this.bark(pick(['Um... excuse me?', 'Should you be here?', 'I\'m telling security...']), 4); this.susp = 0.7; if (this.role !== 'target') g.reportSuspicious(this, p.pos.clone()); }
      }
    }
    if (this.warned) { this.warnT += dt; if (this.warnT > 20) this.warned = false; }
    switch (this.state) {
      case 'routine': this._runTask(dt); break;
      case 'scripted': if (this.script) this.script(this, dt); this._move(dt); break;
      case 'distracted': {
        const arrived = this._move(dt);
        if (arrived) {
          this.distractT += dt; this.char.play('search');
          if (this.distractT > 4.5) { this.char.stop(); this.char.play('shrug'); if (this.distractT > 5.5) { this.char.stop(); this.setState('routine'); this.g.onDistractEnd && this.g.onDistractEnd(this); } }
          if (this.onDistracted) { this.onDistracted(this); }
        }
        break;
      }
      case 'confront': {
        this.facePoint(p.pos, dt);
        const d = this.pos.distanceTo(p.pos);
        if (d > 2.0) { if (!this.moving || this.stateT % 1 < dt) this.goTo(p.pos, this.R.speed * 1.4); this._move(dt); } else { this.stopMove(); this._move(dt); this.char.play('point'); }
        const z = g.level.zoneAt(p.pos);
        const stillBad = this.sees && this.offense > 0;
        if (!stillBad && this.stateT > 2) { this.char.stop(); this.setState('routine'); this.bark('And stay out!', 3); }
        else if (this.stateT > 7 && stillBad) { this.setState('chase'); this.bark('That\'s it! You\'re coming with me!', 2); g.raiseAlarm(this, p.pos.clone(), 'spotted'); audio.play('alert'); }
        void z;
        break;
      }
      case 'investigate': {
        const arrived = this.interest ? (this.moving ? this._move(dt) : true) : true;
        if (arrived) { this.char.play('search'); if (this.stateT > 8) { this.char.stop(); this.setState('routine'); this.alert = 0; } }
        break;
      }
      case 'chase': {
        const d = this.pos.distanceTo(p.pos);
        if (this.sees) { this.lostT = 0; } else this.lostT += dt;
        if (!this.moving || this.stateT % 0.5 < dt) this.goTo(this.sees ? p.pos : this.lastSeen, this.R.run);
        this.char.play('chase');
        this._move(dt);
        if (d < 1.15 && this.sees && !p.frozen) g.busted(this);
        if (this.lostT > 7) { this.char.stop(); this.setState('investigate'); this.interest = this.lastSeen.clone(); this.bark(pick(['Where\'d he go?', 'I lost him!', 'Search the area!']), 3); }
        break;
      }
      case 'panic': {
        if (!this.moving) {
          if (this.stateT > 9) { this.char.stop(); this.setState('routine'); break; }
          // run away from the player
          const away = _v.subVectors(this.pos, p.pos).setY(0).normalize().multiplyScalar(8).add(this.pos);
          const tgt = g.level.randomWalkable(away.x, away.z, 4);
          if (tgt && this.stateT < 6) this.goTo(tgt, this.R.run); else this.char.play('cower');
        }
        this._move(dt);
        if (Math.random() < dt * 2) g.particles.sweat(_v.set(this.pos.x, this.pos.y + 1.8, this.pos.z));
        break;
      }
      case 'flee': {
        if (!this.moving) { const s = g.spot(this.fleeSpot || 'escape'); if (s && s.distanceTo(this.pos) > 1) this.goTo(s, this.R.run); else { this.char.play('cower'); } }
        this._move(dt);
        if (this.stateT > 25 && g.security < 3) { this.setState('routine'); }
        break;
      }
      default: this._move(dt);
    }
  }
}
export function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
export { ITEMS };
