// Pampered mansion cats: skinned sculpted quadruped with googly eyes.
import * as THREE from 'three';
import { getManifest, paintedGeometry, sculptMaterial, sculptMesh } from '../engine/sculpts.js';
import { CATS } from '../sculpt/cast.js';
import { CAT_BONES, CAT_PARENT } from '../sculpt/charbuilder.js';

const CB = Object.fromEntries(CAT_BONES.map((n, i) => [n, i]));
const _e = new THREE.Euler();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Cat {
  constructor(key, opts = {}) {
    const spec = CATS[key];
    this.key = key; this.spec = spec; this.name = spec.name;
    this.palette = Object.assign({}, spec.palette, opts.palette);
    const variant = spec.stripes ? 'stripes' : (spec.fluffy ? 'fluffy' : 'plain');
    const J = getManifest().cats[variant].joints;
    this.root = new THREE.Group();
    this.model = new THREE.Group(); this.root.add(this.model);
    this.bones = CAT_BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
    this.rest = CAT_BONES.map(n => new THREE.Vector3(...J[n]));
    CAT_BONES.forEach((n, i) => {
      const p = CAT_PARENT[i];
      if (p >= 0) { this.bones[p].add(this.bones[i]); this.bones[i].position.copy(this.rest[i]).sub(this.rest[p]); }
      else this.bones[i].position.copy(this.rest[i]);
    });
    this.model.add(this.bones[0]);
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    this.body = new THREE.SkinnedMesh(paintedGeometry('catbody_' + variant, this.palette), sculptMaterial());
    this.body.castShadow = true; this.body.frustumCulled = false;
    this.model.add(this.body); this.body.bind(this.skeleton, new THREE.Matrix4());
    const head = sculptMesh('cathead_' + variant, this.palette);
    this.bones[CB.head].add(head);
    // googly eyes
    this.eyes = [];
    const scl = new THREE.SphereGeometry(1, 20, 14), pup = new THREE.SphereGeometry(1, 14, 10);
    const sm = new THREE.MeshPhysicalMaterial({ color: 0xfdfdf8, roughness: 0.2, clearcoat: 1 });
    const pm = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.3 });
    for (const s of [1, -1]) {
      const g = new THREE.Group(); g.position.set(s * 0.032, 0.045, 0.092); g.rotation.y = s * 0.35;
      const a = new THREE.Mesh(scl, sm); a.scale.set(0.026, 0.026, 0.016); g.add(a);
      const p = new THREE.Mesh(pup, pm); p.scale.set(0.013, 0.013, 0.004); p.position.z = 0.016; g.add(p);
      this.bones[CB.head].add(g);
      this.eyes.push({ g, p, v: new THREE.Vector2(), q: new THREE.Vector2() });
    }
    this.pose = new Float32Array(CAT_BONES.length * 3); this.target = new Float32Array(CAT_BONES.length * 3);
    this.t = Math.random() * 50; this.phase = 0; this.speed = 0; this.action = 'idle'; this.actionT = 0;
    this.bodyOff = new THREE.Vector3(); this.bodyOffT = new THREE.Vector3();
    this.prevPos = new THREE.Vector3(); this.prevVel = new THREE.Vector3();
    this.lookYaw = 0; this.tLook = 0; this.lookNext = 0;
  }
  setMove(s) { this.speed = s; }
  play(a) { if (this.action !== a) { this.action = a; this.actionT = 0; } }
  _s(b, x, y, z) { const i = CB[b] * 3; this.target[i] = x; this.target[i + 1] = y; this.target[i + 2] = z; }
  _a(b, x, y, z) { const i = CB[b] * 3; this.target[i] += x; this.target[i + 1] += y; this.target[i + 2] += z; }
  update(dt) {
    this.t += dt; this.actionT += dt;
    const T = this.target; T.fill(0); this.bodyOffT.set(0, 0, 0);
    const sp = this.speed, t = this.t;
    const mv = Math.min(1, sp / 0.3);
    const run = Math.min(1, Math.max(0, (sp - 1.2) / 1.5));
    this.phase += dt * (sp > 0.02 ? (2.4 + sp * 1.6) : 0) * Math.PI * 2;
    const ph = this.phase;
    const A = (0.45 + 0.35 * run) * mv;
    // diagonal gait (walk) / bound (run)
    const off = run > 0.5 ? [0, 0, Math.PI, Math.PI] : [0, Math.PI, Math.PI, 0];
    const legs = [['flU', 'flL', off[0]], ['frU', 'frL', off[1]], ['blU', 'blL', off[2]], ['brU', 'brL', off[3]]];
    for (const [u, l, o] of legs) {
      const s = Math.sin(ph + o);
      this._s(u, -s * A, 0, 0);
      this._s(l, Math.max(0, Math.cos(ph + o)) * 0.7 * mv * (u[0] === 'b' ? -1 : 1), 0, 0);
    }
    this.bodyOffT.y = Math.abs(Math.sin(ph)) * 0.012 * mv + run * Math.sin(ph) * 0.02;
    this._s('body', run * Math.sin(ph) * 0.15, 0, 0);
    this._s('tail1', 0.4 + Math.sin(t * 1.7) * 0.15 - run * 0.5, Math.sin(t * 2.3) * 0.5, 0);
    this._s('tail2', 0.2 + Math.sin(t * 1.7 + 1) * 0.2, Math.sin(t * 2.3 + 0.7) * 0.4, 0);
    this._s('tail3', -0.2 + Math.sin(t * 1.7 + 2) * 0.3, Math.sin(t * 2.3 + 1.4) * 0.4, 0);
    // idle breathing & look
    if (t > this.lookNext) { this.lookNext = t + 1 + Math.random() * 3; this.tLook = (Math.random() - 0.5) * 1.4; }
    this.lookYaw = damp(this.lookYaw, this.tLook, 4, dt);
    this._s('head', -0.1 + Math.sin(t * 0.9) * 0.05, this.lookYaw * 0.7, Math.sin(t * 0.6) * 0.1);
    this._s('neck', 0, this.lookYaw * 0.3, 0);
    switch (this.action) {
      case 'sit':
        this._s('body', -0.55, 0, 0); this.bodyOffT.y = -0.05; this.bodyOffT.z = -0.03;
        this._s('blU', 1.3, 0, 0); this._s('brU', 1.3, 0, 0); this._s('blL', -2.2, 0, 0); this._s('brL', -2.2, 0, 0);
        this._s('flU', 0.55, 0, 0); this._s('frU', 0.55, 0, 0); this._s('head', 0.35, this.lookYaw * 0.8, 0); this._s('neck', 0.15, 0, 0);
        this._s('tail1', 1.2, 0.8, 0); this._s('tail2', 0.3, 0.6, 0);
        break;
      case 'loaf':
      case 'sleep':
        this.bodyOffT.y = -0.1;
        for (const [u, l] of legs) { this._s(u, u[0] === 'f' ? -1.3 : 1.3, 0, 0); this._s(l, u[0] === 'f' ? 2.4 : -2.4, 0, 0); }
        if (this.action === 'sleep') { this._s('head', 0.6, 0.9, 0.5); this._s('tail1', 1.4, 1.2, 0); this._s('tail2', 0.2, 1.0, 0); this._s('tail3', 0, 0.8, 0); }
        break;
      case 'lick': {
        this.action = 'sit'; this.update(0); this.action = 'lick';
        const k = Math.sin(t * 9);
        this._s('frU', -1.4, 0, 0.2); this._s('frL', 1.6, 0, 0); this._s('head', 0.6 + k * 0.08, -0.4, 0.3);
        break;
      }
      case 'meow': this._s('head', -0.55, 0, 0); this._s('neck', -0.3, 0, 0); break;
      case 'stretch':
        this._s('body', 0.25, 0, 0); this._s('flU', -1.1, 0, 0); this._s('frU', -1.1, 0, 0); this._s('flL', 0.6, 0, 0); this._s('frL', 0.6, 0, 0); this.bodyOffT.y = -0.03;
        break;
      default: break;
    }
    const a = 1 - Math.exp(-12 * dt);
    for (let i = 0; i < this.pose.length; i++) this.pose[i] += (T[i] - this.pose[i]) * a;
    this.bodyOff.lerp(this.bodyOffT, a);
    for (let i = 1; i < CAT_BONES.length; i++) { _e.set(this.pose[i * 3], this.pose[i * 3 + 1], this.pose[i * 3 + 2]); this.bones[i].quaternion.setFromEuler(_e); }
    this.bones[CB.body].position.copy(this.rest[CB.body]).add(this.bodyOff);
    // googly pupils jiggle
    if (dt > 0) {
      const wp = this.root.position;
      const vel = wp.clone().sub(this.prevPos).divideScalar(dt); const acc = vel.clone().sub(this.prevVel).divideScalar(dt);
      this.prevPos.copy(wp); this.prevVel.copy(vel);
      for (const e of this.eyes) {
        e.v.x += (-acc.x * 0.0008 - e.q.x * 30 * 0.004) ; e.v.y += (-0.004 - acc.y * 0.0008 - e.q.y * 30 * 0.004);
        e.v.multiplyScalar(Math.exp(-5 * dt)); e.q.addScaledVector(e.v, dt * 10);
        const l = e.q.length(); if (l > 0.011) e.q.multiplyScalar(0.011 / l);
        e.p.position.set(e.q.x, e.q.y, 0.0155);
      }
    }
  }
}
