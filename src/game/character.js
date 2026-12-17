// Character runtime: skinned sculpted body + head + googly eyes + procedural
// animation + verlet ragdoll. Used for the player (3rd person / selfies), NPCs,
// targets and statues.
import * as THREE from 'three';
import { getManifest, paintedGeometry, sculptMaterial, sculptMesh, statueMaterial } from '../engine/sculpts.js';
import { CAST } from '../sculpt/cast.js';
import { BONES, BONE_PARENT } from '../sculpt/charbuilder.js';

const BI = Object.fromEntries(BONES.map((n, i) => [n, i]));
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------- shared eye resources
let eyeRes = null;
function eyeResources() {
  if (eyeRes) return eyeRes;
  eyeRes = {
    sclera: new THREE.SphereGeometry(1, 28, 18),
    pupil: new THREE.SphereGeometry(1, 20, 12),
    glint: new THREE.SphereGeometry(1, 8, 6),
    rim: new THREE.TorusGeometry(1, 0.06, 8, 32),
    scleraMat: new THREE.MeshPhysicalMaterial({ color: 0xfbfbf7, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }),
    pupilMat: new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.35 }),
    glintMat: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    statueEye: null,
  };
  return eyeRes;
}

const ITEM_GRIP = {
  // offset (in hand-local, fingers -Y, thumb +Z) where items sit, and item rotation
  default: { p: [0, -0.07, 0.0], r: [0, 0, 0] },
};

export class Character {
  constructor(key, opts = {}) {
    const spec = typeof key === 'string' ? CAST[key] : key;
    this.key = typeof key === 'string' ? key : 'custom';
    this.spec = spec;
    this.palette = Object.assign({}, spec.palette, opts.palette || {});
    this.statue = !!opts.statue;
    const man = getManifest();
    const bdef = man.bodies[spec.body];
    this.bdef = bdef;
    this.root = new THREE.Group();
    this.root.name = 'char_' + this.key;
    this.model = new THREE.Group(); // offset group for ragdoll / sitting
    this.root.add(this.model);
    // skeleton
    this.bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
    const J = bdef.joints;
    this.rest = BONES.map(n => new THREE.Vector3(...J[n]));
    BONES.forEach((n, i) => {
      const p = BONE_PARENT[i];
      if (p >= 0) { this.bones[p].add(this.bones[i]); this.bones[i].position.copy(this.rest[i]).sub(this.rest[p]); }
      else this.bones[i].position.copy(this.rest[i]);
    });
    this.model.add(this.bones[0]);
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    const mat = this.statue ? statueMaterial() : sculptMaterial();
    this.mat = mat;
    this.bodyMesh = new THREE.SkinnedMesh(paintedGeometry('body_' + spec.body, this.palette), mat);
    this.bodyLod = new THREE.SkinnedMesh(paintedGeometry('body_' + spec.body + '_lod', this.palette), mat);
    for (const m of [this.bodyMesh, this.bodyLod]) {
      m.castShadow = true; m.frustumCulled = false;
      this.model.add(m); m.bind(this.skeleton, new THREE.Matrix4());
    }
    this.bodyLod.visible = false;

    // head frame (head mesh origin at neck joint)
    const hb = this.bones[BI.head];
    this.headFrame = new THREE.Group();
    this.headFrame.position.set(0, J.neck[1] - J.head[1], 0);
    this.headFrame.scale.setScalar(opts.headScale ?? 1.12);
    hb.add(this.headFrame);
    const hdef = man.heads[spec.head];
    this.hdef = hdef;
    const S = hdef.S;
    this.headMesh = this._mesh('head_' + spec.head);
    this.headLod = this._mesh('head_' + spec.head + '_lod'); this.headLod.visible = false;
    this.headFrame.add(this.headMesh, this.headLod);
    this.acc = new THREE.Group(); this.acc.scale.setScalar(S); this.headFrame.add(this.acc);
    if (spec.hair && spec.hair !== 'none') this.acc.add(this.hair = this._mesh('hair_' + spec.hair));
    if (spec.facial && spec.facial !== 'none') { this.facial = this._mesh('facial_' + spec.facial); this.headFrame.add(this.facial); this.facial.scale.setScalar(1); }
    this.hatHolder = new THREE.Group(); this.acc.add(this.hatHolder);
    this.setHat(opts.hat ?? spec.hat);
    if (spec.glasses && spec.glasses !== 'none') {
      const g = this._mesh('glasses_' + spec.glasses);
      g.position.z = hdef.eye[2] / S - 0.155 + hdef.eyeR / S * 0.15;
      g.position.y = hdef.eye[1] / S - 0.255;
      this.acc.add(g); this.glasses = g;
    }
    // brows
    const browName = 'brow_' + (spec.brows === 'angry' ? 'thick' : (spec.brows || 'thick'));
    this.brows = [1, -1].map(s => {
      const b = this._mesh(browName, { castShadow: false });
      b.position.set(s * hdef.brow[0], hdef.brow[1], hdef.brow[2] - 0.004);
      b.rotation.y = s * 0.28;
      this.headFrame.add(b); return b;
    });
    this.browBase = spec.brows === 'angry' ? 0.32 : 0.0;
    // mouth
    this.mouthHolder = new THREE.Group();
    const mp = hdef.mouth;
    this.mouthHolder.position.set(mp[0], mp[1], mp[2] - 0.004);
    _v.set(hdef.mouthN[0], hdef.mouthN[1], hdef.mouthN[2]);
    this.mouthHolder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _v);
    this.headFrame.add(this.mouthHolder);
    this.mouths = {};
    this.baseMouth = opts.mouth || spec.mouth || 'smile';
    this.setMouth(this.baseMouth);
    // googly eyes
    this.eyes = [];
    this._buildEyes(spec.lashes);
    // hands & shoes
    this.handPose = { L: 'relaxed', R: 'relaxed' };
    this.hands = {};
    this.sockets = {};
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1;
      const holder = new THREE.Group();
      holder.rotation.z = s * (90 - bdef.armAngle) * Math.PI / 180;
      holder.scale.setScalar(1.22);
      this.bones[BI['hand' + side]].add(holder);
      const hm = this._mesh('hand_relaxed_' + side);
      holder.add(hm);
      this.hands[side] = { holder, mesh: hm };
      const sock = new THREE.Group(); sock.position.set(s * -0.012, -0.072, 0.0);
      holder.add(sock); this.sockets[side] = sock;
      const shoe = this._mesh('shoe_' + (spec.shoes || 'oxford'));
      this.bones[BI['foot' + side]].add(shoe);
    }
    // animation state
    this.pose = new Float32Array(BONES.length * 3);
    this.target = new Float32Array(BONES.length * 3);
    this.hipOff = new THREE.Vector3(); this.hipOffT = new THREE.Vector3();
    this.phase = Math.random() * 10; this.t = Math.random() * 100;
    this.speed = 0; this.moveStyle = 'walk';
    this.action = null; this.actionT = 0; this.actionW = 0;
    this.look = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, next: 0 };
    this.lookAtPoint = null;
    this.expr = 'neutral'; this.exprT = 0;
    this.talking = 0; this.blinkT = 2 + Math.random() * 3;
    this.ragdoll = null;
    this.lodLevel = 0;
    this.held = { L: null, R: null };
    this.prevHeadPos = new THREE.Vector3(); this.prevHeadVel = new THREE.Vector3(); this.headAcc = new THREE.Vector3();
    this.gestureT = 0; this.gesture = [0, 0, 0, 0];
    this.seatY = 0;
    this.statueMode = this.statue;
    if (this.statue) this._applyStatue();
    this.update(0.016);
  }

  _mesh(name, o = {}) {
    return sculptMesh(name, this.palette, { material: this.statue ? statueMaterial() : undefined, castShadow: o.castShadow ?? true });
  }

  _applyStatue() {
    this.root.traverse(o => { if (o.isMesh && o !== this.eyes?.[0]) o.material = statueMaterial(); });
  }

  setHat(type) {
    this.hatHolder.clear();
    this.hatType = type;
    if (type && type !== 'none') { this.hat = this._mesh('hat_' + type); this.hatHolder.add(this.hat); } else this.hat = null;
  }

  setMouth(kind) {
    if (this.mouthKind === kind) return;
    this.mouthKind = kind;
    for (const k in this.mouths) this.mouths[k].visible = false;
    if (!this.mouths[kind]) {
      const m = this._mesh('mouth_' + kind, { castShadow: false });
      this.mouthHolder.add(m); this.mouths[kind] = m;
    }
    this.mouths[kind].visible = true;
  }

  _buildEyes(lashes) {
    const R = eyeResources();
    const h = this.hdef; const r = h.eyeR;
    for (const s of [1, -1]) {
      const g = new THREE.Group();
      g.position.set(s * h.eye[0], h.eye[1], h.eye[2]);
      g.rotation.y = s * 0.22; g.rotation.x = -0.06;
      const scl = new THREE.Mesh(R.sclera, this.statue ? statueMaterial() : R.scleraMat);
      scl.scale.set(r, r, r * 0.62); scl.castShadow = false;
      g.add(scl);
      const pupil = new THREE.Mesh(R.pupil, this.statue ? statueMaterial() : R.pupilMat);
      const pr = r * 0.42;
      pupil.scale.set(pr, pr, pr * 0.25);
      g.add(pupil);
      const glint = new THREE.Mesh(R.glint, R.glintMat);
      glint.scale.setScalar(r * 0.12);
      glint.position.set(-r * 0.32, r * 0.36, r * 0.62 * 0.86);
      if (!this.statue) g.add(glint);
      if (lashes) {
        const l = this._mesh('lashes', { castShadow: false });
        l.position.set(s * r * 0.15, r * 0.9, r * 0.25); l.rotation.z = -s * 0.35;
        g.add(l);
      }
      this.headFrame.add(g);
      this.eyes.push({ g, pupil, scl, s, r, pr, p: new THREE.Vector2(0, -0.2 * r), v: new THREE.Vector2(), maxR: r - pr * 0.95, scale: 1 });
    }
  }

  // ---------------------------------------------------------------- items
  hold(side, obj, rot = [0, 0, 0], pos = [0, 0, 0]) {
    const sock = this.sockets[side];
    if (this.held[side]) sock.remove(this.held[side]);
    this.held[side] = obj;
    if (obj) { obj.position.set(...pos); obj.rotation.set(...rot); sock.add(obj); }
  }
  setHandPose(side, pose) {
    if (this.handPose[side] === pose) return;
    this.handPose[side] = pose;
    const h = this.hands[side];
    h.mesh.geometry = paintedGeometry('hand_' + pose + '_' + side, this.palette);
  }

  setLod(level) {
    if (level === this.lodLevel) return;
    this.lodLevel = level;
    this.bodyMesh.visible = level === 0; this.bodyLod.visible = level !== 0;
    this.headMesh.visible = level === 0; this.headLod.visible = level !== 0;
    this.eyes.forEach(e => { e.g.children[2] && (e.g.children[2].visible = level === 0); });
  }

  // distant characters stop casting shadows (their shadow is a few texels anyway)
  setShadow(on) {
    if (on === this._shadowOn) return;
    this._shadowOn = on;
    if (!this._casters) { this._casters = []; this.model.traverse(o => { if (o.isMesh && o.castShadow) this._casters.push(o); }); }
    for (const m of this._casters) m.castShadow = on;
  }

  // ---------------------------------------------------------------- animation API
  setMove(speed, style = 'walk') { this.speed = speed; this.moveStyle = style; }
  play(action, opts = {}) {
    if (this.action !== action) { this.action = action; this.actionT = 0; this.actionOpts = opts; }
  }
  stop() { this.action = null; }
  setExpression(e, dur = 0) { this.expr = e; this.exprT = dur; }
  say(dur) { this.talking = Math.max(this.talking, dur); }

  _set(b, x, y, z) { const i = BI[b] * 3; this.target[i] = x; this.target[i + 1] = y; this.target[i + 2] = z; }
  _addT(b, x, y, z) { const i = BI[b] * 3; this.target[i] += x; this.target[i + 1] += y; this.target[i + 2] += z; }

  _computeTargetPose(dt) {
    const T = this.target; T.fill(0);
    const t = this.t;
    const sp = this.speed;
    const style = this.moveStyle;
    const female = this.bdef.female;
    const chubby = this.spec.body === 'smoking' || this.spec.body === 'chef';
    const lower = chubby ? 0.18 : (female ? 0.16 : 0.33);
    // locomotion
    const run = clamp((sp - 2.2) / 2.0, 0, 1);
    const moving = clamp(sp / 0.6, 0, 1);
    let freq = sp < 0.05 ? 0 : (style === 'sneak' ? 1.2 : 1.55 + sp * 0.32);
    if (style === 'waddle') freq *= 1.25;
    this.phase += dt * freq * Math.PI * 2 * (sp > 0.05 ? 1 : 0);
    const ph = this.phase;
    const sn = Math.sin(ph), cs = Math.cos(ph);
    const legA = (style === 'sneak' ? 0.32 : 0.42 + 0.45 * run) * moving * (chubby ? 0.75 : 1);
    const kneeA = (0.55 + 0.7 * run) * moving;
    const swingL = Math.max(0, Math.cos(ph - 0.35)), swingR = Math.max(0, Math.cos(ph + Math.PI - 0.35));
    this.hipOffT.set(0, 0, 0);
    // legs
    this._set('thighL', -legA * sn, 0, 0);
    this._set('thighR', legA * sn, 0, 0);
    this._set('kneeL', kneeA * Math.pow(swingL, 1.6) + 0.05 * moving, 0, 0);
    this._set('kneeR', kneeA * Math.pow(swingR, 1.6) + 0.05 * moving, 0, 0);
    this._set('footL', -T[BI.thighL * 3] * 0.6 - T[BI.kneeL * 3] * 0.7, 0, 0);
    this._set('footR', -T[BI.thighR * 3] * 0.6 - T[BI.kneeR * 3] * 0.7, 0, 0);
    // hips & spine
    const bob = (0.035 + 0.04 * run) * moving;
    this.hipOffT.y = -bob * Math.abs(cs) + bob * 0.5;
    this.hipOffT.x = sn * 0.018 * moving * (style === 'waddle' ? 2.5 : 1);
    this._set('hips', 0, sn * 0.12 * moving, (style === 'waddle' ? sn * 0.12 : sn * 0.04) * moving);
    this._set('spine', 0.04 + 0.12 * run + (style === 'sneak' ? 0.25 : 0), -sn * 0.08 * moving, -sn * 0.03 * moving);
    this._set('chest', 0.02, -sn * 0.1 * moving, 0);
    this._set('neck', 0, 0, 0);
    this._set('head', -0.05 - 0.1 * run, sn * 0.04 * moving, sn * 0.06 * moving * (style === 'waddle' ? 1.6 : 1));
    if (style === 'sneak') { this.hipOffT.y -= 0.12; this._addT('thighL', -0.5, 0, 0); this._addT('thighR', -0.5, 0, 0); this._addT('kneeL', 0.8, 0, 0); this._addT('kneeR', 0.8, 0, 0); this._addT('footL', -0.3, 0, 0); this._addT('footR', -0.3, 0, 0); }
    // arms
    const armA = (0.35 + 0.55 * run) * moving;
    const elb = -(0.22 + 0.25 * moving + 0.9 * run);
    if (style === 'panic') {
      const f = t * 14;
      this._set('shoulderL', -0.3 + Math.sin(f) * 0.4, 0, 1.9 + Math.sin(f * 1.3) * 0.35);
      this._set('shoulderR', -0.3 + Math.cos(f) * 0.4, 0, -1.9 - Math.cos(f * 1.2) * 0.35);
      this._set('elbowL', -0.6 + Math.sin(f * 1.7) * 0.4, 0, 0); this._set('elbowR', -0.6 + Math.cos(f * 1.6) * 0.4, 0, 0);
    } else if (style === 'sneak') {
      this._set('shoulderL', -0.5 + armA * sn * 0.3, 0, -lower * 0.5); this._set('shoulderR', -0.5 - armA * sn * 0.3, 0, lower * 0.5);
      this._set('elbowL', -1.2, 0, 0); this._set('elbowR', -1.2, 0, 0);
    } else {
      this._set('shoulderL', armA * sn, 0, -lower + 0.06 * run); this._set('shoulderR', -armA * sn, 0, lower - 0.06 * run);
      this._set('elbowL', elb, 0, 0); this._set('elbowR', elb, 0, 0);
    }
    this._set('handL', 0, 0, female ? 0.1 : 0); this._set('handR', 0, 0, female ? -0.1 : 0);
    // idle layer
    const idle = 1 - moving;
    if (idle > 0) {
      const br = Math.sin(t * 1.3);
      this._addT('chest', br * 0.025 * idle, 0, 0);
      this._addT('shoulderL', br * 0.02 * idle, 0, Math.sin(t * 0.7) * 0.02 * idle);
      this._addT('shoulderR', br * 0.02 * idle, 0, -Math.sin(t * 0.7) * 0.02 * idle);
      this.hipOffT.x += Math.sin(t * 0.45) * 0.012 * idle;
      this._addT('hips', 0, 0, Math.sin(t * 0.45) * 0.03 * idle);
      this._addT('thighL', 0, 0, -Math.sin(t * 0.45) * 0.03 * idle); this._addT('thighR', 0, 0, -Math.sin(t * 0.45) * 0.03 * idle);
    }
    // action layer
    if (this.action) this._actionPose(dt);
    // head look
    const L = this.look;
    if (this.lookAtPoint) {
      this.bones[BI.neck].getWorldPosition(_v);
      _v2.copy(this.lookAtPoint).sub(_v);
      this.root.getWorldQuaternion(_q).invert();
      _v2.applyQuaternion(_q);
      L.tyaw = clamp(Math.atan2(_v2.x, _v2.z), -1.1, 1.1);
      L.tpitch = clamp(-Math.atan2(_v2.y, Math.hypot(_v2.x, _v2.z)), -0.5, 0.6);
    } else if (this.t > L.next) {
      L.next = this.t + 1.5 + Math.random() * 3.5;
      if (Math.random() < 0.6) { L.tyaw = (Math.random() - 0.5) * 1.2; L.tpitch = (Math.random() - 0.5) * 0.3; } else { L.tyaw = 0; L.tpitch = 0; }
    }
    L.yaw = damp(L.yaw, L.tyaw, 5, dt); L.pitch = damp(L.pitch, L.tpitch, 5, dt);
    this._addT('neck', L.pitch * 0.4, L.yaw * 0.4, 0);
    this._addT('head', L.pitch * 0.6, L.yaw * 0.6, 0);
    this._addT('chest', 0, L.yaw * 0.15, 0);
  }

  _actionPose(dt) {
    const a = this.action, t = this.t, at = this.actionT;
    const lower = 0.3;
    const S = (b, x, y, z) => this._set(b, x, y, z);
    switch (a) {
      case 'carry': // tray in front
        S('shoulderL', -0.75, 0, -0.05); S('shoulderR', -0.75, 0, 0.05);
        S('elbowL', -1.25, 0.25, 0); S('elbowR', -1.25, -0.25, 0);
        S('handL', 0, 0, 1.1); S('handR', 0, 0, -1.1);
        break;
      case 'talk': {
        if (t > this.gestureT) { this.gestureT = t + 0.6 + Math.random() * 0.9; this.gesture = [Math.random(), Math.random(), Math.random(), Math.random()]; }
        const g = this.gesture;
        S('shoulderL', -0.25 - g[0] * 0.6, 0, -0.2 + g[1] * 0.4); S('shoulderR', -0.25 - g[2] * 0.6, 0, 0.2 - g[3] * 0.4);
        S('elbowL', -0.6 - g[1] * 0.8, 0, 0); S('elbowR', -0.6 - g[3] * 0.8, 0, 0);
        S('handL', 0, 0, 0.5); S('handR', 0, 0, -0.5);
        this._addT('head', Math.sin(t * 7) * 0.05, 0, Math.sin(t * 3) * 0.06);
        break;
      }
      case 'phone':
        S('shoulderR', -0.35, 0, -1.35); S('elbowR', -2.3, 0, 0); S('handR', 0, 0.3, -0.6);
        this._addT('head', 0.05, 0, -0.15);
        break;
      case 'drink': {
        const k = (Math.sin(at * 1.2) > 0.6) ? 1 : 0.35;
        S('shoulderR', -0.5 - 0.3 * k, 0, 0.05); S('elbowR', -1.6 - 0.6 * k, -0.3, 0); S('handR', 0, 0, -0.8);
        this._addT('head', -0.25 * (k - 0.35), 0, 0);
        break;
      }
      case 'eat': {
        const k = Math.max(0, Math.sin(at * 2.2));
        S('shoulderR', -0.6 - 0.35 * k, 0, 0.1); S('elbowR', -1.4 - 0.8 * k, -0.2, 0); S('handR', 0, 0, -0.9);
        S('shoulderL', -0.5, 0, -0.1); S('elbowL', -1.3, 0.2, 0); S('handL', 0, 0, 0.6);
        this._addT('head', 0.15 - k * 0.2, 0, 0);
        break;
      }
      case 'sit':
        S('thighL', -1.5, 0, -0.08); S('thighR', -1.5, 0, 0.08); S('kneeL', 1.5, 0, 0); S('kneeR', 1.5, 0, 0); S('footL', 0, 0, 0); S('footR', 0, 0, 0);
        this._addT('spine', -0.12, 0, 0);
        this.hipOffT.set(0, (this.actionOpts?.seatY ?? 0.45) - this.bdef.hipY + 0.06, -0.05);
        if (!this.actionOpts?.keepArms) { S('shoulderL', -0.45, 0, -0.15); S('shoulderR', -0.45, 0, 0.15); S('elbowL', -0.9, 0, 0); S('elbowR', -0.9, 0, 0); }
        break;
      case 'sitEat': {
        this.action = 'sit'; this._actionPose(dt); this.action = 'sitEat';
        const k = Math.max(0, Math.sin(at * 2.2));
        S('shoulderR', -0.7 - 0.35 * k, 0, 0.1); S('elbowR', -1.4 - 0.8 * k, -0.2, 0); S('handR', 0, 0, -0.9);
        S('shoulderL', -0.6, 0, -0.1); S('elbowL', -1.3, 0.2, 0);
        this._addT('head', 0.2 - k * 0.25, 0, 0);
        break;
      }
      case 'sleep':
        this.action = 'sit'; this._actionPose(dt); this.action = 'sleep';
        this._addT('head', 0.35, 0, 0.3); this._addT('spine', -0.15, 0, 0);
        S('shoulderL', 0.1, 0, -0.25); S('shoulderR', 0.1, 0, 0.25); S('elbowL', -0.4, 0, 0); S('elbowR', -0.4, 0, 0);
        break;
      case 'admire':
        S('shoulderL', 0.2, 0, 0.35); S('shoulderR', 0.2, 0, -0.35); S('elbowL', -1.8, 0.8, 0); S('elbowR', -1.8, -0.8, 0); S('handL', 0, 0, -0.8); S('handR', 0, 0, 0.8);
        this._addT('chest', -0.1, 0, 0); this._addT('head', -0.25, 0, 0);
        break;
      case 'speech': {
        const k = Math.sin(t * 3);
        S('shoulderR', -0.6, 0, -1.9 - k * 0.2); S('elbowR', -0.4 + k * 0.2, 0, 0);
        S('shoulderL', -0.4, 0, -0.1); S('elbowL', -1.6, 0.6, 0);
        this._addT('head', -0.12, 0, 0);
        break;
      }
      case 'wave': {
        const k = Math.sin(t * 10);
        S('shoulderR', -0.2, 0, -2.1); S('elbowR', -0.3, 0, k * 0.5); S('handR', 0, 0, k * 0.3);
        break;
      }
      case 'point': S('shoulderR', -1.45, 0, 0.1); S('elbowR', -0.1, 0, 0); break;
      case 'cheer': { const k = Math.sin(t * 9); S('shoulderL', -0.3, 0, 2.3 + k * 0.15); S('shoulderR', -0.3, 0, -2.3 - k * 0.15); S('elbowL', -0.3, 0, 0); S('elbowR', -0.3, 0, 0); this.hipOffT.y += Math.abs(k) * 0.05; break; }
      case 'clap': { const k = Math.sin(t * 16); S('shoulderL', -0.9, 0, -0.1 + k * 0.12); S('shoulderR', -0.9, 0, 0.1 - k * 0.12); S('elbowL', -1.1, 0.4, 0); S('elbowR', -1.1, -0.4, 0); S('handL', 0, 0, 1.2); S('handR', 0, 0, -1.2); break; }
      case 'stir': {
        const k = t * 3;
        S('shoulderR', -0.8 + Math.sin(k) * 0.12, Math.cos(k) * 0.15, 0.15); S('elbowR', -1.2, -0.2, 0);
        S('shoulderL', -0.7, 0, -0.15); S('elbowL', -1.1, 0.2, 0);
        this._addT('spine', 0.15, 0, 0); this._addT('head', 0.25, 0, 0);
        break;
      }
      case 'rake': {
        const k = Math.sin(t * 2.5);
        S('shoulderR', -0.9 + k * 0.4, 0, 0.1); S('shoulderL', -0.6 + k * 0.4, 0, -0.1); S('elbowR', -0.6, 0, 0); S('elbowL', -1.0, 0, 0);
        this._addT('spine', 0.25 + k * 0.08, 0, 0);
        break;
      }
      case 'guard': // hands behind back
        S('shoulderL', 0.42, 0, -0.12); S('shoulderR', 0.42, 0, 0.12); S('elbowL', -0.7, -0.5, 0); S('elbowR', -0.7, 0.5, 0);
        this._addT('chest', -0.05, 0, 0);
        break;
      case 'radio':
        S('shoulderL', -0.5, 0, 0.9); S('elbowL', -2.1, 0, 0); this._addT('head', 0.15, 0.4, 0);
        break;
      case 'search': {
        const k = Math.sin(t * 1.2);
        S('shoulderR', -1.2, 0, 0.0); S('elbowR', -0.4, 0, 0); this._addT('chest', 0, k * 0.4, 0); this._addT('head', 0, k * 0.5, 0);
        break;
      }
      case 'aim': S('shoulderR', -1.5, 0, 0.15); S('elbowR', -0.05, 0, 0); S('shoulderL', -1.35, 0, -0.45); S('elbowL', -0.4, 0.5, 0); break;
      case 'cower':
        this.hipOffT.y -= 0.25; S('thighL', -1.2, 0, -0.1); S('thighR', -1.2, 0, 0.1); S('kneeL', 1.9, 0, 0); S('kneeR', 1.9, 0, 0);
        S('shoulderL', -1.8, 0, 0.4); S('shoulderR', -1.8, 0, -0.4); S('elbowL', -2.0, 0, 0); S('elbowR', -2.0, 0, 0); this._addT('spine', 0.45, 0, 0); this._addT('head', 0.4, 0, 0);
        break;
      case 'dance': {
        const k = Math.sin(t * 7), k2 = Math.sin(t * 3.5);
        this.hipOffT.x += k2 * 0.05; this.hipOffT.y += Math.abs(k) * 0.04;
        this._addT('hips', 0, 0, k2 * 0.15); this._addT('chest', 0, 0, -k2 * 0.18);
        S('shoulderL', -0.4, 0, 1.2 + k * 0.6); S('shoulderR', -0.4, 0, -1.2 + k * 0.6); S('elbowL', -1.2, 0, 0); S('elbowR', -1.2, 0, 0);
        this._addT('head', 0, 0, k2 * 0.2);
        break;
      }
      case 'conga': {
        const k = Math.sin(t * 7);
        S('shoulderL', -1.3, 0, -0.2); S('shoulderR', -1.3, 0, 0.2); S('elbowL', -0.3, 0, 0); S('elbowR', -0.3, 0, 0);
        this._addT('hips', 0, 0, k * 0.2); this.hipOffT.x += k * 0.05;
        break;
      }
      case 'shrug': S('shoulderL', -0.3, 0, 0.6); S('shoulderR', -0.3, 0, -0.6); S('elbowL', -1.5, 0.6, 0); S('elbowR', -1.5, -0.6, 0); S('handL', 0, 0, -0.7); S('handR', 0, 0, 0.7); this._addT('head', 0, 0, 0.2); break;
      case 'facepalm': S('shoulderR', -1.0, 0, 0.3); S('elbowR', -2.3, -0.3, 0); this._addT('head', 0.3, 0, 0); break;
      case 'selfie': S('shoulderR', -1.5, 0.2, -0.6); S('elbowR', -0.15, 0, 0); S('shoulderL', -0.2, 0, 0.6); S('elbowL', -1.3, 0, 0); this._addT('head', 0, -0.25, 0.25); break;
      case 'thumbsup': S('shoulderR', -1.0, 0, 0.0); S('elbowR', -1.2, 0, 0); break;
      case 'type': S('shoulderL', -0.65, 0, -0.1); S('shoulderR', -0.65, 0, 0.1); S('elbowL', -1.1 + Math.sin(t * 20) * 0.05, 0, 0); S('elbowR', -1.1 + Math.cos(t * 23) * 0.05, 0, 0); this._addT('head', 0.2, 0, 0); break;
      case 'hiccup': { const k = (t % 1.3) < 0.15 ? 1 : 0; this.hipOffT.y += k * 0.06; this._addT('head', -0.2 * k, 0, 0); break; }
      case 'sneeze': { const ph = at % 3; const k = ph < 1.2 ? ph / 1.2 : (ph < 1.4 ? -1 : 0); this._addT('head', -0.4 * Math.max(0, k) + (k < 0 ? 0.5 : 0), 0, 0); this._addT('spine', k < 0 ? 0.4 : -0.1 * Math.max(0, k), 0, 0); break; }
      case 'chase': S('shoulderR', -0.8, 0, -1.6); S('elbowR', -0.2, 0, 0); break;
      case 'sunbathe':
        S('thighL', -0.2, 0, -0.05); S('thighR', -0.2, 0, 0.05);
        S('shoulderL', 0.3, 0, 2.2); S('shoulderR', 0.3, 0, -2.2); S('elbowL', -1.5, 0, 0); S('elbowR', -1.5, 0, 0);
        break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- per-frame
  update(dt, camPos) {
    this.t += dt; this.actionT += dt;
    if (this.exprT > 0) { this.exprT -= dt; if (this.exprT <= 0) this.expr = 'neutral'; }
    if (camPos) {
      const d = camPos.distanceTo(this.root.position);
      this.setLod(d > 13 ? 1 : 0);
      this.setShadow(d < 17);
    }
    if (this.ragdoll) { this.ragdoll.step(dt); this.ragdoll.apply(); }
    else if (!this.statueMode || this.statueAnim) {
      this._computeTargetPose(dt);
      const k = this.action ? 10 : 12;
      const a = 1 - Math.exp(-k * dt);
      for (let i = 0; i < this.pose.length; i++) this.pose[i] += (this.target[i] - this.pose[i]) * a;
      this.hipOff.lerp(this.hipOffT, a);
      for (let i = 1; i < BONES.length; i++) {
        const b = this.bones[i];
        _e.set(this.pose[i * 3], this.pose[i * 3 + 1], this.pose[i * 3 + 2], 'XYZ');
        b.quaternion.setFromEuler(_e);
      }
      this.bones[BI.hips].position.copy(this.rest[BI.hips]).add(this.hipOff);
    }
    this._face(dt);
    this._googly(dt);
  }

  freezePose() { this.statueMode = true; }

  _face(dt) {
    if (this.statue) return;
    // blinking (squash)
    this.blinkT -= dt;
    let blink = 1;
    if (this.blinkT < 0) { blink = Math.abs(this.blinkT) < 0.07 ? 0.15 : 1; if (this.blinkT < -0.14) this.blinkT = 2 + Math.random() * 4; }
    const e = this.expr;
    const pupS = e === 'shock' ? 0.62 : (e === 'love' ? 1.15 : (e === 'dead' ? 0.0 : 1));
    for (const eye of this.eyes) {
      eye.scale = damp(eye.scale, pupS, 10, dt);
      eye.g.scale.y = damp(eye.g.scale.y, e === 'dead' ? 1 : blink, 30, dt);
      eye.pupil.scale.set(eye.pr * eye.scale, eye.pr * eye.scale, eye.pr * 0.25);
    }
    // brows
    let raise = 0, tilt = this.browBase;
    if (e === 'shock' || e === 'happy') raise = 0.018;
    if (e === 'angry' || e === 'alert') { tilt = 0.45; raise = -0.006; }
    if (e === 'worried' || e === 'suspicious') { tilt = e === 'worried' ? -0.35 : 0.2; raise = 0.008; }
    if (e === 'dead') { tilt = -0.3; raise = 0; }
    this.brows.forEach((b, i) => {
      const s = i === 0 ? 1 : -1;
      b.position.y = damp(b.position.y, this.hdef.brow[1] + raise, 12, dt);
      b.rotation.z = damp(b.rotation.z, -s * tilt * (e === 'suspicious' && i === 1 ? -0.5 : 1), 12, dt);
    });
    // mouth
    let m = this.baseMouth;
    if (e === 'shock' || e === 'alert') m = 'shock';
    else if (e === 'happy') m = 'grin';
    else if (e === 'angry') m = 'teeth';
    else if (e === 'worried' || e === 'sad') m = 'frown';
    else if (e === 'dead') m = 'o';
    else if (e === 'suspicious') m = 'line';
    if (this.talking > 0) {
      this.talking -= dt;
      m = (Math.sin(this.t * 22) + Math.sin(this.t * 13)) > 0.3 ? 'o' : (e === 'angry' ? 'teeth' : 'line');
    }
    this.setMouth(m);
  }

  _googly(dt) {
    if (dt <= 0 || this.statue) return;
    dt = Math.min(dt, 0.05);
    const hb = this.headFrame;
    hb.getWorldPosition(_v);
    const vel = _v3.copy(_v).sub(this.prevHeadPos).divideScalar(dt);
    const acc = _v2.copy(vel).sub(this.prevHeadVel).divideScalar(dt);
    if (acc.length() > 200) acc.setLength(200);
    this.prevHeadPos.copy(_v); this.prevHeadVel.copy(vel);
    for (const eye of this.eyes) {
      eye.g.getWorldQuaternion(_q).invert();
      // pseudo-forces in eye space: gravity (weak) + inertia
      const f = _v.set(0, -9.8 * 0.45, 0).addScaledVector(acc, -0.06).applyQuaternion(_q);
      // gaze spring towards where the character is looking
      const gx = clamp(this.look.yaw * eye.maxR * 0.8 * eye.s * 0 + this.look.yaw * eye.maxR * 0.7, -eye.maxR, eye.maxR);
      const gy = clamp(-this.look.pitch * eye.maxR, -eye.maxR, eye.maxR) - eye.maxR * 0.15;
      const k = this.expr === 'dead' ? 0 : 120;
      eye.v.x += (f.x * 0.02 + (gx - eye.p.x) * k * 0.02) * dt * 50;
      eye.v.y += (f.y * 0.02 + (gy - eye.p.y) * k * 0.02) * dt * 50;
      eye.v.multiplyScalar(Math.exp(-6 * dt));
      eye.p.addScaledVector(eye.v, dt);
      const l = eye.p.length();
      if (l > eye.maxR) {
        eye.p.multiplyScalar(eye.maxR / l);
        const nx = eye.p.x / eye.maxR, ny = eye.p.y / eye.maxR;
        const vn = eye.v.x * nx + eye.v.y * ny;
        if (vn > 0) { eye.v.x -= 1.5 * vn * nx; eye.v.y -= 1.5 * vn * ny; }
      }
      const rr = eye.r, d = eye.p.length() / rr;
      const z = rr * 0.62 * Math.sqrt(Math.max(0, 1 - d * d)) + 0.0006;
      eye.pupil.position.set(eye.p.x, eye.p.y, z);
      // tilt the pupil disc to follow the dome
      eye.pupil.rotation.set(-eye.p.y / rr * 0.9, eye.p.x / rr * 0.9, 0);
    }
  }

  // ---------------------------------------------------------------- ragdoll
  startRagdoll(impulse, opts = {}) {
    if (this.ragdoll) { if (impulse) this.ragdoll.kick(impulse, opts.spin); return this.ragdoll; }
    this.action = null; this.speed = 0;
    this.ragdoll = new Ragdoll(this, opts);
    if (impulse) this.ragdoll.kick(impulse, opts.spin);
    return this.ragdoll;
  }
  stopRagdoll() { this.ragdoll = null; }
  worldPos(boneName, out = new THREE.Vector3()) { return this.bones[BI[boneName]].getWorldPosition(out); }
  dispose() { this.root.removeFromParent(); }
}

// ===================================================================== RAGDOLL
const RP = ['hips', 'chest', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR', 'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR'];
const RPI = Object.fromEntries(RP.map((n, i) => [n, i]));
export class Ragdoll {
  constructor(ch, opts = {}) {
    this.ch = ch;
    this.collide = opts.collide || null; // (pos Vector3, radius) => void (pushes out of walls)
    this.floor = opts.floor || (() => 0);
    this.n = RP.length;
    this.p = []; this.o = [];
    ch.root.updateMatrixWorld(true);
    for (const name of RP) {
      const w = new THREE.Vector3();
      if (name === 'head') { ch.headFrame.getWorldPosition(w); w.y += 0.2 * ch.hdef.S; }
      else if (name === 'chest') { ch.bones[BI.chest].getWorldPosition(w); }
      else if (name.startsWith('hand')) { ch.bones[BI[name]].getWorldPosition(w); }
      else ch.bones[BI[name]].getWorldPosition(w);
      this.p.push(w); this.o.push(w.clone());
    }
    // footL/R: ankle
    this.rad = RP.map(n => n === 'head' ? 0.2 : (n === 'hips' || n === 'chest') ? 0.17 : 0.06);
    this.cons = [];
    const C = (a, b, stiff = 1) => this.cons.push([RPI[a], RPI[b], this.p[RPI[a]].distanceTo(this.p[RPI[b]]), stiff]);
    const torso = ['hips', 'chest', 'shoulderL', 'shoulderR', 'thighL', 'thighR'];
    for (let i = 0; i < torso.length; i++) for (let j = i + 1; j < torso.length; j++) C(torso[i], torso[j]);
    C('chest', 'head'); C('shoulderL', 'head', 0.4); C('shoulderR', 'head', 0.4);
    C('shoulderL', 'elbowL'); C('elbowL', 'handL'); C('shoulderR', 'elbowR'); C('elbowR', 'handR');
    C('thighL', 'kneeL'); C('kneeL', 'footL'); C('thighR', 'kneeR'); C('kneeR', 'footR');
    // soft limits so limbs don't fold through torso
    C('hips', 'kneeL', 0.08); C('hips', 'kneeR', 0.08); C('chest', 'elbowL', 0.05); C('chest', 'elbowR', 0.05);
    this.pins = new Map();
    this.sleep = 0; this.grounded = false; this.impactCb = opts.onImpact || null; this.lastImpact = 0;
    // rest data (model space of the character)
    const J = ch.bdef.joints;
    this.restDir = {};
    const rd = (a, b) => new THREE.Vector3(...J[b]).sub(new THREE.Vector3(...J[a])).normalize();
    for (const s of ['L', 'R']) {
      this.restDir['shoulder' + s] = rd('shoulder' + s, 'elbow' + s);
      this.restDir['elbow' + s] = rd('elbow' + s, 'hand' + s);
      this.restDir['thigh' + s] = rd('thigh' + s, 'knee' + s);
      this.restDir['knee' + s] = rd('knee' + s, 'foot' + s);
    }
    this.time = 0;
    this.gravity = opts.gravity ?? 9.8;
    this.drag = 0.995;
  }
  kick(imp, spin) {
    for (let i = 0; i < this.n; i++) {
      const k = (i === RPI.head || i === RPI.chest) ? 1.15 : 1;
      this.o[i].addScaledVector(imp, -k / 60);
      if (spin) { this.o[i].x -= (Math.random() - 0.5) * spin / 60; this.o[i].z -= (Math.random() - 0.5) * spin / 60; this.o[i].y -= Math.random() * spin * 0.3 / 60; }
    }
    this.sleep = 0;
  }
  pin(name, pos) { this.pins.set(RPI[name], pos); this.sleep = 0; }
  unpin(name) { this.pins.delete(RPI[name]); }
  get center() { return this.p[RPI.hips]; }
  step(dt) {
    if (this.sleep > 2 && this.pins.size === 0) return;
    dt = Math.min(dt, 1 / 30);
    const sub = 2; const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      this.time += h;
      for (let i = 0; i < this.n; i++) {
        const p = this.p[i], o = this.o[i];
        const vx = (p.x - o.x) * this.drag, vy = (p.y - o.y) * this.drag, vz = (p.z - o.z) * this.drag;
        o.copy(p);
        p.x += vx; p.y += vy - this.gravity * h * h; p.z += vz;
      }
      for (let it = 0; it < 6; it++) {
        for (const [a, b, L, st] of this.cons) {
          const pa = this.p[a], pb = this.p[b];
          _v.subVectors(pb, pa); const d = _v.length() || 1e-6;
          const diff = (d - L) / d * 0.5 * st;
          pa.addScaledVector(_v, diff); pb.addScaledVector(_v, -diff);
        }
        for (const [i, pos] of this.pins) { this.p[i].copy(pos); }
        // floor + walls
        let moved = 0;
        for (let i = 0; i < this.n; i++) {
          const p = this.p[i], r = this.rad[i] * 0.6;
          const fy = this.floor(p.x, p.z, p.y) + r;
          if (p.y < fy) {
            const vy = p.y - this.o[i].y;
            if (vy < -0.06 && this.impactCb && this.time - this.lastImpact > 0.25) { this.lastImpact = this.time; this.impactCb(-vy * 60, p); }
            p.y = fy;
            // friction
            this.o[i].x += (p.x - this.o[i].x) * 0.35; this.o[i].z += (p.z - this.o[i].z) * 0.35;
            this.o[i].y = p.y + Math.max(0, vy) * 0.3;
          }
          if (this.collide) this.collide(p, this.rad[i] * 0.7);
        }
      }
    }
    let ke = 0; for (let i = 0; i < this.n; i++) ke += this.p[i].distanceToSquared(this.o[i]);
    this.sleep = ke < 1e-6 ? this.sleep + dt : 0;
  }
  apply() {
    const ch = this.ch;
    ch.root.updateMatrixWorld(true);
    // work in model space: invert root world transform
    _m.copy(ch.model.matrixWorld).invert();
    const P = this.p.map(p => p.clone().applyMatrix4(_m));
    const hips = P[RPI.hips], chest = P[RPI.chest], head = P[RPI.head];
    const sL = P[RPI.shoulderL], sR = P[RPI.shoulderR], tL = P[RPI.thighL], tR = P[RPI.thighR];
    const frame = (up, left) => {
      const y = up.clone().normalize();
      const x = left.clone().addScaledVector(y, -left.dot(y)).normalize();
      const z = new THREE.Vector3().crossVectors(x, y).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    };
    const B = ch.bones;
    const hipsQ = frame(new THREE.Vector3().subVectors(chest, hips), new THREE.Vector3().subVectors(tL, tR));
    const chestQ = frame(new THREE.Vector3().subVectors(head, chest), new THREE.Vector3().subVectors(sL, sR));
    // root bone identity, hips positioned
    B[BI.root].quaternion.identity();
    B[BI.hips].position.copy(hips).sub(B[BI.root].position);
    // hips rest: hips->chest direction in rest is up; offset pelvis so that the rest hips joint sits at particle
    B[BI.hips].quaternion.copy(hipsQ);
    const spineQ = hipsQ.clone().slerp(chestQ, 0.5);
    const setWorld = (bi, worldQ, parentWorldQ) => { B[bi].quaternion.copy(parentWorldQ.clone().invert().multiply(worldQ)); };
    setWorld(BI.spine, spineQ, hipsQ);
    setWorld(BI.chest, chestQ, spineQ);
    B[BI.neck].quaternion.identity();
    // head direction
    const restUp = new THREE.Vector3(0, 1, 0).applyQuaternion(chestQ);
    const hd = new THREE.Vector3().subVectors(head, chest).normalize();
    const headQ = new THREE.Quaternion().setFromUnitVectors(restUp, hd).multiply(chestQ);
    setWorld(BI.head, headQ, chestQ);
    const limb = (upName, loName, a, b, c, parentQ) => {
      const r1 = this.restDir[upName].clone().applyQuaternion(parentQ);
      const d1 = new THREE.Vector3().subVectors(P[b], P[a]).normalize();
      const q1 = new THREE.Quaternion().setFromUnitVectors(r1, d1).multiply(parentQ);
      setWorld(BI[upName], q1, parentQ);
      const r2 = this.restDir[loName].clone().applyQuaternion(q1);
      const d2 = new THREE.Vector3().subVectors(P[c], P[b]).normalize();
      const q2 = new THREE.Quaternion().setFromUnitVectors(r2, d2).multiply(q1);
      setWorld(BI[loName], q2, q1);
    };
    limb('shoulderL', 'elbowL', RPI.shoulderL, RPI.elbowL, RPI.handL, chestQ);
    limb('shoulderR', 'elbowR', RPI.shoulderR, RPI.elbowR, RPI.handR, chestQ);
    limb('thighL', 'kneeL', RPI.thighL, RPI.kneeL, RPI.footL, hipsQ);
    limb('thighR', 'kneeR', RPI.thighR, RPI.kneeR, RPI.footR, hipsQ);
    // hips bone position: particle 'hips' approximates pelvis center; rest hips joint ~ same
    const restHipToThigh = 0; void restHipToThigh;
  }
}
