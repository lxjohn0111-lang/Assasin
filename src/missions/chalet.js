// CONTRACT 3 — Snowpeak Chalet: Baroness Frostina von Bling's alpine lodge. She owns the mountain. And the snow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Level } from '../world/level.js';
import * as P from '../world/props.js';
import { mat } from '../world/materials.js';
import { waterMaterial } from '../world/env.js';
import { audio } from '../engine/audio.js';
import { Character } from '../game/character.js';
import { pick } from '../game/npc.js';
import * as K from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const ACC = {
  hottub: { id: 'chalet_hottub', name: 'Jacuzzi Jetpack' },
  lift: { id: 'chalet_lift', name: 'Express to Nowhere' },
  snowball: { id: 'chalet_snowball', name: 'A Snowball\'s Chance' },
  ice: { id: 'chalet_ice', name: 'On Thin Ice' },
  fondue: { id: 'chalet_fondue', name: 'Fondon\'t' },
  slip: { id: 'chalet_slip', name: 'Black Ice Banana' },
};
const H = 3.6;                       // lodge wall height
const RIDGE = 3.0;                   // sledding ridge height
const RINK = { x: -28, z: -7, rx: 7.5, rz: 6 };
const TUB = { x: 17.5, z: -7 };
const SNOWC = '#f7fbff';

// ---------------------------------------------------------------- local models
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function pine(h = 6, seed = 1) {
  const R = rng(seed), g = new THREE.Group();
  g.add(P.M(new THREE.CylinderGeometry(0.12 * h / 6, 0.22 * h / 6, h * 0.35, 8), mat('bark'), 0, h * 0.17, 0));
  const leaf = mat('pine', { color: '#2d5a3d' }), snow = mat('paint', { color: SNOWC, rough: 0.92 });
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1), r = h * (0.36 - f * 0.2), th = h * (0.36 - f * 0.08), y = h * 0.2 + f * h * 0.58 + th / 2;
    const ry = R() * PI;
    g.add(P.M(new THREE.ConeGeometry(r, th, 9, 1), leaf, 0, y, 0, { ry }));
    const ch = th * 0.42; // snow cap hugging the top of each tier
    g.add(P.M(new THREE.ConeGeometry(r * 0.44, ch, 9, 1), snow, 0, y + th / 2 - ch / 2 + 0.03, 0, { ry }));
    g.add(P.M(new THREE.TorusGeometry(r * 0.8, r * 0.11, 6, 9), snow, 0, y - th / 2 + 0.08, 0, { rx: PI / 2, s: [1, 1, 0.45], cast: false }));
  }
  return g;
}
function mountains() {
  const geos = [], R = rng(77), col = new THREE.Color();
  const rock = new THREE.Color('#7d8796'), rock2 = new THREE.Color('#5d6878'), snow = new THREE.Color('#f4f8ff');
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * PI * 2 + R() * 0.2, d = 165 + R() * 60, h = 45 + R() * 70, r = 40 + R() * 35;
    const geo = new THREE.ConeGeometry(r, h, 11, 6).toNonIndexed();
    const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = (y + h / 2) / h;
      const n = Math.sin(x * 0.21 + i) * Math.cos(z * 0.17 - i) * 0.5 + Math.sin(x * 0.07 + z * 0.09) * 0.5;
      if (f < 0.98) { p.setX(k, x * (1 + n * 0.25)); p.setZ(k, z * (1 + n * 0.25)); p.setY(k, y + n * h * 0.06); }
      const sn = f + n * 0.12 > 0.52;
      col.copy(sn ? snow : (n > 0 ? rock : rock2));
      c[k * 3] = col.r; c[k * 3 + 1] = col.g; c[k * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    geo.translate(Math.cos(a) * d, h / 2 - 6, Math.sin(a) * d);
    geo.computeVertexNormals();
    geos.push(geo);
  }
  const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  m.userData.noMerge = true; m.castShadow = false;
  return m;
}
function lampPost() {
  const g = new THREE.Group(), m = mat('black');
  g.add(P.M(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 12), m, 0, 0.15, 0));
  g.add(P.M(new THREE.CylinderGeometry(0.05, 0.07, 2.7, 10), m, 0, 1.5, 0));
  g.add(P.M(P.rbox(0.36, 0.06, 0.36, 0.02), m, 0, 2.86, 0));
  g.add(P.M(new THREE.CylinderGeometry(0.13, 0.17, 0.42, 6), mat('emissive', { color: '#ffd9a0', i: 2.6 }), 0, 3.1, 0, { cast: false }));
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; g.add(P.M(new THREE.CylinderGeometry(0.012, 0.012, 0.44, 4), m, Math.cos(a) * 0.16, 3.1, Math.sin(a) * 0.16, { cast: false })); }
  g.add(P.M(new THREE.ConeGeometry(0.28, 0.24, 6), m, 0, 3.43, 0));
  g.add(P.M(new THREE.ConeGeometry(0.25, 0.14, 6), mat('paint', { color: SNOWC, rough: 0.95 }), 0, 3.53, 0, { cast: false }));
  return g;
}
function snowBank(w, d, h) { return P.M(new THREE.SphereGeometry(1, 18, 10, 0, PI * 2, 0, PI / 2), mat('paint', { color: SNOWC, rough: 0.95 }), 0, 0, 0, { s: [w / 2, h, d / 2], cast: false }); }
function fence(g, x0, x1, z, gaps = []) {
  const L = g.level, wood = mat('paint', { color: '#7a5236', rough: 0.85 }), cap = mat('paint', { color: SNOWC, rough: 0.95 });
  let x = x0;
  const runs = []; let start = x0;
  for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (a > start) runs.push([start, a]); start = b; }
  if (start < x1) runs.push([start, x1]);
  for (const [a, b] of runs) {
    const len = b - a, n = Math.max(1, Math.round(len / 2.4));
    for (let i = 0; i <= n; i++) { x = a + len * i / n; L.static.add(P.M(P.rbox(0.16, 1.25, 0.16, 0.03), wood, x, 0.62, z)); L.static.add(P.M(P.rbox(0.2, 0.06, 0.2, 0.03), cap, x, 1.27, z, { cast: false })); }
    for (const y of [0.45, 0.95]) L.static.add(P.M(P.rbox(len, 0.12, 0.07, 0.03), wood, (a + b) / 2, y, z));
    L.static.add(P.M(P.rbox(len, 0.05, 0.11, 0.03), cap, (a + b) / 2, 1.03, z, { cast: false }));
    L.addBox(a, 0, z - 0.12, b, 1.3, z + 0.12, { sight: false });
  }
}
function logWall(g, axis, c, a, b, h, ops, out) {
  // stacked round logs on the outside face, with gaps at doors/windows, and crossed corner ends
  const L = g.level, m = mat('paint', { color: '#8a5634', rough: 0.75 }), r = 0.15;
  for (let y = r; y < h; y += r * 2) {
    let cur = a - 0.45;
    const cuts = ops.filter(o => y > (o.kind === 'window' ? (o.sill ?? 0.9) - 0.05 : -1) && y < o.h + 0.05).map(o => [o.at - o.w / 2, o.at + o.w / 2]).sort((p, q) => p[0] - q[0]);
    const spans = []; for (const [s0, s1] of cuts) { if (s0 > cur) spans.push([cur, s0]); cur = s1; } if (cur < b + 0.45) spans.push([cur, b + 0.45]);
    for (const [s0, s1] of spans) {
      const len = s1 - s0; if (len < 0.1) continue;
      const geo = new THREE.CylinderGeometry(r, r, len, 10);
      if (axis === 'x') L.static.add(P.M(geo, m, (s0 + s1) / 2, y, c + out * 0.2, { rz: PI / 2 }));
      else L.static.add(P.M(geo, m, c + out * 0.2, y, (s0 + s1) / 2, { rx: PI / 2 }));
    }
  }
}
function liftChair(gold) {
  const g = new THREE.Group();
  const frame = gold ? mat('gold') : mat('darksteel');
  const seatM = gold ? mat('velvet', { color: '#6f45b0' }) : mat('paint', { color: '#e8574a', rough: 0.5 });
  g.add(P.M(new THREE.CylinderGeometry(0.035, 0.035, 2.3, 8), frame, 0, 1.55, -0.05));
  g.add(P.M(P.rbox(gold ? 1.3 : 1.1, 0.08, 0.5, 0.03), seatM, 0, 0.45, 0.12));
  g.add(P.M(P.rbox(gold ? 1.3 : 1.1, 0.5, 0.07, 0.03), seatM, 0, 0.72, -0.12, { rx: -0.15 }));
  g.add(P.M(P.rbox(gold ? 1.38 : 1.16, 0.05, 0.05, 0.02), frame, 0, 0.42, 0.38));
  g.add(P.M(new THREE.TorusGeometry(0.62, 0.025, 6, 20, PI), frame, 0, 1.05, 0.25, { rx: -PI / 2 + 0.3, s: [gold ? 1.1 : 0.95, 1, 1] }));
  g.add(P.M(P.rbox(0.18, 0.14, 0.18, 0.03), frame, 0, 2.72, -0.05));
  if (gold) { const t = P.sign('VIP', 0.4, 0.14, '#6f45b0', '#f2c14e'); t.position.set(0, 0.98, -0.17); g.add(t); }
  return g;
}
function easel() {
  const g = new THREE.Group(), w = mat('lightwood');
  for (const [x, rz] of [[-0.3, -0.12], [0.3, 0.12]]) g.add(P.M(P.rbox(0.05, 1.7, 0.05, 0.015), w, x, 0.85, 0, { rz }));
  g.add(P.M(P.rbox(0.05, 1.6, 0.05, 0.015), w, 0, 0.8, -0.35, { rx: 0.35 }));
  g.add(P.M(P.rbox(0.8, 0.04, 0.08, 0.015), w, 0, 0.78, 0.04));
  const art = P.sign('★ FROSTINA ★', 0.7, 0.85, '#dfeefc', '#6f45b0'); art.position.set(0, 1.25, 0.06); g.add(art);
  return g;
}
let _ice = null;
function iceMat() { return _ice || (_ice = new THREE.MeshStandardMaterial({ color: '#bfe8ff', roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.82, envMapIntensity: 1.6, emissive: '#2a6f9a', emissiveIntensity: 0.18 })); }

export default {
  id: 'chalet', env: 'snow', music: 'chalet', name: 'Snowpeak Chalet',
  oopsies: Object.values(ACC),
  intro: 'Baroness Frostina von Bling bought a mountain to stop poor people skiing on it. Give her a chilly reception.',
  build(g) {
    const L = new Level({ x0: -42, z0: -40, x1: 42, z1: 42 });
    g.level = L;
    const S = (n, x, z, y = 0) => { L.spots[n] = V(x, y, z); return L.spots[n]; };
    g.stepSound = 'step';
    const snowM = mat('paint', { color: SNOWC, rough: 0.95 });
    const wood = mat('paint', { color: '#8a5634', rough: 0.75 });
    const darkW = mat('darkwood');

    // ================================================================ terrain + backdrop
    K.ground(g, -140, -140, 140, 140, 'snow', 5, 0, 0.95, [{ x0: RINK.x - 1.55, z0: RINK.z - 1.55, x1: RINK.x + 1.55, z1: RINK.z + 1.55 }]);
    K.ground(g, -3.5, 2, -0.5, 16, 'planks', 1.6, 0.004);          // front boardwalk
    K.ground(g, -40, 16, 40, 42, 'concrete', 4, 0.003);             // plowed parking
    K.ground(g, 10, -14, 24, 2, 'planks', 1.6, 0.004);              // terrace deck
    L.root.add(mountains());
    // ================================================================ perimeter fence (main gate, staff gate, a sneaky broken gap)
    fence(g, -42, 42, 16, [[-2.5, 2.5], [23.6, 26.6], [-39.4, -37.4]]);
    for (const x of [-2.7, 2.7]) { L.solid(P.M(P.rbox(0.4, 2.6, 0.4, 0.05), wood, 0, 1.3, 0), x, 16, 0.4, 0.4, 2.6); }
    L.static.add(P.M(P.rbox(5.8, 0.3, 0.4, 0.05), wood, 0, 2.75, 16));
    L.static.add(P.M(P.rbox(6.0, 0.12, 0.55, 0.05), snowM, 0, 2.96, 16, { cast: false }));
    const gateSign = P.sign('SNOWPEAK CHALET · PRIVATE MOUNTAIN', 3.6, 0.42, '#3b2a5a', '#f2c14e'); gateSign.position.set(0, 2.75, 16.22); L.static.add(gateSign);
    const staffSign = P.sign('STAFF ONLY', 1.2, 0.28, '#7a1f33', '#fff4c8'); staffSign.position.set(23.4, 1.45, 16.15); L.static.add(staffSign);
    L.static.add(P.M(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), darkW, 23.4, 0.75, 16.1));
    L.zone('staffgate', 23, 13.5, 27.2, 18, { allowed: ['skier', 'parkaGuard', 'chef', 'waiter'], label: 'Staff entrance' });
    // a broken fence board and a snow drift hide the gap
    L.static.add(P.M(P.rbox(1.5, 0.12, 0.07, 0.03), wood, -38.4, 0.12, 16.6, { rz: 0.25, ry: 0.4 }));

    // ================================================================ the lodge
    const X0 = -14, X1 = 10, Z0 = -14, Z1 = 2;
    const win = (at, w = 1.6, sill = 0.85) => ({ at, w, h: 2.5, kind: 'window', sill });
    const W = { h: H, t: 0.22, color: '#d9b98c', trim: 'darkwood' };
    const southOps = [{ at: -2, w: 1.8, h: 2.6 }, win(-10), win(-6.2), win(6)];
    const northOps = [win(-10.5), win(-1.6), win(6.2, 1.4, 1.1)];
    const westOps = [win(-10.5), { at: -6, w: 1.4, h: 2.4 }, win(-1.6)];
    const eastOps = [win(-11.6, 1.2, 1.1), { at: -8, w: 1.3, h: 2.3 }, { at: -1.5, w: 1.3, h: 2.3 }];
    L.wall('x', Z1, X0, X1, { ...W, doors: southOps });
    L.wall('x', Z0, X0, X1, { ...W, doors: northOps });
    L.wall('z', X0, Z0, Z1, { ...W, doors: westOps });
    L.wall('z', X1, Z0, Z1, { ...W, doors: eastOps });
    logWall(g, 'x', Z1, X0, X1, H, southOps, 1); logWall(g, 'x', Z0, X0, X1, H, northOps, -1);
    logWall(g, 'z', X0, Z0, Z1, H, westOps, -1); logWall(g, 'z', X1, Z0, Z1, H, eastOps, 1);
    for (const o of southOps) if (o.kind === 'window') K.windowGlass(g, 'x', Z1, o.at, o.w, o.sill, 2.5);
    for (const o of northOps) if (o.kind === 'window') K.windowGlass(g, 'x', Z0, o.at, o.w, o.sill, 2.5);
    for (const o of westOps) if (o.kind === 'window') K.windowGlass(g, 'z', X0, o.at, o.w, o.sill, 2.5);
    for (const o of eastOps) if (o.kind === 'window') K.windowGlass(g, 'z', X1, o.at, o.w, o.sill, 2.5);
    // shutters with heart cut-outs (painted)
    for (const [axis, c, ops, out] of [['x', Z1, southOps, 1], ['x', Z0, northOps, -1]]) for (const o of ops) if (o.kind === 'window') for (const s of [-1, 1]) {
      L.static.add(P.M(P.rbox(0.55, 1.75, 0.06, 0.02), mat('paint', { color: '#2f6f5a', rough: 0.6 }), o.at + s * (o.w / 2 + 0.33), o.sill + 0.82, c + out * 0.4));
      L.static.add(P.M(P.rbox(o.w + 0.2, 0.18, 0.4, 0.04), mat('paint', { color: '#c0392b', rough: 0.7 }), o.at, o.sill - 0.08, c + out * 0.38, { cast: false }));
      void axis;
    }
    // interior walls
    L.wall('z', 2, Z0, Z1, { h: H, t: 0.16, color: '#e6cfa4', doors: [{ at: -9, w: 1.3 }, { at: -1.5, w: 1.3 }] });
    L.wall('x', -5, 2, X1, { h: H, t: 0.16, color: '#f2e6cf' });
    L.room(X0, Z0, 2, Z1, { h: H, floor: 'parquet', floorScale: 1.6, wall: '#e3c497', wainscot: '#7a4a2c', wainH: 1.0, trim: 'darkwood', ceilColor: '#c99a66', coffer: true, cofferMat: 'darkwood' });
    L.room(2, Z0, X1, -5, { h: H, floor: 'checker', floorScale: 1.3, wall: '#f2e6cf', wainscot: '#c0392b', wainH: 1.1, crown: false });
    L.room(2, -5, X1, Z1, { h: H, floor: 'planks', floorScale: 1.5, wall: '#e3c497', wainscot: '#2f6f5a', wainH: 1.0, crown: false });
    L.zone('kitchen', 2, Z0, X1, -5, { allowed: ['chef', 'waiter'], label: 'Kitchen (staff only)' });
    // ---------------------------------------------------------------- roof: broad alpine gable, ridge north-south, front gable faces the gate
    const RISE = 5.5, HALF = 12, slope = RISE / HALF, th = Math.atan(slope), cx = -2;
    const roofM = mat('paint', { color: '#5b3324', rough: 0.8 });
    const slabW = (HALF + 1.1) * Math.sqrt(1 + slope * slope), slabL = (Z1 - Z0) + 2.6;
    for (const s of [-1, 1]) {
      const ex = cx + s * (HALF + 1.1), mx = (ex + cx) / 2, my = H + (RISE - 1.1 * slope) / 2;
      L.static.add(P.M(P.rbox(slabW, 0.34, slabL, 0.08, 1), roofM, mx, my + 0.12, (Z0 + Z1) / 2, { rz: -s * th }));
      L.static.add(P.M(P.rbox(slabW - 0.5, 0.3, slabL - 0.3, 0.14, 2), snowM, mx + s * 0.13, my + 0.41, (Z0 + Z1) / 2, { rz: -s * th, cast: false }));
      // icicles along the eaves
      for (let z = Z0 - 1.0; z < Z1 + 1.1; z += 0.55) { const ih = 0.25 + ((z * 7.3) % 1 + 1) % 1 * 0.4; L.static.add(P.M(new THREE.ConeGeometry(0.045, ih, 6), iceMat(), ex - s * 0.15, H - 1.1 * slope - ih / 2 - 0.02, z, { rx: PI, cast: false })); }
    }
    for (const z of [Z1, Z0]) {
      const sh = new THREE.Shape(); sh.moveTo(-HALF, 0); sh.lineTo(HALF, 0); sh.lineTo(0, RISE); sh.lineTo(-HALF, 0);
      L.static.add(P.M(new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false }), mat('paint', { color: '#b07a4a', rough: 0.8 }), cx, H, z - 0.11));
      for (let i = -5; i <= 5; i++) { const hh = RISE * (1 - Math.abs(i * 2) / (HALF * 2)) - 0.25; if (hh > 0.3) L.static.add(P.M(P.rbox(0.08, hh, 0.06, 0.02), darkW, cx + i * 2, H + hh / 2, z + (z > -6 ? 0.14 : -0.14), { cast: false })); }
      // crossed gable beams + round window
      for (const s of [-1, 1]) L.static.add(P.M(P.rbox(Math.hypot(HALF, RISE) + 0.6, 0.26, 0.2, 0.04), darkW, cx + s * HALF / 2, H + RISE / 2, z + (z > -6 ? 0.22 : -0.22), { rz: s * -th }));
      L.static.add(P.M(new THREE.CircleGeometry(0.75, 24), mat('emissive', { color: '#ffcf8a', i: 1.6 }), cx, H + 2.3, z + (z > -6 ? 0.25 : -0.25), { ry: z > -6 ? 0 : PI, cast: false }));
      L.static.add(P.M(new THREE.TorusGeometry(0.78, 0.07, 8, 28), darkW, cx, H + 2.3, z + (z > -6 ? 0.25 : -0.25)));
    }
    // ceiling-height ledge so the roof overhang has something to sit on
    L.static.add(P.M(P.rbox(X1 - X0 + 0.6, 0.3, Z1 - Z0 + 0.6, 0.06), darkW, (X0 + X1) / 2, H + 0.15, (Z0 + Z1) / 2));
    // front balcony under the gable
    L.static.add(P.M(P.rbox(12, 0.22, 1.6, 0.05), darkW, cx, H + 0.4, Z1 + 0.85));
    for (let i = 0; i <= 24; i++) L.static.add(P.M(P.rbox(0.12, 0.9, 0.04, 0.02), wood, cx - 6 + i * 0.5, H + 0.95, Z1 + 1.6, { cast: i % 4 === 0 }));
    L.static.add(P.M(P.rbox(12.1, 0.1, 0.14, 0.03), darkW, cx, H + 1.42, Z1 + 1.6));
    for (const x of [cx - 4.4, cx, cx + 4.4]) { L.static.add(P.M(P.rbox(1.8, 0.3, 0.3, 0.05), mat('paint', { color: '#7a1f33' }), x, H + 1.55, Z1 + 1.7)); for (let k = 0; k < 6; k++) L.static.add(P.M(new THREE.SphereGeometry(0.09, 8, 6), mat('paint', { color: ['#ff4f6d', '#ffd23f', '#f4f1ea'][k % 3] }), x - 0.7 + k * 0.28, H + 1.75, Z1 + 1.7, { cast: false })); }
    const lodgeSign = P.sign('VON BLING LODGE', 3.2, 0.5, '#3b2a5a', '#f2c14e'); lodgeSign.position.set(cx, H + 1.15, Z1 + 1.66); L.static.add(lodgeSign);
    // porch canopy over the front door
    for (const x of [-3.6, -0.4]) L.solid(P.M(P.rbox(0.22, 2.9, 0.22, 0.04), darkW, 0, 1.45, 0), x, 3.7, 0.22, 0.22, 2.9);
    L.static.add(P.M(P.rbox(3.8, 0.18, 2.2, 0.04), roofM, -2, 2.95, 3.0));
    L.static.add(P.M(P.rbox(3.9, 0.16, 2.3, 0.08), snowM, -2, 3.1, 3.0, { cast: false }));
    const doorLight = P.sconce(); doorLight.position.set(-3.0, 2.3, 2.25); L.static.add(doorLight);
    // chimney (stone) with smoke
    const stone = mat('tex', { tex: 'stone', rep: [1.2, 5] }), stone2 = mat('tex', { tex: 'stone', rep: [2.5, 2.4] });
    L.solid(P.M(P.rbox(1.6, H + 5.6, 1.1, 0.05), stone, 0, (H + 5.6) / 2, 0), -6, -14.65, 1.6, 1.1, H + 5.6);
    L.static.add(P.M(P.rbox(1.8, 0.2, 1.3, 0.05), stone, -6, H + 5.65, -14.65));

    // ---------------------------------------------------------------- great hall
    const fp = P.fireplace(); fp.scale.set(1.7, 1.7, 1.4); L.solid(fp, -6, -13.5, 3.6, 0.8, 2.2);
    L.static.add(P.M(P.rbox(3.8, H, 0.5, 0.04), stone2, -6, H / 2, -13.62));
    const fireLight = new THREE.PointLight('#ff9a4a', 5, 9, 1.8); fireLight.position.set(-6, 0.9, -12.6); L.dynamic.add(fireLight);
    L.onUpdate(() => { fireLight.intensity = 4.4 + Math.sin(g.time * 13) * 0.5 + Math.sin(g.time * 7.3) * 0.6; });
    for (const x of [-7.3, -4.7]) { const cnd = P.M(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10), mat('cream'), x, 2.53, -13.2); L.static.add(cnd); }
    const portrait = P.painting(1.3, 1.0, null, 'gold'); portrait.position.set(-6, 2.98, -13.3); L.static.add(portrait);
    const rug = P.rug(4.2, 3.2); rug.position.set(-6, 0, -10.2); L.static.add(rug);
    L.solid(P.sculptProp('sofa', { cloth1: '#6f45b0', cloth2: '#f4f1fb', gold: '#e7b448' }), -6, -8.2, 2.0, 0.9, 0.8, { ry: PI });
    L.solid(P.sculptProp('armchair', { cloth1: '#9fe3f7', cloth2: '#f4f1fb' }), -8.9, -10.4, 0.9, 0.9, 0.8, { ry: PI / 2 });
    L.solid(P.sculptProp('armchair', { cloth1: '#9fe3f7', cloth2: '#f4f1fb' }), -3.1, -10.4, 0.9, 0.9, 0.8, { ry: -PI / 2 });
    L.solid(P.table(1.2, 0.7, 0.45, 'darkwood'), -6, -10.2, 1.2, 0.7, 0.45);
    S('fire_a', -7.6, -11.6); S('fire_b', -4.6, -11.6);
    // dining table (the Baroness's fondue)
    L.solid(P.table(4.2, 1.3, 0.76, 'darkwood'), -8.6, -3.2, 4.2, 1.3, 0.78);
    L.static.add(P.M(P.rbox(4.3, 0.01, 0.45, 0.004), mat('velvet', { color: '#6f45b0' }), -8.6, 0.786, -3.2, { cast: false }));
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const c = P.chair('#9fe3f7', { wood: 'darkwood' }); c.position.set(-9.9 + i * 1.3, 0, -3.2 + s * 1.0); c.rotation.y = s > 0 ? PI : 0; L.static.add(c); }
    const throne = P.chair('#6f45b0', { wood: 'gold', trim: 'gold' }); throne.scale.setScalar(1.2); throne.position.set(-11.1, 0, -3.2); throne.rotation.y = PI / 2; L.static.add(throne);
    S('dining_head', -11.05, -3.2);
    const fondue = new THREE.Group(); fondue.position.set(-10.2, 0.79, -3.2); fondue.visible = false; L.dynamic.add(fondue);
    fondue.add(P.M(new THREE.CylinderGeometry(0.13, 0.11, 0.05, 14), mat('darksteel'), 0, 0.025, 0));
    fondue.add(P.M(new THREE.ConeGeometry(0.035, 0.07, 8), mat('emissive', { color: '#5fb8ff', i: 3 }), 0, 0.08, 0, { cast: false }));
    const fpot = P.pot(0.15, 0.16, '#c0392b', '#f2c14e'); fpot.position.set(0, 0.1, 0); fondue.add(fpot);
    for (let i = 0; i < 3; i++) fondue.add(P.M(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 5), mat('chrome'), Math.cos(i * 2) * 0.06, 0.34, Math.sin(i * 2) * 0.06, { rz: 0.4 * Math.cos(i * 2), rx: 0.4 * Math.sin(i * 2), cast: false }));
    for (let i = 0; i < 3; i++) { const cn = P.bottle(['#2b6b3a', '#7a1f33', '#f2c14e'][i]); cn.position.set(-9.4 + i * 1.2, 0.78, -3.0); L.static.add(cn); }
    // bar
    L.solid(P.bar(3), -1.4, -12.3, 3, 0.7, 1.1);
    for (let i = 0; i < 3; i++) { const st = P.stool('#6f45b0'); st.position.set(-2.4 + i * 1.0, 0, -11.4); L.static.add(st); }
    S('bar_a', -2.2, -10.9); S('bar_b', -0.7, -10.9);
    // wagon-wheel chandeliers
    for (const [x, z] of [[-6, -6], [-6, -1]]) {
      const ch = new THREE.Group(); ch.position.set(x, H - 0.9, z); L.static.add(ch);
      ch.add(P.M(new THREE.TorusGeometry(0.75, 0.05, 8, 28), darkW, 0, 0, 0, { rx: PI / 2 }));
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; ch.add(P.M(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), mat('cream'), Math.cos(a) * 0.75, 0.09, Math.sin(a) * 0.75, { cast: false })); ch.add(P.M(new THREE.SphereGeometry(0.035, 8, 6), mat('emissive', { color: '#ffd08a', i: 4 }), Math.cos(a) * 0.75, 0.19, Math.sin(a) * 0.75, { cast: false })); }
      for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; ch.add(P.M(new THREE.CylinderGeometry(0.008, 0.008, 0.95, 4), mat('black'), Math.cos(a) * 0.37, 0.46, Math.sin(a) * 0.37, { rz: Math.cos(a) * 0.65, rx: -Math.sin(a) * 0.65, cast: false })); }
    }
    const hallLight = new THREE.PointLight('#ffd7a0', 6, 16, 1.6); hallLight.position.set(-6, 2.7, -3.5); L.dynamic.add(hallLight);
    for (const [x, z, ry] of [[-13.85, -8.2, PI / 2], [-13.85, -4, PI / 2], [1.85, -5.5, -PI / 2]]) { const pa = P.painting(1.0, 0.8, null, 'gold'); pa.position.set(x, 1.8, z); pa.rotation.y = ry; L.static.add(pa); }
    L.solid(P.plant(1.1), -13.2, 1.2, 0.6, 0.6, 1.2); L.solid(P.plant(1.1), 1.2, 1.2, 0.6, 0.6, 1.2);
    L.solid(P.piano(), -12.2, -12.4, 1.6, 1.6, 1.1, { ry: PI / 4 });

    // ---------------------------------------------------------------- kitchen
    L.solid(P.counter(4.0, 0.7, 0.92, 'white', 'steel'), 6.6, -13.45, 4.0, 0.7, 0.95);
    L.solid(P.stove(1.2), 3.3, -13.45, 1.2, 0.7, 0.95);
    L.solid(P.fridge(), 9.45, -11.2, 0.85, 0.7, 2.0, { ry: -PI / 2 });
    L.solid(P.counter(2.6, 1.0, 0.92, 'white', 'lightwood'), 5.8, -9.4, 2.6, 1.0, 0.95);
    L.solid(P.shelf(1.6, 1.8, 0.4, 'lightwood', { kind: 'jars', seed: 7 }), 7.2, -5.35, 1.6, 0.4, 1.8, { ry: PI });
    const kpl = P.pendantLamp('#c0392b'); kpl.position.set(5.8, 2.9, -9.4); L.static.add(kpl);
    const kitchenLight = new THREE.PointLight('#fff0d8', 4, 10, 1.6); kitchenLight.position.set(6, 2.8, -9.5); L.dynamic.add(kitchenLight);
    const pot = P.pot(0.2, 0.24, '#b9bec6', '#f2c14e'); pot.position.set(3.1, 0.95, -13.4); L.static.add(pot);
    // the 400-year-old cheese wheel
    const cheese = new THREE.Group(); cheese.position.set(6.4, 0.95, -9.4); L.dynamic.add(cheese);
    cheese.add(P.M(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 24), mat('lightwood'), 0, 0.03, 0));
    cheese.add(P.M(new THREE.CylinderGeometry(0.33, 0.33, 0.26, 28), mat('paint', { color: '#f2c14e', rough: 0.55 }), 0, 0.19, 0));
    for (let i = 0; i < 7; i++) { const a = i * 2.1; cheese.add(P.M(new THREE.SphereGeometry(0.035, 8, 6), mat('paint', { color: '#c9962e' }), Math.cos(a) * 0.331, 0.14 + (i % 3) * 0.05, Math.sin(a) * 0.331, { s: [0.4, 1, 1], ry: -a, cast: false })); }
    const label = P.sign('400 YRS · DO NOT TOUCH', 0.5, 0.1, '#7a1f33', '#fff4c8'); label.position.set(0, 0.2, 0.335); cheese.add(label);
    S('chef_stove', 3.3, -12.6); S('chef_island', 5.8, -10.5); S('kitchen_pass', 3.0, -7.0);

    // ---------------------------------------------------------------- boot room
    for (let i = 0; i < 5; i++) L.solid(P.locker(['#2f6f5a', '#3b2a5a', '#2f6f5a', '#3b2a5a', '#2f6f5a'][i]), 3.2 + i * 0.64, -4.6, 0.6, 0.5, 1.9);
    for (let i = 0; i < 5; i++) { const sk = P.skis(); sk.position.set(9.55, 0, -4.4 + i * 0.45); sk.rotation.z = 0.12; L.static.add(sk); }
    L.solid(P.M(P.rbox(2.2, 0.45, 0.5, 0.05), mat('lightwood'), 0, 0.23, 0), 5.5, 0.9, 2.2, 0.5, 0.45);
    const bootLight = new THREE.PointLight('#fff0d8', 2.5, 8, 1.6); bootLight.position.set(6, 2.8, -1.5); L.dynamic.add(bootLight);

    // ================================================================ hot tub terrace
    K.railing(g, [[10.3, 2], [24, 2], [24, -14], [10.3, -14]], { h: 1.0, mat: 'lightwood', gaps: [[13.5, 1, 16.5, 3], [23, -5.5, 25, -3.5]] });
    const tub = P.hotTub(); tub.position.set(TUB.x, -0.42, TUB.z); tub.scale.set(1.2, 1, 1.2); L.dynamic.add(tub);
    L.static.add(P.M(new THREE.TorusGeometry(2.05, 0.18, 8, 36), mat('lightwood'), TUB.x, 0.36, TUB.z, { rx: PI / 2 }));
    S('tub_center', TUB.x, TUB.z, -0.2); S('tub_guard', 22.2, -3.2); S('terrace_s', 15, 0.6); S('terrace_serve', 13.6, -11);
    for (const [x, z] of [[12.4, -12.6], [22.6, -0.8]]) {
      const hl = new THREE.Group(); L.solid(hl, x, z, 0.3, 0.3, 2.3);
      hl.add(P.M(new THREE.CylinderGeometry(0.05, 0.08, 2.3, 10), mat('darksteel'), 0, 1.15, 0));
      hl.add(P.M(new THREE.ConeGeometry(0.42, 0.25, 16, 1, true), mat('darksteel'), 0, 2.35, 0));
      hl.add(P.M(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 12), mat('emissive', { color: '#ff7a3d', i: 3.5 }), 0, 2.22, 0, { cast: false }));
    }
    for (const z of [-12.6, -10.8]) L.solid(P.lounger('#9fe3f7'), 21.6, z, 0.7, 1.9, 0.6, { ry: -PI / 2 });
    L.solid(P.roundTable(0.5, 0.75, 'lightwood'), 13.2, -4.6, 1.0, 1.0, 0.76);
    for (const [x, z] of [[12.4, -4], [14, -5.2]]) { const c = P.chair('#6f45b0', { wood: 'lightwood' }); c.position.set(x, 0, z); c.lookAt(13.2, 0, -4.6); L.static.add(c); }
    K.stringLights(g, V(10.4, 3.2, -13.8), V(24, 2.6, -13.8), { sag: 0.6 }); K.stringLights(g, V(24, 2.6, -13.8), V(24, 2.6, 1.8), { sag: 0.8 }); K.stringLights(g, V(24, 2.6, 1.8), V(10.4, 3.2, 1.9), { sag: 0.6 });
    for (const [x, z] of [[24, -13.8], [24, 1.8]]) L.static.add(P.M(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), darkW, x, 1.35, z));
    // jet control panel (safety cover)
    const panel = new THREE.Group(); panel.position.set(23.3, 0, -9.2); panel.rotation.y = -PI / 2; L.static.add(panel);
    panel.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), mat('darksteel'), 0, 0.5, 0));
    panel.add(P.M(P.rbox(0.6, 0.5, 0.14, 0.04), mat('paint', { color: '#f4f1ea', rough: 0.4 }), 0, 1.15, 0));
    const dial = P.M(P.rbox(0.05, 0.16, 0.04, 0.01), mat('red'), 0, 1.15, 0.09); panel.add(dial);
    panel.add(P.M(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), mat('black'), 0, 1.15, 0.075, { rx: PI / 2 }));
    const cover = P.M(P.rbox(0.42, 0.36, 0.03, 0.02), mat('glass', { color: '#cfe8f2', opacity: 0.6 }), 0, 1.15, 0.11); panel.add(cover);
    const jetSign = P.sign('JET POWER: 1 2 3 ... 11', 0.6, 0.1, '#111', '#5fd4e8'); jetSign.position.set(0, 1.47, 0.08); panel.add(jetSign);
    L.addBox(23.1, 0, -9.5, 23.5, 1.4, -8.9);
    // laundry (waiter uniforms) by the kitchen back door
    L.solid(P.laundryBin(), 11.2, -12.4, 0.9, 0.6, 1.0, { ry: PI / 2 });
    const dump = P.dumpster('#3b2a5a'); L.solid(dump, 8, -16.4, 1.8, 1.0, 1.25, { dynamic: true });

    // ================================================================ ice rink + pump house
    // rink ice: an elliptical sheet with a removable centre plug (the thin patch over the bubbler)
    const iceM = new THREE.MeshPhysicalMaterial({ color: '#d6f1ff', roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.4 });
    const iceSh = new THREE.Shape(); iceSh.absellipse(0, 0, RINK.rx, RINK.rz, 0, PI * 2, false, 0);
    const plugR = 1.5; const hp = new THREE.Path(); hp.absarc(0, 0, plugR, 0, PI * 2, true); iceSh.holes.push(hp);
    const ice = P.M(new THREE.ShapeGeometry(iceSh, 48), iceM, RINK.x, 0.015, RINK.z, { rx: -PI / 2, cast: false, receive: true });
    ice.userData.noMerge = true; L.dynamic.add(ice);
    const plug = P.M(new THREE.CircleGeometry(plugR, 32), iceM, RINK.x, 0.015, RINK.z, { rx: -PI / 2, cast: false, receive: true });
    plug.userData.noMerge = true; L.dynamic.add(plug);
    const chunks = new THREE.Group(); chunks.visible = false; L.dynamic.add(chunks);
    for (let i = 0; i < 6; i++) { const a = i * 1.1; chunks.add(P.M(P.rbox(0.5 + (i % 3) * 0.15, 0.08, 0.4, 0.03), iceM, RINK.x + Math.cos(a) * 0.9, -0.22, RINK.z + Math.sin(a) * 0.8, { ry: a * 2, rz: (i % 2 - 0.5) * 0.3, cast: false })); }
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2, a2 = (i + 1) / 40 * PI * 2; const ax = RINK.x + Math.cos(a) * (RINK.rx + 0.15), az = RINK.z + Math.sin(a) * (RINK.rz + 0.15), bx = RINK.x + Math.cos(a2) * (RINK.rx + 0.15), bz = RINK.z + Math.sin(a2) * (RINK.rz + 0.15);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if ((Math.abs(mz - RINK.z) < 1.2 && mx > RINK.x) || (Math.abs(mx - RINK.x) < 1.2 && mz > RINK.z)) continue; // entrances (east + south)
      const len = Math.hypot(bx - ax, bz - az) + 0.05;
      L.static.add(P.M(P.rbox(len, 0.55, 0.12, 0.04), mat('paint', { color: i % 2 ? '#f4f1ea' : '#6f45b0', rough: 0.5 }), mx, 0.28, mz, { ry: -Math.atan2(bz - az, bx - ax) }));
      L.static.add(P.M(P.rbox(len, 0.08, 0.2, 0.03), snowM, mx, 0.6, mz, { ry: -Math.atan2(bz - az, bx - ax), cast: false }));
      L.addBox(Math.min(ax, bx) - 0.06, 0, Math.min(az, bz) - 0.06, Math.max(ax, bx) + 0.06, 0.58, Math.max(az, bz) + 0.06, { sight: false });
    }
    const thin = P.M(new THREE.CircleGeometry(1.6, 32), mat('paint', { color: '#5b9fc4', rough: 0.05 }), RINK.x, 0.02, RINK.z, { rx: -PI / 2, cast: false });
    thin.material = thin.material.clone(); thin.material.transparent = true; thin.material.opacity = 0; thin.userData.noMerge = true; L.dynamic.add(thin);
    const hole = new THREE.Group(); hole.visible = false; L.dynamic.add(hole);
    hole.add(P.M(new THREE.CircleGeometry(1.52, 32), waterMaterial('#0f3550', { rep: 2, opacity: 0.88 }), RINK.x, -0.25, RINK.z, { rx: -PI / 2, cast: false }));
    const pitM = new THREE.MeshStandardMaterial({ color: '#0a2233', roughness: 0.9, side: THREE.BackSide });
    hole.add(P.M(new THREE.CylinderGeometry(1.52, 1.4, 1.3, 32, 1, false), pitM, RINK.x, -0.64, RINK.z, { cast: false }));
    const cracks = new THREE.Group(); cracks.visible = false; L.dynamic.add(cracks);
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + 0.3, l = 1.2 + (i % 3) * 0.5; cracks.add(P.M(P.rbox(l, 0.01, 0.04, 0.005), mat('paint', { color: '#e6f6ff' }), RINK.x + Math.cos(a) * (1.5 + l / 2), 0.022, RINK.z + Math.sin(a) * (1.5 + l / 2), { ry: -a, cast: false })); }
    S('rink_center', RINK.x, RINK.z); S('skate_a', RINK.x - 3, RINK.z + 2); S('skate_b', RINK.x + 3, RINK.z - 2.2); S('rink_edge', -19.4, -9.5);
    for (const [x, z, ry] of [[-21.2, 1.3, PI], [-34.8, 1.3, PI]]) { const b = new THREE.Group(); b.add(P.M(P.rbox(2.0, 0.1, 0.5, 0.03), mat('lightwood'), 0, 0.45, 0)); b.add(P.M(P.rbox(2.0, 0.5, 0.08, 0.03), mat('lightwood'), 0, 0.75, -0.22)); for (const s of [-1, 1]) b.add(P.M(P.rbox(0.08, 0.45, 0.45, 0.02), mat('darksteel'), s * 0.9, 0.22, 0)); L.solid(b, x, z, 2.0, 0.5, 0.5, { ry }); }
    const rinkSign = P.sign('FROSTINA ON ICE · DAILY', 2.4, 0.38, '#6f45b0', '#fff4c8'); rinkSign.position.set(-28, 2.25, 1.25); L.static.add(rinkSign);
    L.static.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), darkW, -29.25, 1.2, 1.2)); L.static.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), darkW, -26.75, 1.2, 1.2));
    // pump house (pond bubbler)
    const PH = new THREE.Group(); L.solid(PH, -38.4, -6.5, 2.4, 2.4, 2.4);
    PH.add(P.M(P.rbox(2.4, 2.2, 2.4, 0.06), wood, 0, 1.1, 0));
    PH.add(P.M(P.rbox(2.9, 0.2, 2.9, 0.06), roofM, 0, 2.3, 0)); PH.add(P.M(P.rbox(2.9, 0.18, 2.9, 0.08), snowM, 0, 2.47, 0, { cast: false }));
    PH.add(P.M(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 10), mat('darksteel'), 1.35, 0.25, 0, { rz: PI / 2 }));
    const valve = P.M(new THREE.TorusGeometry(0.2, 0.035, 8, 18), mat('red'), 1.3, 1.1, 0, { ry: PI / 2 }); PH.add(valve);
    PH.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), mat('darksteel'), 1.25, 1.1, 0, { rz: PI / 2 }));
    const bub = P.sign('POND BUBBLER · KEEP OFF!', 1.2, 0.2, '#111', '#ffd23f'); bub.position.set(1.22, 1.6, 0); bub.rotation.y = PI / 2; PH.add(bub);

    // ================================================================ chairlift (NW)
    const BW = V(-28, 3.0, -30);         // bullwheel centre
    const lift = new THREE.Group(); L.static.add(lift);
    lift.add(P.M(new THREE.TorusGeometry(1.6, 0.09, 10, 40), mat('paint', { color: '#e8574a', rough: 0.4, metal: 0.4 }), BW.x, BW.y, BW.z, { rx: PI / 2 }));
    for (let i = 0; i < 6; i++) lift.add(P.M(P.rbox(3.1, 0.07, 0.07, 0.02), mat('darksteel'), BW.x, BW.y, BW.z, { ry: i / 6 * PI }));
    lift.add(P.M(new THREE.CylinderGeometry(0.28, 0.36, BW.y + 0.6, 14), mat('paint', { color: '#e8574a', rough: 0.4, metal: 0.4 }), BW.x, (BW.y + 0.6) / 2, BW.z - 1.9));
    lift.add(P.M(P.rbox(0.5, 0.4, 2.2, 0.06), mat('paint', { color: '#e8574a', rough: 0.4, metal: 0.4 }), BW.x, BW.y + 0.45, BW.z - 0.9));
    L.addBox(BW.x - 0.4, 0, BW.z - 2.3, BW.x + 0.4, BW.y + 0.6, BW.z - 1.5);
    L.static.add(P.M(P.rbox(9, 0.2, 5, 0.05), mat('tex', { tex: 'planks', rep: [3, 2] }), BW.x + 1.5, 0.1, BW.z + 1.3));
    L.addBox(BW.x - 3, 0, BW.z - 1.2, BW.x + 6, 0.2, BW.z + 3.8, { walk: true, sight: false });
    const far = (x) => V(x, 44, -175);
    const lines = [[V(BW.x + 1.6, BW.y, BW.z), far(BW.x + 1.6)], [V(BW.x - 1.6, BW.y, BW.z), far(BW.x - 1.6)], [V(-23.8, 2.9, -28.4), far(-23.8)]];
    for (const [a, b] of lines) { const d = b.clone().sub(a); const cab = P.M(new THREE.CylinderGeometry(0.025, 0.025, d.length(), 5), mat('black'), (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, { cast: false }); cab.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); cab.userData.noMerge = true; L.root.add(cab); }
    for (const z of [-46, -80, -118]) {
      const h = BW.y + (BW.z - z) * (44 - BW.y) / (BW.z + 175) - 0.2;
      const tw = new THREE.Group(); tw.position.set(BW.x + 1.1, 0, z); L.static.add(tw);
      tw.add(P.M(new THREE.CylinderGeometry(0.35, 0.5, h, 12), mat('paint', { color: '#e8574a', rough: 0.4, metal: 0.4 }), 0, h / 2, 0));
      tw.add(P.M(P.rbox(6.8, 0.3, 0.4, 0.06), mat('darksteel'), -0.4, h, 0));
      if (z > -60) L.addBox(BW.x + 0.6, 0, z - 0.5, BW.x + 1.6, h, z + 0.5);
    }
    // moving chairs on the main loop
    const up0 = V(BW.x + 1.6, BW.y, BW.z), upD = far(BW.x + 1.6).sub(up0), upLen = upD.length(); upD.normalize();
    const chairs = [];
    for (let i = 0; i < 9; i++) { const c = liftChair(false); c.traverse(o => { o.userData.noMerge = true; }); L.dynamic.add(c); chairs.push({ c, s: i * 12 }); }
    const loop = 2 * upLen + PI * 1.6;
    const placeChair = (ch) => {
      let s = ((ch.s % loop) + loop) % loop; const c = ch.c;
      if (s < PI * 1.6) { const a = PI - s / 1.6; c.position.set(BW.x + Math.cos(a) * 1.6, BW.y - 2.75, BW.z + Math.sin(a) * 1.6); c.rotation.y = PI - a; return; }
      s -= PI * 1.6;
      if (s < upLen) { c.position.copy(up0).addScaledVector(upD, s); c.position.y -= 2.75; c.rotation.y = PI; return; }
      s -= upLen; const d0 = far(BW.x - 1.6), dn = V(BW.x - 1.6, BW.y, BW.z).sub(d0); const dl = dn.length(); dn.normalize();
      c.position.copy(d0).addScaledVector(dn, Math.min(s, dl)); c.position.y -= 2.75; c.rotation.y = 0;
    };
    this._liftSpeed = 1.3;
    L.onUpdate((dt) => { for (const ch of chairs) { ch.s += dt * this._liftSpeed; placeChair(ch); } });
    // VIP siding: the Baroness's private golden chair (own express cable)
    const gold = liftChair(true); gold.position.set(-23.8, 0.55, -28.4); gold.traverse(o => { o.userData.noMerge = true; }); L.dynamic.add(gold);
    gold.position.y = 2.9 - 2.75;
    L.static.add(P.M(P.rbox(0.3, 0.3, 2.4, 0.05), mat('gold'), -23.8, 3.05, -28.4));
    L.static.add(P.M(new THREE.CylinderGeometry(0.12, 0.16, 3.05, 12), mat('gold'), -23.8, 1.52, -29.7));
    const vipSign = P.sign('VIP EXPRESS · BARONESS ONLY', 1.8, 0.3, '#6f45b0', '#f2c14e'); vipSign.position.set(-23.8, 2.5, -29.5); L.static.add(vipSign);
    L.addBox(-24, 0, -29.9, -23.6, 3.4, -29.5);
    S('lift_board', -23.8, -28.1); S('op_post', -25.6, -26.4); S('lift_look', -21.5, -22);
    // control booth
    const BX0 = -35, BX1 = -31, BZ0 = -30.5, BZ1 = -26.5;
    const boothM = mat('paint', { color: '#c0392b', rough: 0.7 });
    L.wall('x', BZ0, BX0, BX1, { h: 2.6, t: 0.15, mat: boothM });
    L.wall('x', BZ1, BX0, BX1, { h: 2.6, t: 0.15, mat: boothM, doors: [{ at: -33, w: 1.6, h: 2.0, kind: 'window', sill: 1.0 }] });
    L.wall('z', BX0, BZ0, BZ1, { h: 2.6, t: 0.15, mat: boothM });
    L.wall('z', BX1, BZ0, BZ1, { h: 2.6, t: 0.15, mat: boothM, doors: [{ at: -27.6, w: 1.1, h: 2.1 }, { at: -29.6, w: 1.0, h: 2.0, kind: 'window', sill: 1.0 }] });
    K.windowGlass(g, 'x', BZ1, -33, 1.6, 1.0, 2.0); K.windowGlass(g, 'z', BX1, -29.6, 1.0, 1.0, 2.0);
    L.room(BX0, BZ0, BX1, BZ1, { h: 2.6, t: 0.15, floor: 'planks', floorScale: 1.4, wall: '#e8d8b8', crown: false });
    L.static.add(P.M(P.rbox(4.8, 0.22, 4.8, 0.06), roofM, -33, 2.71, -28.5)); L.static.add(P.M(P.rbox(4.9, 0.2, 4.9, 0.1), snowM, -33, 2.9, -28.5, { cast: false }));
    L.zone('booth', BX0, BZ0, BX1, BZ1, { allowed: ['skier', 'parkaGuard'], label: 'Lift control (staff only)' });
    const desk = new THREE.Group(); L.solid(desk, -34.4, -28.5, 0.7, 2.0, 1.0);
    desk.add(P.M(P.rbox(0.7, 1.0, 2.0, 0.04), mat('paint', { color: '#4a4f58', rough: 0.5 }), 0, 0.5, 0));
    desk.add(P.M(new THREE.PlaneGeometry(0.4, 0.3), mat('screen', { color: '#5fd4e8' }), 0.36, 0.95, -0.5, { ry: PI / 2, rz: 0, cast: false }));
    const lever = new THREE.Group(); lever.position.set(0.2, 1.0, 0.3); desk.add(lever);
    lever.add(P.M(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), mat('chrome'), 0, 0.25, 0));
    lever.add(P.M(new THREE.SphereGeometry(0.07, 12, 10), mat('red'), 0, 0.52, 0));
    lever.rotation.z = 0.6;
    const spd = P.sign('GENTLE · · · · LUDICROUS', 0.9, 0.14, '#111', '#ffd23f'); spd.position.set(0.36, 1.3, 0.3); spd.rotation.y = PI / 2; desk.add(spd);
    S('booth_desk', -33.6, -28.4);

    // ================================================================ sledding ridge + the giant snowman + portrait corner
    const RX0 = -17, RX1 = 3, RZ0 = -40, RZ1 = -25;
    L.floorBox(RX0, RZ0, RX1, RZ1, RIDGE, { mat: snowM });
    L.stairs(-20.6, -33.5, RX0, -31.3, 0, RIDGE, 'x', { mat: mat('lightwood') });
    const ridgeZ = L.zone('ridge', RX0, RZ0, RX1, RZ1, { y0: 2.2, label: 'Sledding ridge' }); ridgeZ.high = true;
    // slope in front of the snowman (decorative) + snow drift skirt
    const ramp = P.M(P.rbox(5, 0.4, Math.hypot(4, RIDGE), 0.15), snowM, -6, RIDGE / 2 - 0.2, RZ1 + 2, { rx: Math.atan2(RIDGE, 4), cast: false }); L.static.add(ramp);
    L.addBox(-8.4, 0, RZ1, -3.6, 1.6, RZ1 + 2.2, { sight: false, nav: true });
    for (let x = RX0 + 1; x < RX1; x += 2.6) if (Math.abs(x + 6) > 3) { const sb = snowBank(3.2, 1.6, 0.8); sb.position.set(x, 0, RZ1 + 0.1); L.static.add(sb); }
    // drifts soften the ridge into a hill
    for (let x = RX0 + 1.5; x < RX1; x += 3.2) if (Math.abs(x + 6) > 3.4) { const d = snowBank(4.6, 3.6, 2.3 + Math.sin(x) * 0.4); d.position.set(x, 0, RZ1 + 0.2); L.static.add(d); }
    for (let z = RZ0 + 1.5; z < RZ1; z += 3.2) for (const x of [RX0 - 0.1, RX1 + 0.1]) { if (x < -16 && z > -34.5 && z < -30) continue; const d = snowBank(3.6, 4.4, 2.2 + Math.cos(z) * 0.4); d.position.set(x, 0, z); L.static.add(d); }
    for (const [x, z] of [[RX0, RZ1], [RX1, RZ1]]) { const d = snowBank(5, 5, 2.6); d.position.set(x, 0, z); L.static.add(d); }
    const sledSign = P.sign('SLEDDING HILL · NO SNOWMEN ABOVE 3M', 2.6, 0.32, '#3b2a5a', '#fff4c8'); sledSign.position.set(-12.5, 1.2, -24.6); L.static.add(sledSign);
    L.static.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), darkW, -13.6, 0.6, -24.7)); L.static.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), darkW, -11.4, 0.6, -24.7));
    for (const [x, z, ry] of [[-14, -29, 0.4], [-1, -31, -0.7]]) { const sl = new THREE.Group(); sl.add(P.M(P.rbox(0.6, 0.08, 1.3, 0.04), mat('red'), 0, 0.2, 0)); for (const s of [-1, 1]) sl.add(P.M(new THREE.TorusGeometry(0.62, 0.025, 6, 16, PI * 0.6), mat('chrome'), s * 0.26, 0.48, -0.05, { ry: PI / 2, rz: PI * 1.2 })); sl.position.set(x, RIDGE, z); sl.rotation.y = ry; L.static.add(sl); }
    // the giant snowman (rolls when pushed)
    const sman = new THREE.Group(); sman.position.set(-6, RIDGE, RZ1 - 1.4); L.dynamic.add(sman);
    const spivot = new THREE.Group(); spivot.position.y = 2.0; sman.add(spivot);
    const sm = P.snowmanProp(); sm.scale.setScalar(3); sm.position.y = -2.0; spivot.add(sm);
    const stick = P.M(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), mat('wood'), 0.9, 1.0, 0.9, { rz: 0.5, rx: -0.4 }); sman.add(stick);
    const smBox = L.addBox(-7, RIDGE, RZ1 - 2.4, -5, RIDGE + 3.8, RZ1 - 0.4);
    // ice statue of the Baroness + easel
    const plinth = P.statueBase(0.7, 0.6); plinth.position.set(-10, 0, -20.4); L.static.add(plinth);
    const statue = new Character('baroness', { statue: true });
    statue.statueAnim = true; statue.play('cheer'); for (let i = 0; i < 40; i++) statue.update(0.05); statue.statueAnim = false;
    const im = iceMat(); statue.root.traverse(o => { if (o.isMesh) { o.material = im; } });
    statue.root.scale.setScalar(1.3); statue.root.position.set(-10, 0.7, -20.4); L.dynamic.add(statue.root);
    L.addBox(-10.7, 0, -21.1, -9.3, 3.0, -19.7);
    const es = easel(); L.solid(es, -6, -17.0, 0.8, 0.5, 1.7);
    S('portrait_pose', -6, -20.6); S('painter_spot', -6, -16.1); S('portrait_look', -12.5, -17.5);
    // ================================================================ groundskeeper shed (west)
    const SX0 = -39, SX1 = -33, SZ0 = 5, SZ1 = 10;
    const shedM = mat('paint', { color: '#6b4a2a', rough: 0.85 });
    L.wall('x', SZ0, SX0, SX1, { h: 2.6, t: 0.15, mat: shedM, doors: [{ at: -35.5, w: 1.3, h: 2.1 }] });
    L.wall('x', SZ1, SX0, SX1, { h: 2.6, t: 0.15, mat: shedM });
    L.wall('z', SX0, SZ0, SZ1, { h: 2.6, t: 0.15, mat: shedM });
    L.wall('z', SX1, SZ0, SZ1, { h: 2.6, t: 0.15, mat: shedM, doors: [{ at: 7.5, w: 1.4, h: 2.0, kind: 'window', sill: 1.0 }] });
    K.windowGlass(g, 'z', SX1, 7.5, 1.4, 1.0, 2.0);
    L.room(SX0, SZ0, SX1, SZ1, { h: 2.6, t: 0.15, floor: 'planks', floorScale: 1.4, wall: '#d9cbb0', crown: false });
    L.static.add(P.M(P.rbox(6.8, 0.22, 5.8, 0.06), roofM, -36, 2.71, 7.5)); L.static.add(P.M(P.rbox(6.9, 0.2, 5.9, 0.1), snowM, -36, 2.9, 7.5, { cast: false }));
    L.solid(P.table(1.6, 0.8, 0.85, 'lightwood'), -35.2, 9.4, 1.6, 0.8, 0.86);
    L.solid(P.shelf(1.4, 1.7, 0.4, 'lightwood', { kind: 'jars', seed: 3, shelves: 3 }), -38.6, 7.8, 0.4, 1.4, 1.7, { ry: PI / 2 });
    L.solid(P.toolbox(), -33.9, 9.4, 0.6, 0.4, 0.4);
    const gk = P.sign('GROUNDSKEEPER', 1.4, 0.3, '#3b2a5a', '#fff4c8'); gk.position.set(-35.5, 2.35, 4.88); gk.rotation.y = PI; L.static.add(gk);
    S('shed_door', -35.5, 3.6);
    // ================================================================ outside the fence: parking + ski school
    L.solid(P.van('#3b2a5a'), -31, 37.6, 2.1, 4.7, 2.2, { ry: PI / 2 });
    L.solid(P.van('#e8574a'), 8, 30, 2.1, 4.7, 2.2, { ry: 0.2 });
    L.solid(P.van('#2f6f5a'), -12, 31, 2.1, 4.7, 2.2, { ry: -0.15 });
    const QX0 = 22, QX1 = 30, QZ0 = 21, QZ1 = 27;
    const schoolM = mat('paint', { color: '#ff6b3d', rough: 0.7 });
    L.wall('x', QZ0, QX0, QX1, { h: 2.8, t: 0.15, mat: schoolM });
    L.wall('x', QZ1, QX0, QX1, { h: 2.8, t: 0.15, mat: schoolM });
    L.wall('z', QX0, QZ0, QZ1, { h: 2.8, t: 0.15, mat: schoolM, doors: [{ at: 24, w: 1.4, h: 2.2 }, { at: 26, w: 1.2, h: 2.0, kind: 'window', sill: 1.0 }] });
    L.wall('z', QX1, QZ0, QZ1, { h: 2.8, t: 0.15, mat: schoolM });
    K.windowGlass(g, 'z', QX0, 26, 1.2, 1.0, 2.0);
    L.room(QX0, QZ0, QX1, QZ1, { h: 2.8, t: 0.15, floor: 'planks', floorScale: 1.4, wall: '#f2e6cf', crown: false });
    L.static.add(P.M(P.rbox(8.8, 0.22, 6.8, 0.06), roofM, 26, 2.91, 24)); L.static.add(P.M(P.rbox(8.9, 0.2, 6.9, 0.1), snowM, 26, 3.1, 24, { cast: false }));
    const ss = P.sign('SKI SCHOOL · PIZZA! FRENCH FRIES!', 2.6, 0.36, '#ff6b3d', '#fff'); ss.position.set(21.88, 2.45, 24); ss.rotation.y = -PI / 2; L.static.add(ss);
    for (let i = 0; i < 3; i++) L.solid(P.locker('#ff6b3d'), 24.6 + i * 0.64, 26.5, 0.6, 0.5, 1.9, { ry: PI });
    L.solid(P.table(1.6, 0.8, 0.85, 'lightwood'), 28.6, 22.0, 1.6, 0.8, 0.86);
    for (let i = 0; i < 5; i++) { const sk = P.skis(); sk.position.set(29.6, 0, 23.0 + i * 0.6); sk.rotation.z = -0.12; L.static.add(sk); }
    S('inst_spot', 16, 25.5); S('pupil_a', 14.6, 27.4); S('pupil_b', 17.4, 27.6);
    // ================================================================ trees, snow banks, lamps
    const treeAt = [[-24, 12], [-18, 13.5], [-41, 2], [-40, -12], [-41, -22], [-37, -35], [-30, -38], [-22, -37], [6, -37], [9, -31], [13, -24], [19, -27], [27, -20], [33, -26], [38, -14], [36, -4], [31, 6], [37, 10], [29, 12], [14, 12], [-7, 13], [-30, -17], [-36, -19], [20, -18], [26, -10], [33, 2], [40, 20], [36, 30], [-40, 24], [-22, 28], [3, 40], [18, 39], [-12, -36], [-3, -36], [-15, -27.5]];
    treeAt.forEach(([x, z], i) => { const h = 5 + ((i * 37) % 10) / 10 * 4; const t = pine(h, i + 3); t.rotation.y = i; const onRidge = x > RX0 && x < RX1 && z > RZ0 && z < RZ1; L.solid(t, x, z, 0.6, 0.6, h, { y: onRidge ? RIDGE : 0 }); });
    for (let i = 0; i < 80; i++) { const a = i * 2.399, r = 50 + (i % 9) * 6; const t = pine(6 + (i % 5), i + 50); t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * 0.9); L.static.add(t); }
    for (const [x, z, w, d] of [[-20, 15.2, 5, 1.6], [12, 15.2, 6, 1.6], [34, 15.2, 6, 1.6], [-38.4, 14.6, 2.4, 1.6], [-30, 15.2, 4, 1.4], [-16, -14.8, 3, 1.2], [8, 3.4, 3, 1.4], [-41, -6, 2, 5]]) { const sb = snowBank(w, d, 0.9); sb.position.set(x, 0, z); L.static.add(sb); }
    for (const [x, z] of [[-4, 9], [4, 9], [-18, 2], [14, 9], [-24, -16], [-14, 15], [-20, -3], [-29, 20], [0, 22]]) L.solid(lampPost(), x, z, 0.35, 0.35, 3.4);
    for (const [x, z, s] of [[-9, 10, 1.0], [5, 11, 0.8], [20, 8, 1.1]]) { const sn = P.snowmanProp(); sn.scale.setScalar(s); L.solid(sn, x, z, 0.7, 0.7, 1.33 * s, { ry: -0.4 }); }
    // spots
    S('gate_post', 1.9, 16.9); S('yard_a', -10, 8); S('yard_b', 9, 8); S('staff_post', 25.2, 13.8); S('yard_c', 12.8, 3.6);
    S('west_a', -18.5, 4); S('kitchen_door', 11.0, -8);
    S('escape', -31, 34.5);
    this._parts = { plug, chunks, dump, fondue, cheese, cover, dial, panel, tub, thin, hole, cracks, valve, lever, gold, sman, spivot, smBox, statue, ice };
    this._chairs = chairs;
    return this._content(g, L);
  },

  _content(g, L) {
    const M = {
      level: L, spawn: { pos: V(-27, 0, 32), yaw: -1.0 }, exit: V(-31, 0, 34.5), exitR: 2.8, exitText: 'Escape! Get back to the van',
      speedrun: 480,
      accidents: ACC,
      opportunities: [
        { id: 'ice', name: 'On Thin Ice', steps: [{ at: 'item:wrench', text: 'Find a wrench (groundskeeper shed)' }, { at: [-37.1, 1.1, -6.5], text: 'Crank the pond bubbler (pump house)' }, { at: 'target', text: 'Wait for her triple axel' }] },
        { id: 'snowball', name: 'A Snowball\'s Chance', steps: [{ at: [-6, RIDGE + 1, -27], text: 'Climb the sledding ridge' }, { at: [-6, RIDGE + 1, -27], text: 'Push the giant snowman during her portrait' }] },
        { id: 'fondue', name: 'Fondon\'t', steps: [{ at: 'item:poison', text: 'Find the rat poison' }, { at: [6, 1, -9.5], text: 'Sneak into the kitchen (staff outfit)' }, { at: [6.4, 1.2, -9.4], text: 'Poison the 400-year-old cheese' }] },
        { id: 'hottub', name: 'Jacuzzi Jetpack', steps: [{ at: 'item:screwdriver', text: 'Find a screwdriver' }, { at: [23, 1.15, -9.2], text: 'Remove the jet safety cover' }, { at: [23, 1.15, -9.2], text: 'Crank the jets while she soaks' }] },
        { id: 'lift', name: 'Express to Nowhere', steps: [{ at: 'outfit:skier', text: 'Get a ski instructor outfit' }, { at: [-33, 1, -28.5], text: 'Sneak into the lift booth' }, { at: [-34.2, 1.3, -28.2], text: 'Set her chair to LUDICROUS speed' }] },
      ],
      challenges: [
        { id: 'hottub', name: 'Jacuzzi Jetpack', desc: 'Launch her out of the hot tub' },
        { id: 'lift', name: 'Express to Nowhere', desc: 'Fling her off the golden chairlift' },
        { id: 'snowball', name: 'A Snowball\'s Chance', desc: 'Flatten her with the giant snowman' },
        { id: 'ice', name: 'On Thin Ice', desc: 'Sink her through the ice rink' },
        { id: 'fondue', name: 'Fondon\'t', desc: 'Poison the fondue' },
        { id: 'slip', name: 'Black Ice Banana', desc: 'Slip her on a banana peel' },
        { id: 'skier', name: 'Pizza! French Fries!', desc: 'Disguise as a ski instructor' },
        { id: 'silent', name: 'Silent Oopsie', desc: 'Never get spotted' },
        { id: 'suitonly', name: 'Suit Only', desc: 'Finish without any disguise' },
        { id: 'cat', name: 'Cat Person', desc: 'Pet Noodle' },
        { id: 'selfie', name: 'Say Cheese', desc: 'Take a selfie with the target' },
        { id: 'speed', name: 'Downhill Run', desc: 'Finish in under 8 minutes' },
        { id: 'hide', name: 'Cold Storage', desc: 'Bury a body in a snow bank' },
      ],
    };
    M.start = (g) => this._start(g, M);
    M.update = (dt, g) => this._update(dt, g, M);
    M.onTargetDown = (npc, cause) => { if (M.accidents[cause] || (cause === 'fall' && npc.slipped)) g.challenge(cause === 'fall' ? 'slip' : cause); };
    M.onDisguise = (d) => { if (d === 'skier') { g.challenge('skier'); g.step('lift', 0); } };
    return M;
  },

  _start(g, M) {
    const L = g.level, P_ = this._parts;
    g.exitMarker = g.hud.marker(V(-31, 1.6, 34.5), '🚐', 'exit');
    // ---------------------------------------------------------------- snowfall + chimney smoke + hot tub steam
    this._snowRate = 1;
    let sAcc = 0, smokeT = 0, steamT = 0;
    L.onUpdate((dt) => {
      const c = g.camera.position;
      sAcc += dt * this._snowRate;
      while (sAcc > 0.05) { sAcc -= 0.05; g.particles.emit({ pos: [c.x, c.y + 3.5, c.z], n: 3, tile: 14, color: '#ffffff', size: 0.085, speed: 0.7, dir: [0.25, -1, 0.12], spread: 0.25, life: 5, box: [34, 9, 34], drag: 0, alpha: 0.9 }); }
      smokeT -= dt; if (smokeT <= 0) { smokeT = 0.35; g.particles.smoke(V(-6, H + 6.0, -14.65), 1, '#c9ced6'); }
      steamT -= dt; if (steamT <= 0) { steamT = 0.3; g.particles.emit({ pos: [TUB.x, 0.4, TUB.z], n: 1, tile: 0, color: '#ffffff', size: 0.7, speed: 0.35, dir: [0, 1, 0], spread: 0.2, life: 2.6, box: [2.6, 0.1, 2.6], grow: 2.4, alpha: 0.22, drag: 0.4 }); }
    });
    // ---------------------------------------------------------------- items
    g.spawnPickup('wrench', V(-35.6, 0.88, 9.4));
    g.spawnPickup('poison', V(-38.6, 1.25, 7.4));
    g.spawnPickup('screwdriver', V(28.4, 0.88, 22.0));
    g.spawnPickup('banana', V(8.0, 0.98, -13.4));
    g.spawnPickup('banana', V(-0.8, 1.12, -12.3));
    g.spawnPickup('fish', V(5.0, 0.98, -9.4));
    g.spawnPickup('coin', V(-5, 0.05, 12.5));
    g.spawnPickup('duck', V(TUB.x + 0.7, 0.3, TUB.z + 0.5));
    g.spawnPickup('rifle', V(-15.6, RIDGE + 0.05, -37.6));
    g.spawnPickup('pan', V(3.6, 0.98, -13.4));
    // outfits
    K.outfitSpot(g, V(25.2, 1.1, 26.2), 'skier', 'Borrow a ski instructor outfit (locker)', { time: 1.5 });
    K.outfitSpot(g, V(11.2, 1.0, -12.4), 'waiter', 'Grab a waiter uniform (laundry)', { time: 1.2 });
    // hiding spots: snow banks + dumpster
    for (const [x, z] of [[-20, 15.0], [12, 15.0], [-16, -14.8]]) K.hideSpot(g, null, V(x, 0.4, z), 'Bury body in the snow bank', { sound: 'thud', onHide: () => g.particles.puff(V(x, 0.6, z), 18, '#ffffff', 0.6) });
    K.hideSpot(g, P_.dump, V(8, 0.8, -15.6), 'Hide body in dumpster');
    // cameras + fuse box
    const cams = K.securityCameras(g, [
      { x: 1.7, y: 3.0, z: 1.7, yaw: -PI * 0.75, sweep: 0.55, range: 13, name: 'Great hall camera' },
      { x: 10.4, y: 3.0, z: -13.7, yaw: PI * 0.25, sweep: 0.6, range: 13, name: 'Terrace camera' },
      { x: -31.1, y: 2.5, z: -26.4, yaw: PI * 0.6, sweep: 0.5, range: 11, name: 'Lift camera' },
    ]);
    K.fuseBox(g, 8.6, 1.5, -4.86, 0, cams);

    // ---------------------------------------------------------------- cast
    const gate = g.addNPC('parkaGuard', { role: 'guard', name: 'Gate Guard', pos: V(1.9, 0, 16.9), yaw: 0, disguise: 'parkaGuard', routine: [{ at: 'gate_post', face: 0, action: 'guard', dur: 30 }] });
    K.metalDetector(g, 0, 16, gate);
    g.addNPC('parkaGuard', { role: 'guard', pos: V(-10, 0, 8), disguise: 'parkaGuard', palette: { skin: '#a8724c', hair: '#1a1210' }, routine: [{ at: 'yard_a', dur: 5, action: 'radio' }, { at: 'yard_b', dur: 4 }, { at: 'staff_post', dur: 7, action: 'guard', face: 0 }, { at: 'yard_c', dur: 5, action: 'guard', face: PI }] });
    g.addNPC('parkaGuard', { role: 'guard', pos: V(-18.5, 0, 4), disguise: 'parkaGuard', palette: { cloth1: '#7a1f33', cloth2: '#7a1f33' }, routine: [{ at: 'west_a', dur: 5, action: 'guard', face: PI }, { at: 'shed_door', dur: 4, action: 'search' }, { at: 'lift_look', dur: 6, action: 'radio' }, { at: 'portrait_look', dur: 5, action: 'guard', face: PI / 2 }, { at: 'rink_edge', dur: 5, action: 'guard', face: -PI / 2 }] });
    g.addNPC('parkaGuard', { role: 'guard', name: 'Spa Guard', pos: V(22.2, 0, -3.2), disguise: 'parkaGuard', palette: { skin: '#f3c8a8', cloth1: '#3b2a5a', cloth2: '#3b2a5a' }, routine: [
      { at: 'tub_guard', face: -PI / 2, action: 'guard', dur: 20, lines: [['self', 'The Baroness soaks every afternoon. Jets on "gentle". Always "gentle".'], ['self', 'That dial goes up to eleven, but there\'s a safety cover screwed over it. Thank goodness.']], range: 8, onHeard: () => g.discover('hottub') },
      { at: 'terrace_s', face: 0, action: 'guard', dur: 8 }, { at: 'kitchen_door', dur: 5, action: 'radio' },
    ] });
    // staff
    g.addNPC('chef', { role: 'staff', pos: V(3.3, 0, -12.6), disguise: 'chef', palette: { cloth1: '#f7f5f0' }, routine: [
      { at: 'chef_stove', face: PI, action: 'stir', dur: 14, lines: [['self', 'Four-hundred-year-old cheese for the Baroness\'s fondue. Nobody else may even SNIFF it.'], ['self', 'One pinch of anything funny in that wheel and... poof. No more Baroness.']], range: 7, onHeard: () => g.discover('fondue') },
      { at: 'chef_island', face: 0, action: 'stir', dur: 10 },
    ] });
    g.addNPC('waiter', { role: 'staff', pos: V(3.0, 0, -7.0), disguise: 'waiter', routine: [{ at: 'kitchen_pass', action: 'carry', dur: 3 }, { at: 'bar_b', action: 'carry', dur: 4 }, { at: 'terrace_serve', action: 'carry', dur: 5 }, { at: 'fire_b', action: 'carry', dur: 4 }] });
    const op = g.addNPC('skier', { role: 'worker', name: 'Lift Operator Lars', pos: V(-25.6, 0, -26.4), disguise: 'skier', palette: { cloth1: '#2e5aa8', cloth2: '#2e5aa8', pants: '#2e5aa8', hair: '#f2d24b' }, routine: [
      { at: 'op_post', face: PI / 2, action: 'guard', dur: 14, lines: [['self', 'Her golden chair has its own express cable. Speed lever goes from Gentle to... LUDICROUS.'], ['self', 'Nobody touches LUDICROUS. Not since the incident with the goat.']], range: 8, onHeard: () => g.discover('lift') },
      { at: 'booth_desk', face: -PI / 2, action: 'type', dur: 12 },
    ] });
    this._op = op;
    g.addNPC('skier', { role: 'staff', name: 'Ski Instructor', pos: V(16, 0, 25.5), disguise: 'skier', routine: [{ at: 'inst_spot', face: 0, action: 'point', dur: 10, lines: [['self', 'Pizza! PIZZA! Now French fries!'], ['self', 'And if you lose your uniform, there are spares in the school lockers. Like I keep doing.']], range: 7 }, { at: 'inst_spot', face: 0, action: 'clap', dur: 8 }] });
    g.addNPC('guestA', { role: 'guest', pos: V(14.6, 0, 27.4), palette: { cloth1: '#ff4f6d', hair: '#7a4a2a' }, routine: [{ at: 'pupil_a', face: PI, action: 'cower', dur: 12 }, { at: 'pupil_a', face: PI, action: 'shrug', dur: 8 }] });
    g.addNPC('ladyB', { role: 'guest', pos: V(17.4, 0, 27.6), palette: { cloth1: '#9fe3f7' }, routine: [{ at: 'pupil_b', face: PI, action: 'wave', dur: 9 }, { at: 'pupil_b', face: PI, action: 'cheer', dur: 9 }] });
    g.addNPC('guestC', { role: 'worker', name: 'Painter Pierre', pos: V(-6, 0, -16.1), palette: { cloth1: '#2a2a33', hair: '#1c1412' }, routine: [
      { at: 'painter_spot', face: PI, action: 'stir', dur: 16, lines: [['self', 'Zat giant snowman on ze ridge... wobbling like jelly. Held up by one little stick!'], ['self', 'One push and it rolls right down onto my model. Magnifique composition, terrible idea.']], range: 8, onHeard: () => g.discover('snowball') },
      { at: 'painter_spot', face: PI, action: 'stir', dur: 14 },
    ] });
    // guests
    g.addNPC('ladyA', { role: 'guest', pos: V(-7.6, 0, -11.6), palette: { cloth1: '#6f45b0', hair: '#f2d24b' }, routine: [{ at: 'fire_a', faceSpot: 'fire_b', action: 'talk', dur: 30 }, { at: 'fire_a', faceSpot: 'fire_b', action: 'drink', dur: 12 }] });
    g.addNPC('guestB', { role: 'guest', pos: V(-4.6, 0, -11.6), routine: [{ at: 'fire_b', faceSpot: 'fire_a', action: 'talk', dur: 30, lines: [['self', 'Did you know the Baroness OWNS the snow? She sends the clouds an invoice.'], ['ladyA', 'She bought the cold, too. Now we all have to pay to shiver.']], range: 8 }, { at: 'fire_b', faceSpot: 'fire_a', action: 'drink', dur: 10 }] });
    g.addNPC('ladyC', { role: 'guest', pos: V(RINK.x - 3, 0, RINK.z + 2), palette: { cloth1: '#ff6b3d' }, routine: [
      { at: 'skate_a', faceSpot: 'skate_b', action: 'talk', dur: 18, lines: [['self', 'The Baroness spins her triple axel right over the pond bubbler, you know.'], ['guestA', 'If anyone switched that thing on, the middle would melt to slush. SPLOOSH!']], range: 10, onHeard: () => g.discover('ice') },
      { at: 'skate_a', action: 'dance', dur: 14 },
    ] });
    g.addNPC('guestA', { role: 'guest', pos: V(RINK.x + 3, 0, RINK.z - 2.2), palette: { cloth1: '#2e5aa8', hair: '#f3f0ea' }, routine: [{ at: 'skate_b', faceSpot: 'skate_a', action: 'talk', dur: 18 }, { at: 'skate_b', action: 'dance', dur: 14 }] });
    g.addNPC('guestC', { role: 'guest', pos: V(-2.2, 0, -10.9), palette: { cloth1: '#4d6b3a' }, routine: [{ at: 'bar_a', face: PI, action: 'drink', dur: 25 }, { at: 'bar_a', faceSpot: 'bar_b', action: 'talk', dur: 15 }] });
    g.addNPC('ladyB', { role: 'guest', pos: V(-0.7, 0, -10.9), palette: { cloth1: '#f2c14e', hair: '#e07a3f' }, routine: [{ at: 'bar_b', face: PI, action: 'selfie', dur: 15 }, { at: 'bar_b', faceSpot: 'bar_a', action: 'talk', dur: 20 }] });
    // ---------------------------------------------------------------- the Baroness
    this._phase = null;
    const T = g.addNPC('baroness', { role: 'target', pos: V(RINK.x, 0, RINK.z), yaw: 0, stats: { speed: 1.1 } });
    T.fleeSpot = 'escape'; this._T = T;
    T.setRoutine([
      { at: 'rink_center', face: 0, action: 'dance', dur: 16, busy: true, lines: [['self', 'Behold! The Frostina Triple Axel!'], ['self', 'Spin! Spin! I am a priceless snowflake!']], range: 14, start: () => { this._phase = 'skate'; this._skateT = 0; }, end: () => { this._phase = null; } },
      { at: 'portrait_pose', face: 0, action: 'admire', dur: 18, busy: true, lines: [['self', 'Paint my good side, Pierre. Both sides are my good side.'], ['self', 'Make the snowman behind me look... poorer.']], range: 12, start: () => { this._phase = 'portrait'; }, end: () => { this._phase = null; } },
      { at: 'dining_head', face: PI / 2, snap: true, action: 'sitEat', opts: { seatY: 0.56 }, dur: 22, busy: true, lines: [['self', 'Ah, fondue. Cheese for people too rich to chew.'], ['self', 'Four hundred years old. Like my money.']], range: 10, start: () => { this._phase = 'fondue'; }, arrive: () => { P_.fondue.visible = true; this._fondueT = 0; }, end: () => { this._phase = null; P_.fondue.visible = false; } },
      { at: 'tub_center', face: PI / 2, y: -0.2, action: 'sit', opts: { seatY: 0.42 }, dur: 22, busy: true, lines: [['self', 'Ahhh. Jets on "gentle", like my personality.'], ['self', 'Nobody touch the dial. I own the bubbles.']], range: 10, start: () => { this._phase = 'tub'; if (this._state.coverOff) g.hud.toast('The Baroness is in the hot tub...', 'info'); }, end: () => { this._phase = null; } },
      { at: 'lift_board', face: 0, action: 'phone', dur: 16, busy: true, lines: [['self', 'LARS! My golden chair! Gently, Lars. GENTLY.'], ['self', 'Why is it not moving? I PAID for moving!']], range: 14, start: () => { this._phase = 'lift'; }, arrive: () => { if (this._state.ludicrous) this._launchLift(g); }, end: () => { this._phase = null; } },
    ]);
    g.addCat('noodle', V(-6, 0, -10.9));
    // ---------------------------------------------------------------- sabotage
    const st = this._state = { coverOff: false, jetsDone: false, thin: false, sunk: false, poisoned: false, ludicrous: false, launched: false, rolled: false };
    L.addInteract({ pos: V(23.0, 1.15, -9.2), radius: 1.7, need: ['screwdriver'], label: 'Unscrew the jet safety cover', time: 2.2, illegal: true, sound: 'squeak',
      visible: () => !st.coverOff, action: () => { st.coverOff = true; P_.cover.visible = false; g.step('hottub', 1); audio.play('spark'); g.hud.toast('Safety cover off. The dial is free...', 'good'); } });
    L.addInteract({ pos: V(23.0, 1.15, -9.2), radius: 1.7, label: () => this._phase === 'tub' ? 'Crank the jets to 11!' : 'Jet dial (wait for the Baroness)', illegal: true,
      visible: () => st.coverOff && !st.jetsDone, action: () => { if (this._phase === 'tub') this._jets(g); else { audio.play('buzzer'); g.hud.toast('Wait until she\'s soaking in the tub.', 'info'); } } });
    L.addInteract({ pos: V(-37.1, 1.1, -6.5), radius: 1.7, need: ['wrench'], label: 'Crank the pond bubbler to MAX', time: 2.4, illegal: true, sound: 'grind',
      visible: () => !st.thin, action: () => { st.thin = true; g.step('ice', 1); P_.valve.rotation.x = 1.4; audio.play('bubble'); g.hud.toast('Bubble bubble... the middle of the rink is getting thin.', 'good'); } });
    L.addInteract({ pos: V(6.4, 1.2, -9.4), radius: 1.7, need: ['poison'], label: 'Season the 400-year-old cheese', time: 2, illegal: true, sound: 'pour',
      visible: () => !st.poisoned, action: (p) => { st.poisoned = true; p.take('poison'); g.step('fondue', 2); audio.play('bubble'); g.particles.bubbles(V(6.4, 1.3, -9.4), 10); g.hud.toast('Extra aged. Extra deadly.', 'good'); } });
    L.addInteract({ pos: V(-34.2, 1.3, -28.2), radius: 1.6, label: 'Set the VIP chair to LUDICROUS', time: 1.2, illegal: true, sound: 'click',
      visible: () => !st.ludicrous, action: () => { st.ludicrous = true; P_.lever.rotation.z = -0.7; g.step('lift', 2); audio.play('powerdown'); audio.play('engine', { delay: 0.2 }); g.hud.toast('VIP Express: LUDICROUS. Next passenger is in for a treat.', 'good'); if (this._phase === 'lift' && this._T.pos.distanceTo(L.spots.lift_board) < 1.2) this._launchLift(g); } });
    L.addInteract({ pos: V(-6, RIDGE + 1.0, -27.0), radius: 1.9, label: () => this._phase === 'portrait' ? 'Push the giant snowman!' : 'Giant snowman (wait for the portrait)', illegal: true,
      visible: () => !st.rolled && g.player.pos.y > RIDGE - 0.5, action: () => { if (this._phase === 'portrait') this._rollSnowman(g); else { audio.play('boing'); g.hud.toast('Not yet. Wait until she poses for her portrait below.', 'info'); } } });
    g.hud.marker(V(23.0, 1.7, -9.2), '🛁', 'tool'); g.hud.marker(V(-37.1, 1.7, -6.5), '🧊', 'tool'); g.hud.marker(V(6.4, 1.6, -9.4), '🧀', 'tool'); g.hud.marker(V(-34.2, 1.9, -28.2), '🚡', 'tool'); g.hud.marker(V(-6, RIDGE + 4.4, -26.4), '☃️', 'tool');
    const origGive = g.player.give.bind(g.player);
    g.player.give = (k, n) => { const r = origGive(k, n); if (k === 'wrench') g.step('ice', 0); if (k === 'screwdriver') g.step('hottub', 0); if (k === 'poison') g.step('fondue', 0); return r; };
    // ---------------------------------------------------------------- random events
    K.randomEvents(g, [
      { name: 'Random event: Avalanche drill! (It\'s just a drill)', run: (g) => { audio.play('alarm', { vol: 0.5 }); for (const n of g.npcs) if (!n.isDown && n.state === 'routine' && n.role !== 'target') { n.doNow({ action: 'cower', dur: 7 }); n.ignore = true; g.after(7, () => { n.ignore = false; }); } const T = this._T; if (T && !T.isDown) T.bark('I did NOT authorize an avalanche!', 4); } },
      { name: 'Random event: YETI SIGHTING!', run: (g) => { audio.play('gasp'); for (const n of g.npcs) if (!n.isDown && n.state === 'routine' && n.role !== 'target') { n.doNow({ action: 'point', face: PI, dur: 9 }); n.bark(pick(['THERE! On the mountain!', 'Is it friendly?!', 'It\'s wearing a scarf!', 'That\'s just Gary in a coat.']), 5); n.ignore = true; g.after(9, () => { n.ignore = false; }); } g.hud.toast('Everyone is staring at the mountain...', 'info'); } },
      { name: 'Random event: Snowball fight!', run: (g) => { const gd = g.npcs.find(n => n.role === 'guard' && !n.isDown && n.state === 'routine'); for (const n of g.npcs) if (n.role === 'guest' && !n.isDown && n.state === 'routine') { n.doNow({ action: pick(['cheer', 'dance', 'clap']), dur: 8 }); g.particles.puff(n.headPos(), 6, '#ffffff', 0.3); } if (gd) { audio.play('bonk'); g.particles.puff(gd.headPos(), 14, '#ffffff', 0.4); gd.bark('WHO THREW THAT?!', 3); gd.knockout(V(0, 1.5, 1), { dur: 6 }); } } },
      { name: 'Random event: Hot cocoa is served!', run: (g) => { audio.play('pour'); for (const n of g.npcs) if (n.role === 'guest' && !n.isDown && n.state === 'routine') { n.doNow({ action: 'drink', dur: 12 }); n.bark(pick(['Mmm, marshmallows!', 'Is this... gold-leaf cocoa?', 'Ahh, toasty.']), 5); } } },
      { name: 'Random event: The Baroness bought better weather', run: (g) => { this._snowRate = 0; audio.play('cash'); g.hud.toast('The snow has been cancelled. Invoice sent to the clouds.', 'info'); g.after(40, () => { this._snowRate = 2.2; g.hud.toast('The clouds refused to pay. Snowstorm!', 'info'); g.after(25, () => { this._snowRate = 1; }); }); } },
      { name: 'Random event: Icicle drop!', run: (g) => { const gd = g.npcs.find(n => n.role === 'guard' && !n.isDown && n.state === 'routine' && n.pos.x > -15 && n.pos.x < 25 && n.pos.z > -16 && n.pos.z < 6); if (!gd) { audio.play('crash'); return; } audio.play('whoosh'); g.after(0.4, () => { if (gd.isDown) return; audio.play('bonk'); audio.play('crash', { vol: 0.5 }); g.particles.sparks(gd.headPos(), 12, ['#dff4ff', '#ffffff']); gd.knockout(V(0.5, 1, 0.5), { dur: 9 }); }); } },
    ]);
    g.after(1.5, () => T.say('Out of my way, peasants! This is MY snow!', { range: 99, subtitle: false }));
  },

  // ---------------------------------------------------------------- accidents
  _jets(g) {
    const T = this._T, st = this._state, P_ = this._parts;
    if (st.jetsDone) return; st.jetsDone = true;
    P_.dial.rotation.z = -2.6; audio.play('click'); audio.play('engine'); audio.play('bubble', { delay: 0.2 });
    g.step('hottub', 2);
    let t = 0;
    g.fx.push((dt) => { t += dt; if (Math.random() < 0.8) g.particles.bubbles(V(TUB.x + (Math.random() - 0.5) * 2.4, 0.35, TUB.z + (Math.random() - 0.5) * 2.4), 3); return t > 1.6; });
    g.after(1.2, () => {
      audio.play('rocket'); audio.play('boom', { vol: 0.6 }); g.particles.splash(V(TUB.x, 0.4, TUB.z), 90);
      g.particles.emit({ pos: [TUB.x, 0.4, TUB.z], n: 50, tile: 8, colors: ['#bfeaff', '#ffffff'], size: 0.35, speed: 11, dir: [0, 1, 0], spread: 0.15, life: 1.4, gravity: 9 });
      g.noise(V(TUB.x, 0.5, TUB.z), 22, 'crash');
      if (this._phase === 'tub' && !T.isDown && T.pos.distanceTo(V(TUB.x, T.pos.y, TUB.z)) < 1.4) {
        T.say('The bubbles! They\'re too ENTHUSIASTIC—', { range: 20 }); T.stopMove(); T.task = null; T.char.stop();
        T.pos.y = 0.3; T.kill('hottub', V(0.6, 19, 1.2), { spin: 2.5 });
      } else g.hud.toast('WHOOSH! A geyser... but nobody was in it.', 'bad');
    });
  },
  _thinIce(g) {
    const T = this._T, st = this._state, P_ = this._parts;
    if (st.sunk) return; st.sunk = true;
    audio.play('crash'); audio.play('splash', { delay: 0.25 });
    P_.cracks.visible = true; P_.thin.visible = false; P_.hole.visible = true; P_.plug.visible = false; P_.chunks.visible = true;
    let bt = 0; g.fx.push((dt) => { bt += dt; P_.chunks.children.forEach((c, i) => { c.position.y = -0.22 + Math.sin(bt * 2 + i) * 0.03; }); return bt > 30; });
    const L = g.level, hx = RINK.x, hz = RINK.z;
    L.holes.push({ x0: hx - 1.2, z0: hz - 1.2, x1: hx + 1.2, z1: hz + 1.2, y: -1.0 });
    const prevW = g.waterLevelAt;
    g.waterLevelAt = (x, z) => (Math.hypot(x - hx, z - hz) < 1.5 ? -0.25 : (prevW ? prevW(x, z) : null));
    g.particles.splash(V(hx, 0, hz), 60); g.particles.puff(V(hx, 0.2, hz), 14, '#e6f6ff', 0.5);
    g.noise(V(hx, 0, hz), 18, 'crash');
    T.say('Is the ice supposed to go... CRUNCH—', { range: 20 }); T.stopMove(); T.task = null; T.char.stop();
    T.kill('ice', V(0, -2, 0.3), { spin: 1.5 });
  },
  _rollSnowman(g) {
    const T = this._T, st = this._state, P_ = this._parts;
    if (st.rolled) return; st.rolled = true;
    g.step('snowball', 1);
    P_.smBox.enabled = false;
    audio.play('creak'); audio.play('whoosh', { delay: 0.3 });
    const s = P_.sman, piv = P_.spivot;
    const z0 = s.position.z, path = [[z0, RIDGE], [-25, RIDGE], [-21.4, 0], [-20.2, 0]];
    let d = 0, v = 0.8; const total = path.reduce((a, p, i) => i ? a + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0, 0);
    let hit = false;
    g.fx.push((dt) => {
      v += 7 * dt; d += v * dt;
      let rem = d, z = path[0][0], y = path[0][1];
      for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); if (rem <= l) { const f = rem / l; z = path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f; y = path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f; break; } rem -= l; z = path[i][0]; y = path[i][1]; }
      s.position.z = z; s.position.y = y; piv.rotation.x += v * dt / 1.6; s.scale.setScalar(1 + Math.min(0.25, d * 0.02));
      if (Math.random() < 0.6) g.particles.puff(V(-6 + (Math.random() - 0.5) * 2, y + 0.2, z), 2, '#ffffff', 0.4);
      if (!hit && d >= total - 0.4) {
        hit = true;
        audio.play('crash'); audio.play('thud'); audio.play('boom', { vol: 0.5 });
        g.particles.puff(V(-6, 1.2, -20.4), 50, '#ffffff', 1.0); g.particles.emit({ pos: [-6, 1.5, -20.4], n: 60, tile: 0, color: '#ffffff', size: 0.4, speed: 6, dir: [0, 0.6, 0], spread: 1, life: 1.2, gravity: 8 });
        g.noise(V(-6, 1, -20.4), 20, 'crash');
        s.visible = false;
        const pile = new THREE.Group(); pile.position.set(-6, 0, -20.0); g.level.dynamic.add(pile);
        pile.add(P.M(new THREE.SphereGeometry(1.6, 20, 10, 0, PI * 2, 0, PI / 2), mat('paint', { color: SNOWC, rough: 0.95 }), 0, 0, 0, { s: [1.2, 0.55, 1] }));
        const hat = P.M(new THREE.CylinderGeometry(0.4, 0.4, 0.7, 16), mat('black'), 0.6, 1.0, 0.4, { rz: 0.5 }); pile.add(hat);
        pile.add(P.M(new THREE.ConeGeometry(0.12, 0.6, 10), mat('paint', { color: '#ff8a2a' }), -0.4, 0.85, 0.6, { rx: 1.2 }));
        if (this._phase === 'portrait' && !T.isDown && T.pos.distanceTo(V(-6, T.pos.y, -20.6)) < 1.8) {
          T.stopMove(); T.task = null; T.char.stop();
          T.kill('snowball', V(0, 3, 7), { spin: 2 });
        } else g.hud.toast('KA-FLUMPH. Very dramatic. She wasn\'t there, though.', 'bad');
        return true;
      }
    });
  },
  _launchLift(g) {
    const T = this._T, st = this._state, P_ = this._parts;
    if (st.launched || T.isDown) return; st.launched = true;
    T.say('Gently, Lars... GENTLY... LAAAARS!', { range: 30 });
    audio.play('engine'); audio.play('whoosh', { delay: 0.2 }); audio.play('boing', { delay: 0.1 });
    this._liftSpeed = 30; g.after(4, () => { this._liftSpeed = 1.3; });
    g.noise(V(-23.8, 1, -28), 20, 'crash');
    g.particles.puff(V(-23.8, 0.3, -28.2), 16, '#ffffff', 0.5);
    T.stopMove(); T.task = null; T.char.stop();
    T.kill('lift', V(1.5, 12, -8), { spin: 3 });
    const ch = P_.gold, start = ch.position.clone(), dir = V(0, 44 - 2.9, -175 + 28.4).normalize();
    let t = 0;
    g.fx.push((dt) => {
      t += dt; const s = t * t * 30;
      ch.position.copy(start).addScaledVector(dir, s); ch.rotation.x = Math.min(0.7, t * 1.5);
      if (s > 260) { ch.visible = false; return true; }
    });
  },

  _update(dt, g, M) {
    const T = this._T, st = this._state, p = g.player, P_ = this._parts;
    if (!T) return;
    // step tracking
    if (p.pos.y > RIDGE - 0.4 && p.pos.x > -17 && p.pos.x < 3 && p.pos.z < -25) g.step('snowball', 0);
    if (p.pos.x > 2 && p.pos.x < 10 && p.pos.z > -14 && p.pos.z < -5) g.step('fondue', 1);
    if (p.pos.x > -35 && p.pos.x < -31 && p.pos.z > -30.5 && p.pos.z < -26.5) g.step('lift', 1);
    // thin ice: wet patch fades in after the bubbler is cranked
    if (st.thin && !st.sunk) { P_.thin.material.opacity = Math.min(0.55, P_.thin.material.opacity + dt * 0.1); if (Math.random() < dt * 3) g.particles.bubbles(V(RINK.x + (Math.random() - 0.5) * 2, 0.05, RINK.z + (Math.random() - 0.5) * 2), 1); }
    if (this._phase === 'skate' && !T.isDown) {
      this._skateT = (this._skateT || 0) + dt;
      if (st.thin && !st.sunk && this._skateT > 4 && T.pos.distanceTo(V(RINK.x, T.pos.y, RINK.z)) < 1.3) this._thinIce(g);
    }
    // fondue dinner
    if (this._phase === 'fondue' && !T.isDown) {
      this._fondueT = (this._fondueT || 0) + dt;
      if (st.poisoned && this._fondueT > 7) {
        st.poisoned = false;
        T.char.setExpression('sad', 99); T.say('This cheese tastes... four hundred years too old.', { range: 15 });
        audio.play('gulp'); audio.play('hiccup', { delay: 0.8 });
        g.after(2.2, () => { if (!T.isDown) { T.char.stop(); T.kill('fondue', V(-1.2, 0.5, 0), { spin: 0.4 }); g.particles.bubbles(T.headPos(), 20); } });
      }
    }
  },
};
