// CONTRACT 2 — The Money Pit: Chad Cryptowski's midnight "to the moon" party on his brand-new superyacht.
import * as THREE from 'three';
import { Level } from '../world/level.js';
import * as P from '../world/props.js';
import { mat } from '../world/materials.js';
import { waterMaterial } from '../world/env.js';
import { audio } from '../engine/audio.js';
import { pick } from '../game/npc.js';
import * as K from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const ACC = {
  anchor: { id: 'yacht_anchor', name: 'Anchors Aweigh' },
  speaker: { id: 'yacht_speaker', name: 'The Bass Drop' },
  sushi: { id: 'yacht_sushi', name: 'Fugu-ed Up' },
  jetski: { id: 'yacht_jetski', name: 'Jet Ski Jackpot' },
  overboard: { id: 'yacht_overboard', name: 'Man Overboard' },
  slip: { id: 'yacht_slip', name: 'Slippery When Wet' },
};
const WL = -0.7;          // harbour water level
const H = 2.9;            // salon height
const UP = H + 0.28;      // upper deck height

// hull outline (deck edge) at a given inset, in (x, z)
function hullShape(inset = 0) {
  const W = 6 - inset, X0 = -24 + inset, XB = 12, XT = 27 - inset * 2.2, r = 1.6 - inset * 0.5;
  const s = new THREE.Shape();
  s.moveTo(X0 + r, -W); s.lineTo(XB, -W); s.quadraticCurveTo(XT - 4, -W, XT, 0); s.quadraticCurveTo(XT - 4, W, XB, W);
  s.lineTo(X0 + r, W); s.quadraticCurveTo(X0, W, X0, W - r); s.lineTo(X0, -W + r); s.quadraticCurveTo(X0, -W, X0 + r, -W);
  return s;
}
function hullBand(top, depth, m, holeInset = null, bevel = 0.06) {
  const sh = hullShape(0);
  if (holeInset !== null) sh.holes.push(new THREE.Path(hullShape(holeInset).getPoints(20).reverse()));
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 });
  return P.M(geo, m, 0, top, 0, { rx: PI / 2 });
}
function jetSki() {
  const g = new THREE.Group();
  const gold = mat('gold');
  g.add(P.M(new THREE.SphereGeometry(0.5, 24, 14), gold, 0, 0.32, 0, { s: [2.3, 0.62, 0.95] }));
  g.add(P.M(P.rbox(1.1, 0.22, 0.42, 0.1), mat('black'), -0.25, 0.68, 0));
  g.add(P.M(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 8), gold, 0.45, 0.78, 0, { rz: 0.5 }));
  g.add(P.M(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), mat('chrome'), 0.55, 0.98, 0, { rx: PI / 2 }));
  g.add(P.M(P.rbox(0.3, 0.12, 0.5, 0.05), mat('glass', { color: '#334', opacity: 0.7 }), 0.75, 0.75, 0, { rz: 0.6 }));
  const tag = P.sign('CHAD', 0.5, 0.14, '#ff4f9a', '#fff'); tag.position.set(0.1, 0.45, 0.47); g.add(tag);
  return g;
}
function anchorModel() {
  const g = new THREE.Group(), m = mat('darksteel');
  g.add(P.M(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 10), m, 0, 0, 0));
  g.add(P.M(new THREE.TorusGeometry(0.12, 0.035, 8, 16), m, 0, 0.66, 0));
  g.add(P.M(new THREE.TorusGeometry(0.42, 0.06, 8, 24, PI), m, 0, -0.2, 0, { rz: PI }));
  for (const s of [-1, 1]) g.add(P.M(new THREE.ConeGeometry(0.1, 0.24, 8), m, s * 0.42, -0.12, 0));
  g.add(P.M(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), m, 0, 0.42, 0, { rz: PI / 2 }));
  return g;
}
function velvetRope(g, pts) {
  const L = g.level;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    L.static.add(P.M(new THREE.CylinderGeometry(0.04, 0.05, 0.95, 10), mat('gold'), x, 0.48, z));
    L.static.add(P.M(new THREE.SphereGeometry(0.06, 10, 8), mat('gold'), x, 0.98, z));
    L.static.add(P.M(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 16), mat('gold'), x, 0.02, z));
    if (i < pts.length - 1) {
      const [x2, z2] = pts[i + 1];
      const curve = new THREE.QuadraticBezierCurve3(V(x, 0.9, z), V((x + x2) / 2, 0.62, (z + z2) / 2), V(x2, 0.9, z2));
      L.static.add(P.M(new THREE.TubeGeometry(curve, 12, 0.025, 6), mat('velvet', { color: '#b0182f' }), 0, 0, 0, { cast: false }));
      L.addBox(Math.min(x, x2) - 0.08, 0, Math.min(z, z2) - 0.08, Math.max(x, x2) + 0.08, 1.0, Math.max(z, z2) + 0.08, { sight: false });
    }
  }
}
function container(color) {
  const g = new THREE.Group();
  const m = mat('paint', { color, rough: 0.6, metal: 0.3 });
  g.add(P.M(P.rbox(6, 2.6, 2.4, 0.04), m, 0, 1.3, 0));
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) g.add(P.M(P.rbox(0.12, 2.3, 0.05, 0.02), m, -2.7 + i * 0.415, 1.3, s * 1.22, { cast: false }));
  for (const s of [-1, 1]) g.add(P.M(P.rbox(0.06, 2.4, 2.3, 0.02), mat('darksteel'), s * 3.0, 1.3, 0, { cast: false }));
  return g;
}

export default {
  id: 'yacht', env: 'night', music: 'yacht', name: 'The Money Pit',
  oopsies: Object.values(ACC),
  intro: 'Chad Cryptowski is throwing a "to the moon" party on his new superyacht. Liquidate his position. Permanently.',
  build(g) {
    const L = new Level({ x0: -40, z0: -30, x1: 40, z1: 44 });
    g.level = L;
    const S = (n, x, z, y = 0) => { L.spots[n] = V(x, y, z); return L.spots[n]; };
    g.stepSound = 'stepHard';

    // ================================================================ harbour water + dock
    const HOLES = [{ x0: -90, z0: -90, x1: 90, z1: -6 }, { x0: -90, z0: -6, x1: -24, z1: 14 }, { x0: 27, z0: -6, x1: 90, z1: 14 }, { x0: -24, z0: 6, x1: -1.3, z1: 14 }, { x0: 1.3, z0: 6, x1: 27, z1: 14 }];
    for (const h of HOLES) L.holes.push({ ...h, y: -3.2 });
    g.waterLevelAt = (x, z) => HOLES.some(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) ? WL : null;
    const water = P.M(new THREE.PlaneGeometry(400, 214), waterMaterial('#123a5c', { rep: 40, opacity: 0.94 }), 0, WL, 14 - 107, { rx: -PI / 2, cast: false, receive: true });
    water.userData.noMerge = true; L.dynamic.add(water);
    L.static.add(P.M(new THREE.PlaneGeometry(400, 214), mat('paint', { color: '#0b1a2a', rough: 1 }), 0, -3.2, 14 - 107, { rx: -PI / 2, cast: false }));
    K.ground(g, -120, 14, 120, 120, 'concrete', 3, 0);
    K.ground(g, -40, 14, 40, 19.5, 'planks', 1.6, 0.004);
    L.static.add(P.M(P.rbox(240, 3.2, 0.5, 0.05), mat('tex', { tex: 'concrete', rep: [60, 1] }), 0, -1.6, 13.85));
    L.static.add(P.M(P.rbox(240, 0.16, 0.6, 0.05), mat('paint', { color: '#d9c06a', rough: 0.7 }), 0, 0.02, 14.2, { cast: false }));
    // underwater walls: dock edge (with ladder gaps) and hull
    for (const [a, b] of [[-90, -13], [-10.6, 10.4], [13, 90]]) L.addBox(a, -3.2, 13.85, b, -0.02, 14.0, { nav: false });
    L.addBox(-24, -3.2, -6, 27, -0.05, 6, { nav: false });
    L.addBox(-1.3, -3.2, 6, 1.3, -0.05, 14, { nav: false });
    // ladders out of the water
    for (const x of [-11.8, 11.7]) {
      L.stairs(x - 0.6, 12.3, x + 0.6, 13.85, -1.9, -0.02, 'z', { mat: mat('darksteel') });
      for (const s of [-1, 1]) L.static.add(P.M(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 8), mat('chrome'), x + s * 0.62, 0.3, 13.9, { rx: 0.2 }));
    }
    K.skyline(g, { z: -120 });
    // the moon's reflection & far lighthouse blink
    const lh = new THREE.Group(); lh.position.set(-75, 0, -60);
    lh.add(P.M(new THREE.CylinderGeometry(1.2, 1.8, 14, 16), mat('paint', { color: '#f4f1ea' }), 0, 7, 0));
    for (let i = 0; i < 3; i++) lh.add(P.M(new THREE.CylinderGeometry(1.25, 1.35, 1.2, 16), mat('red'), 0, 2 + i * 4, 0));
    const beacon = P.M(new THREE.SphereGeometry(0.9, 12, 10), mat('emissive', { color: '#fff1b0', i: 6 }), 0, 14.8, 0); lh.add(beacon);
    lh.traverse(o => { o.userData.noMerge = true; }); L.root.add(lh);
    L.onUpdate((dt) => { beacon.visible = (g.time % 3) < 1.6; });

    // ================================================================ the yacht "HODL MY BEER"
    const white = mat('paint', { color: '#f7f6f2', rough: 0.22, metal: 0.05 });
    const navy = mat('paint', { color: '#15274b', rough: 0.3, metal: 0.1 });
    const teak = mat('tex', { tex: 'planks', rep: [0.42, 0.42], color: '#e3bd8a', rough: 0.55 });
    L.static.add(hullBand(0.06, 0.5, white, 0.22));
    L.static.add(hullBand(-0.47, 0.1, mat('gold'), 0.22, 0.02));
    L.static.add(hullBand(-0.6, 2.6, navy, null, 0.1));
    const deckGeo = new THREE.ShapeGeometry(hullShape(0.2), 20);
    L.static.add(P.M(deckGeo, teak, 0, 0.004, 0, { rx: -PI / 2, cast: false }));
    const nameTex = P.sign('HODL MY BEER', 3.6, 0.5, '#15274b', '#f2c14e'); nameTex.position.set(-24.08, -0.2, 0); nameTex.rotation.y = -PI / 2; L.static.add(nameTex);
    for (const s of [-1, 1]) { const nm = P.sign('HODL MY BEER', 3.2, 0.42, '#f7f6f2', '#15274b'); nm.position.set(16, -0.2, s * 5.93); nm.rotation.y = s > 0 ? 0 : PI; L.static.add(nm); }
    // deck rails, with openings for the gangway and the swim platform
    const railPts = hullShape(0.12).getPoints(10).map(v => [v.x, v.y]);
    K.railing(g, railPts, { y: 0, h: 1.05, gaps: [[-1.5, 4.5, 1.5, 7], [-25, -1.3, -23, 1.3]] });

    // ---------------------------------------------------------------- salon + galley
    const win = (at, w = 2.2) => ({ at, w, h: 2.45, kind: 'window', sill: 0.75 });
    const W = { h: H, t: 0.2, mat: white, trim: 'chrome' };
    L.wall('x', -4.6, -14, 8, { ...W, doors: [{ at: 0.5, w: 1.3 }, win(-10.5, 2.4), win(-4, 2.6), win(4, 2.6)] });
    L.wall('x', 4.6, -14, 8, { ...W, doors: [{ at: 0.5, w: 1.3 }, win(-10.5, 2.4), win(-4, 2.6), win(4, 2.6)] });
    L.wall('z', -14, -4.6, 4.6, { ...W, doors: [{ at: 2.4, w: 1.2 }, win(-1.6, 1.8)] });
    L.wall('z', 8, -4.6, 4.6, { ...W, doors: [{ at: 0, w: 1.6 }, win(-2.8, 1.8), win(2.8, 1.8)] });
    for (const at of [-10.5, -4, 4]) for (const c of [-4.6, 4.6]) K.windowGlass(g, 'x', c, at, at === -10.5 ? 2.4 : 2.6, 0.75, 2.45);
    K.windowGlass(g, 'z', -14, -1.6, 1.8, 0.75, 2.45);
    for (const at of [-2.8, 2.8]) K.windowGlass(g, 'z', 8, at, 1.8, 0.75, 2.45);
    L.wall('z', -7, -4.6, 4.6, { h: H, t: 0.16, color: '#f2f0ea', doors: [{ at: -2.6, w: 1.2 }] });
    L.room(-14, -4.6, -7, 4.6, { h: H, floor: 'checker', floorScale: 1.2, wall: '#f4f2ec', wainscot: '#2f6f9a', wainH: 0.95, trim: 'chrome', crown: false });
    L.room(-7, -4.6, 8, 4.6, { h: H, floor: 'carpet', floorScale: 2, wall: '#ebe5da', wainscot: '#3a3046', wainH: 0.9, trim: 'gold' });
    L.zone('galley', -14, -4.6, -7, 4.6, { allowed: ['chef', 'waiter', 'sailor'], label: 'Galley (staff only)' });
    // roof / upper deck
    L.static.add(P.M(P.rbox(23.6, 0.28, 10.5, 0.12, 2), white, -3, H + 0.14, 0));
    L.static.add(P.M(new THREE.PlaneGeometry(23.2, 10.1), teak, -3, UP + 0.004, 0, { rx: -PI / 2, cast: false }));
    L.addBox(-14.8, H, -5.25, 8.8, UP, 5.25, { walk: true });
    K.railing(g, [[-14.65, 5.1], [8.65, 5.1], [8.65, -5.1], [-14.65, -5.1], [-14.65, 5.1]], { y: UP, h: 1.0, gaps: [[-15, -4.6, -14.2, -2.7]] });
    L.stairs(-18.3, -4.45, -14.65, -2.85, 0, UP, 'x', { mat: teak });
    const bridgeZ = L.zone('bridge', -14.8, -5.3, 8.8, 5.3, { allowed: ['sailor'], label: 'Bridge deck (crew only)', y0: 2.4 }); bridgeZ.high = true;
    // helm + mast
    const helm = new THREE.Group(); helm.position.set(6.6, UP, 0); L.static.add(helm);
    helm.add(P.M(P.rbox(1.0, 1.0, 2.2, 0.1), white, 0, 0.5, 0));
    helm.add(P.M(new THREE.PlaneGeometry(0.5, 1.6), mat('screen', { color: '#3fd0ff' }), -0.505, 0.75, 0, { ry: -PI / 2, cast: false }));
    helm.add(P.M(new THREE.TorusGeometry(0.32, 0.03, 8, 24), mat('wood'), -0.62, 0.95, 0, { ry: PI / 2 }));
    L.addBox(6.1, UP, -1.1, 7.1, UP + 1.0, 1.1);
    const mast = new THREE.Group(); mast.position.set(2.5, UP, 0); L.static.add(mast);
    mast.add(P.M(new THREE.CylinderGeometry(0.1, 0.16, 4.2, 12), white, 0, 2.1, 0));
    mast.add(P.M(P.rbox(0.12, 0.12, 2.4, 0.04), white, 0, 3.4, 0));
    mast.add(P.M(new THREE.SphereGeometry(0.4, 16, 12), white, 0, 4.4, 0, { s: [1, 0.7, 1] }));
    mast.add(P.M(new THREE.SphereGeometry(0.08, 8, 6), mat('emissive', { color: '#ff3b3b', i: 5 }), 0, 4.75, 0));
    L.addBox(2.35, UP, -0.15, 2.65, UP + 4.2, 0.15);
    for (const [x, z] of [[-6, -3], [-6, 3], [-3, -3], [-3, 3]]) L.solid(P.lounger('#f4f1ea'), x, z, 0.7, 1.9, 0.6, { y: UP });
    L.solid(P.telescope(), 5.2, -4.2, 0.4, 0.4, 1.5, { y: UP });
    // string lights from the mast to bow and stern
    const top = V(2.5, UP + 4.0, 0);
    K.stringLights(g, top, V(26.2, 1.15, 0), { sag: 1.2 });
    K.stringLights(g, top, V(-23.3, 1.15, 5.3), { sag: 1.4 });
    K.stringLights(g, top, V(-23.3, 1.15, -5.3), { sag: 1.4 });
    K.stringLights(g, top, V(12, 1.15, 5.7), { sag: 0.8 });
    K.stringLights(g, top, V(12, 1.15, -5.7), { sag: 0.8 });

    // ---------------------------------------------------------------- galley
    L.solid(P.counter(4.6, 0.7, 0.92, 'mint', 'steel'), -10.6, -4.1, 4.6, 0.7, 0.95);
    L.solid(P.stove(1.2), -13.2, -4.1, 1.2, 0.7, 0.95);
    L.solid(P.fridge(), -13.45, 3.6, 0.85, 0.7, 2.0, { ry: PI / 2 });
    L.solid(P.counter(2.6, 1.0, 0.92, 'mint', 'lightwood'), -10.4, 0.6, 2.6, 1.0, 0.95);
    L.solid(P.shelf(1.6, 1.8, 0.4, 'lightwood', { kind: 'jars', seed: 4 }), -8.6, 4.2, 1.6, 0.4, 1.8);
    const kpl = P.pendantLamp('#2f6f9a'); kpl.position.set(-10.4, 2.5, 0.6); L.static.add(kpl);
    // the sushi platter (fugu!)
    const platter = new THREE.Group(); platter.position.set(-9.6, 0.95, -4.0); L.dynamic.add(platter);
    platter.add(P.M(P.rbox(0.7, 0.04, 0.4, 0.02), mat('darkwood'), 0, 0.02, 0));
    for (let i = 0; i < 8; i++) { const sx = -0.27 + (i % 4) * 0.18, sz = -0.08 + Math.floor(i / 4) * 0.16; platter.add(P.M(P.rbox(0.12, 0.05, 0.07, 0.025), mat('white'), sx, 0.065, sz)); platter.add(P.M(P.rbox(0.12, 0.025, 0.075, 0.012), mat('paint', { color: i % 2 ? '#ff8a6a' : '#f6e8d8', rough: 0.3 }), sx, 0.1, sz)); }
    platter.add(P.M(new THREE.SphereGeometry(0.09, 14, 10), mat('paint', { color: '#f2d27a', rough: 0.5 }), 0.36, 0.1, 0));
    const dinnerPlate = platter.clone(); dinnerPlate.visible = false; dinnerPlate.position.set(1.2, 0.79, 0); dinnerPlate.rotation.y = PI / 2; L.dynamic.add(dinnerPlate);
    S('chef_stove', -12.6, -3.3); S('chef_prep', -10.4, -0.3); S('galley_pass', -9.5, 2.4);

    // ---------------------------------------------------------------- salon
    L.solid(P.table(5.2, 1.3, 0.76, 'darkwood'), -1.4, 0, 5.2, 1.3, 0.78);
    L.static.add(P.M(P.rbox(5.3, 0.01, 0.5, 0.005), mat('velvet', { color: '#ff4f9a' }), -1.4, 0.785, 0, { cast: false }));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const c = P.chair('#2a2a33', { wood: 'black', trim: 'gold' }); c.position.set(-3.4 + i * 1.3, 0, s * 1.0); c.rotation.y = s > 0 ? PI : 0; L.static.add(c); }
    const throne = P.chair('#ff4f9a', { wood: 'gold', trim: 'gold' }); throne.scale.setScalar(1.25); throne.position.set(1.95, 0, 0); throne.rotation.y = -PI / 2; L.static.add(throne);
    S('dining_head', 1.95, 0);
    for (let i = 0; i < 3; i++) { const cn = P.bottle(['#2b6b3a', '#7a1f33', '#f2c14e'][i]); cn.position.set(-3 + i * 1.5, 0.78, 0.2); L.static.add(cn); }
    L.solid(P.sculptProp('sofa', { cloth1: '#ff4f9a', cloth2: '#f4f1ea', gold: '#e7b448' }), 6.6, 2.6, 2.0, 0.9, 0.8, { ry: -PI / 2 });
    L.solid(P.sculptProp('armchair', { cloth1: '#2fd2c2', cloth2: '#f4f1ea' }), 4.4, 3.6, 0.9, 0.9, 0.8, { ry: PI });
    L.solid(P.bar(2.6), 4.8, -3.7, 2.6, 0.7, 1.1);
    for (let i = 0; i < 3; i++) { const st = P.stool('#ff4f9a'); st.position.set(3.9 + i * 0.9, 0, -2.9); L.static.add(st); }
    S('bar_a', 4.2, -2.6); S('bar_b', 5.4, -2.6);
    const tv = P.tv(2.0); tv.position.set(7.75, 1.5, 2.2); tv.rotation.y = -PI / 2; L.static.add(tv);
    const chart = P.sign('CHADCOIN  ▲ 4,000%', 1.8, 0.3, '#0b1a14', '#4dff8a'); chart.position.set(7.72, 1.5, 2.2); chart.rotation.y = -PI / 2; L.static.add(chart);
    for (const [x, z, ry] of [[-6.85, 0, PI / 2], [0, 4.45, PI], [0, -4.45, 0]]) { const pa = P.painting(1.2, 0.9, null, 'gold'); pa.position.set(x, 1.65, z); pa.rotation.y = ry; L.static.add(pa); }
    const salonLight = new THREE.PointLight('#ffd9a0', 6, 14, 1.6); salonLight.position.set(-1, 2.5, 0); L.dynamic.add(salonLight);
    const salonCh = P.chandelier(0.6); salonCh.position.set(-1.4, H - 0.05, 0); L.static.add(salonCh);

    // ---------------------------------------------------------------- aft deck: DJ + dance floor
    const booth = P.djBooth(); L.solid(booth, -21.2, 0, 0.8, 2.2, 1.05, { ry: PI / 2 });
    S('dj_spot', -22.25, 0); S('dj_aside', -22.6, 2.2);
    for (const s of [-1, 1]) {
      const sp = P.speaker(1.9); sp.scale.set(1.6, 1, 1.4); L.solid(sp, -22.3, s * 3.1, 0.7, 1.0, 1.9, { ry: PI / 2 });
      const sp2 = P.speaker(0.9); sp2.scale.set(1.4, 1, 1.3); sp2.position.set(-22.3, 1.9, s * 3.1); sp2.rotation.y = PI / 2; L.static.add(sp2);
    }
    const amp = new THREE.Group(); L.solid(amp, -23.0, -4.6, 0.7, 0.6, 1.2);
    amp.add(P.M(P.rbox(0.7, 1.2, 0.6, 0.04), mat('black'), 0, 0.6, 0));
    for (let i = 0; i < 4; i++) amp.add(P.M(P.rbox(0.62, 0.22, 0.02, 0.01), mat('darksteel'), 0, 0.18 + i * 0.27, 0.31));
    const ampLed = P.M(new THREE.SphereGeometry(0.03, 8, 6), mat('bulb', { color: '#40ff70' }), 0.22, 1.08, 0.31); amp.add(ampLed);
    const ampSign = P.sign('LIMITER: ON', 0.5, 0.1, '#111', '#40ff70'); ampSign.position.set(-0.05, 1.08, 0.32); amp.add(ampSign);
    amp.rotation.y = 0;
    const df = new THREE.InstancedMesh(P.rbox(0.94, 0.04, 0.94, 0.015), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.2) }), 35);
    const dm = new THREE.Matrix4(); let k = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { dm.makeTranslation(-19.4 + i, 0.025, -3 + j); df.setMatrixAt(k, dm); df.setColorAt(k++, new THREE.Color('#ff4f9a')); }
    df.userData.noMerge = true; L.dynamic.add(df);
    const DFC = ['#ff4f9a', '#28e0c8', '#ffd23f', '#7d5cff', '#ff7a3d'].map(c => new THREE.Color(c));
    const partyA = new THREE.PointLight('#ff4f9a', 8, 12, 1.8), partyB = new THREE.PointLight('#28e0c8', 8, 12, 1.8);
    partyA.position.set(-17, 3.2, -2); partyB.position.set(-17, 3.2, 2); L.dynamic.add(partyA); L.dynamic.add(partyB);
    let beat = 0;
    L.onUpdate((dt) => {
      beat += dt;
      if (beat > 0.47) { beat = 0; for (let q = 0; q < 35; q++) df.setColorAt(q, DFC[(Math.random() * DFC.length) | 0]); df.instanceColor.needsUpdate = true; }
      const t = g.time; partyA.position.x = -17 + Math.sin(t * 1.3) * 2.5; partyB.position.x = -17 + Math.cos(t * 1.1) * 2.5;
      partyA.color.setHSL((t * 0.08) % 1, 0.9, 0.6); partyB.color.setHSL((t * 0.08 + 0.5) % 1, 0.9, 0.6);
    });
    for (let i = 0; i < 6; i++) S('df_' + i, -19 + (i % 3) * 1.6, -1.6 + Math.floor(i / 3) * 3.0);
    L.solid(P.sculptProp('lifebuoy'), -14.5, 5.7, 0, 0, 0, { ry: 0 });
    // crane + golden jet ski over the swim platform
    const crane = new THREE.Group(); crane.position.set(-22.6, 0, 4.6); L.static.add(crane);
    crane.add(P.M(new THREE.CylinderGeometry(0.22, 0.3, 3.4, 14), white, 0, 1.7, 0));
    const armLen = Math.hypot(-26.0 + 22.6, 0 - 4.6);
    const arm = P.M(P.rbox(armLen + 0.4, 0.26, 0.26, 0.08), white, 0, 0, 0); const armPivot = new THREE.Group(); armPivot.position.y = 3.4; crane.add(armPivot);
    armPivot.rotation.y = Math.atan2(4.6, -3.4) + PI; arm.position.x = armLen / 2; armPivot.add(arm);
    L.addBox(-22.9, 0, 4.3, -22.3, 3.4, 4.9);
    const hookY0 = 1.35;
    const cable = P.M(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), mat('black'), -26.0, 0, 0, { cast: false }); L.dynamic.add(cable);
    const ski = jetSki(); ski.position.set(-26.0, hookY0, 0); L.dynamic.add(ski);
    const setCable = () => { const y0 = ski.position.y + 0.9, y1 = 3.45; cable.scale.y = Math.max(0.01, y1 - y0); cable.position.y = (y0 + y1) / 2; };
    setCable();
    const craneCtl = new THREE.Group(); craneCtl.position.set(-13.6, UP, 4.2); L.static.add(craneCtl);
    craneCtl.add(P.M(P.rbox(0.6, 1.0, 0.4, 0.05), mat('paint', { color: '#f2c14e' }), 0, 0.5, 0));
    craneCtl.add(P.M(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), mat('chrome'), 0, 1.12, 0, { rz: 0.4 }));
    craneCtl.add(P.M(new THREE.SphereGeometry(0.06, 10, 8), mat('red'), -0.06, 1.26, 0));
    L.addBox(-13.9, UP, 4.0, -13.3, UP + 1.0, 4.4);
    // swim platform + ladder
    L.floorBox(-27.2, -2.4, -24.0, 2.4, -0.35, { y0: -0.75, mat: teak });
    L.stairs(-29.4, -0.8, -27.2, 0.8, -1.9, -0.47, 'x', { mat: mat('darksteel') });
    S('swim_wait', -25.0, 0, -0.35);
    L.zone('platform', -27.5, -2.6, -23.6, 2.6, { allowed: ['sailor', 'waiter'], label: 'Swim platform (crew)', y0: -2, y1: 1 });

    // ---------------------------------------------------------------- bow: sun pads + anchor winch
    for (const s of [-1, 1]) { L.solid(P.M(P.rbox(3.0, 0.36, 2.0, 0.14, 3), mat('paint', { color: '#f4f1ea', rough: 0.9 }), 0, 0.18, 0), 12.5, s * 2.3, 3.0, 2.0, 0.36, { walk: true }); }
    for (const s of [-1, 1]) L.solid(P.umbrella(s > 0 ? '#ff4f9a' : '#28e0c8'), 15.5, s * 3.4, 0.3, 0.3, 2.4);
    const winch = new THREE.Group(); L.solid(winch, 21.8, -1.6, 0.9, 0.9, 0.7);
    winch.add(P.M(new THREE.CylinderGeometry(0.38, 0.45, 0.55, 18), mat('darksteel'), 0, 0.28, 0));
    winch.add(P.M(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 18), mat('chrome'), 0, 0.62, 0));
    const brake = P.M(P.rbox(0.08, 0.5, 0.08, 0.03), mat('red'), 0.45, 0.55, 0, { rz: -0.4 }); winch.add(brake);
    const chainPts = [V(21.8, 0.5, -1.6), V(24.5, 0.25, -1.0), V(26.4, 0.2, -0.3), V(26.7, -0.4, -0.2)];
    const chain = P.M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts), 20, 0.05, 6), mat('darksteel'), 0, 0, 0); L.dynamic.add(chain);
    const anchor = anchorModel(); anchor.position.set(26.75, -0.95, -0.2); anchor.rotation.y = PI / 2; L.dynamic.add(anchor);
    S('bow_tip', 23.6, 0); S('bow_post', 14.6, 4.4); S('sun_a', 11.6, 0.6); S('sun_b', 13.4, -0.6);
    const bowLight = new THREE.PointLight('#ffd9a0', 5, 14, 1.6); bowLight.position.set(18, 2.4, 0); L.dynamic.add(bowLight);

    // ================================================================ the dock
    // gangway + VIP check
    L.static.add(P.M(P.rbox(2.5, 0.14, 8.2, 0.04), teak, 0, -0.07, 10));
    K.railing(g, [[-1.22, 6.2], [-1.22, 13.9]], { h: 1.0 }); K.railing(g, [[1.22, 6.2], [1.22, 13.9]], { h: 1.0 });
    velvetRope(g, [[-0.78, 15.4], [-3, 15.4], [-3, 14.05]]); velvetRope(g, [[0.78, 15.4], [3, 15.4], [3, 14.05]]);
    const carpet = P.M(P.rbox(1.4, 0.01, 6, 0.004), mat('velvet', { color: '#b0182f' }), 0, 0.006, 18.4, { cast: false }); L.static.add(carpet);
    const vip = P.sign('VIP ONLY · NO HATERS', 2.2, 0.35, '#15274b', '#f2c14e'); vip.position.set(-3.2, 1.6, 15.5); L.static.add(vip);
    L.static.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), mat('chrome'), -3.2, 0.8, 15.45));
    const gangLight = new THREE.PointLight('#ffe2b0', 5, 12, 1.6); gangLight.position.set(0, 3.2, 16.5); L.dynamic.add(gangLight);
    // bollards + mooring lines
    for (const x of [-20, -8, 8, 20]) {
      L.solid(P.M(new THREE.CylinderGeometry(0.22, 0.28, 0.55, 14), mat('darksteel'), 0, 0.28, 0), x, 14.6, 0.5, 0.5, 0.55);
      const c = new THREE.QuadraticBezierCurve3(V(x, 0.45, 14.6), V(x * 0.95, -0.4, 10), V(x * 0.9, 0.9, 5.9));
      L.static.add(P.M(new THREE.TubeGeometry(c, 14, 0.035, 5), mat('paint', { color: '#d8c8a0', rough: 0.9 }), 0, 0, 0, { cast: false }));
    }
    for (const [x, z] of [[-14, 17.5], [14, 17.5], [-30, 17.5], [30, 17.5]]) { const lp = P.lamp({ base: 'black', shade: '#fff1c8' }); lp.scale.setScalar(2.6); L.solid(lp, x, z, 0.4, 0.4, 2.6); }
    // crew shack
    const SX0 = -27, SX1 = -21, SZ0 = 22, SZ1 = 27;
    const shackM = mat('paint', { color: '#3f6f8f', rough: 0.8 });
    L.wall('x', SZ0, SX0, SX1, { h: 2.6, t: 0.15, mat: shackM });
    L.wall('x', SZ1, SX0, SX1, { h: 2.6, t: 0.15, mat: shackM, doors: [{ at: -24, w: 1.2, h: 2.1 }] });
    L.wall('z', SX0, SZ0, SZ1, { h: 2.6, t: 0.15, mat: shackM });
    L.wall('z', SX1, SZ0, SZ1, { h: 2.6, t: 0.15, mat: shackM, doors: [{ at: 24.5, w: 1.4, h: 2.0, kind: 'window', sill: 1.0 }] });
    K.windowGlass(g, 'z', SX1, 24.5, 1.4, 1.0, 2.0);
    L.room(SX0, SZ0, SX1, SZ1, { h: 2.6, t: 0.15, floor: 'planks', floorScale: 1.5, wall: '#d9cbb0', crown: false });
    L.static.add(P.M(P.rbox(6.8, 0.22, 5.8, 0.06), mat('paint', { color: '#e8574a', rough: 0.7 }), -24, 2.71, 24.5));
    const crew = P.sign('CREW ONLY', 1.4, 0.3, '#15274b', '#fff4c8'); crew.position.set(-24, 2.35, 27.1); L.static.add(crew);
    for (let i = 0; i < 4; i++) L.solid(P.locker(['#3f6f8f', '#2f4c7a', '#3f6f8f', '#2f4c7a'][i]), -26.3 + i * 0.64, 22.45, 0.6, 0.5, 1.9);
    L.solid(P.table(1.4, 0.8, 0.76, 'lightwood'), -22.4, 24.6, 1.4, 0.8, 0.78);
    L.solid(P.shelf(1.4, 1.7, 0.4, 'lightwood', { kind: 'jars', seed: 11, shelves: 3 }), -26.6, 25.4, 0.4, 1.4, 1.7, { ry: PI / 2 });
    L.solid(P.crate(0.7, '#8a6a45'), -21.9, 26.2, 0.7, 0.7, 0.7);
    // catering truck (waiter outfits)
    L.solid(P.van('#f4f1ea'), 17, 23, 2.1, 4.7, 2.2, { ry: -PI / 2 });
    // containers & a sniper perch
    L.solid(container('#e8743a'), -12, 34, 6, 2.4, 2.6);
    L.solid(container('#2f6fd6'), -12, 34, 6, 2.4, 2.6, { y: 2.6 });
    L.solid(container('#3f8a5a'), 9, 35, 6, 2.4, 2.6);
    L.solid(container('#c0392b'), 30, 27, 6, 2.4, 2.6, { ry: PI / 2 });
    L.solid(container('#f2c14e'), 30, 27, 6, 2.4, 2.6, { ry: PI / 2, y: 2.6 });
    L.solid(container('#7d5cff'), 2.5, 35, 6, 2.4, 2.6);
    // crate steps to the orange/blue stack? no: a ladder of crates up the green container
    for (const [x, n] of [[4.9, 1], [5.7, 2], [6.5, 3]]) for (let i = 0; i < n; i++) L.solid(P.crate(0.8, '#b88a55'), x, 33.0, 0.8, 0.8, 0.8, { y: i * 0.8, walk: true });
    const perch = L.zone('perch', 5.9, 33.7, 12, 36.3, { y0: 2.0, label: 'Container top' }); perch.high = true;
    // warehouses (backdrop)
    for (const [x0, x1, c] of [[-40, -16, '#8a5a44'], [-14, 14, '#6a7a8a'], [16, 40, '#8a5a44']]) {
      const w = x1 - x0;
      L.solid(P.M(P.rbox(w, 7, 6, 0.1), mat('tex', { tex: 'brick', rep: [w / 6, 1.4], color: c }), 0, 3.5, 0), (x0 + x1) / 2, 43, w, 6, 7);
      for (let d = x0 + 4; d < x1 - 2; d += 8) L.static.add(P.M(P.rbox(3.4, 3.6, 0.08, 0.04), mat('paint', { color: '#c9ced6', metal: 0.5, rough: 0.5 }), d, 1.8, 39.95, { cast: false }));
    }
    const pier = P.sign('PIER 7 · MARINA DEL MONEY', 4.2, 0.6, '#15274b', '#f2c14e'); pier.position.set(0, 5.6, 39.9); L.static.add(pier);
    // exit van
    L.solid(P.van(), -31, 37.2, 2.1, 4.7, 2.2, { ry: PI / 2 });

    // ---------------------------------------------------------------- spots
    S('gate_post', 1.7, 16.0); S('aft_post', -15.3, 4.9); S('aft_post2', -15.3, -5.1); S('walk_s', 0, 5.3); S('walk_p', 2, -5.3); S('walk_p2', -10, -5.3);
    S('rail_sick', 4.0, -5.35); S('dock_a', -6, 22); S('dock_b', 8, 22); S('dock_c', 24, 18); S('truck', 14.2, 23);
    S('salon_a', -4.4, 2.6); S('salon_b', -3.2, 3.2); S('salon_c', 5.0, 1.0); S('salon_d', 5.6, 2.0);
    S('aft_serve', -17, 4.2); S('salon_serve', -2.5, 2.9); S('crane_wait', -21.3, 4.5);
    S('escape', -31, 34.6);
    this._parts = { platter, dinnerPlate, ski, cable, setCable, hookY0, anchor, chain, brake, ampLed, ampSign, booth };
    return this._content(g, L);
  },

  _content(g, L) {
    const M = {
      level: L, spawn: { pos: V(-26.5, 0, 31.5), yaw: -1.0 }, exit: V(-31, 0, 34.6), exitR: 2.8, exitText: 'Escape! Get back to the van',
      speedrun: 420,
      accidents: ACC,
      opportunities: [
        { id: 'anchor', name: 'Anchors Aweigh', steps: [{ at: 'item:wrench', text: 'Find a wrench' }, { at: [21.8, 0.6, -1.6], text: 'Loosen the anchor brake (bow)' }, { at: [21.8, 0.6, -1.6], text: 'Release it while Chad poses on the bow' }] },
        { id: 'speaker', name: 'The Bass Drop', steps: [{ at: 'item:screwdriver', text: 'Find a screwdriver' }, { at: [-23.0, 1.0, -4.3], text: 'Remove the subwoofer limiter (aft deck amp)' }, { at: 'target', text: 'Wait for Chad\'s big beat drop' }] },
        { id: 'sushi', name: 'Fugu-ed Up', steps: [{ at: 'item:poison', text: 'Find the rat poison (crew shack)' }, { at: [-10.5, 0.8, 0], text: 'Sneak into the galley (staff outfit)' }, { at: [-9.6, 1.05, -4.0], text: 'Poison the fugu platter' }] },
        { id: 'jetski', name: 'Jet Ski Jackpot', steps: [{ at: 'outfit:sailor', text: 'Get a crew uniform' }, { at: [-13.6, UP + 1, 4.2], text: 'Reach the crane controls (bridge deck)' }, { at: [-13.6, UP + 1, 4.2], text: 'Drop the golden jet ski on Chad' }] },
        { id: 'overboard', name: 'Man Overboard', steps: [{ at: 'spot:salon_a', text: 'Learn Chad\'s little secret' }, { at: 'target', text: 'Catch him at the rail' }, { at: 'target', text: 'Give him a friendly shove' }] },
      ],
      challenges: [
        { id: 'anchor', name: 'Anchors Aweigh', desc: 'Yank Chad overboard with the anchor' },
        { id: 'speaker', name: 'The Bass Drop', desc: 'Blast him with the subwoofers' },
        { id: 'sushi', name: 'Fugu-ed Up', desc: 'Poison the fugu' },
        { id: 'jetski', name: 'Jet Ski Jackpot', desc: 'Drop the golden jet ski on him' },
        { id: 'overboard', name: 'Man Overboard', desc: 'Push him off the yacht' },
        { id: 'slip', name: 'Slippery When Wet', desc: 'Slip him on a banana peel' },
        { id: 'swim', name: 'Sea Legs', desc: 'Board the yacht by swimming' },
        { id: 'silent', name: 'Silent Oopsie', desc: 'Never get spotted' },
        { id: 'suitonly', name: 'Suit Only', desc: 'Finish without any disguise' },
        { id: 'cat', name: 'Cat Person', desc: 'Pet Duchess' },
        { id: 'selfie', name: 'Say Cheese', desc: 'Take a selfie with the target' },
        { id: 'speed', name: 'In and Out', desc: 'Finish in under 7 minutes' },
        { id: 'nobodies', name: 'Tidy Agent', desc: 'No bodies found' },
      ],
    };
    M.start = (g) => this._start(g, M);
    M.update = (dt, g) => this._update(dt, g, M);
    M.onTargetDown = (npc, cause) => { if (M.accidents[cause] || (cause === 'fall' && npc.slipped)) g.challenge(cause === 'fall' ? 'slip' : cause); };
    M.onShove = (n, imp) => this._shove(g, n, imp);
    M.onSplash = (n) => { if (n.role === 'target' && !n.dead) n.drownCheck = true; };
    return M;
  },

  _start(g, M) {
    const L = g.level, P_ = this._parts;
    g.exitMarker = g.hud.marker(V(-31, 1.6, 34.6), '🚐', 'exit');
    // ---------------------------------------------------------------- items
    g.spawnPickup('wrench', V(-22.2, 0.8, 24.4));
    g.spawnPickup('poison', V(-26.55, 1.25, 25.0));
    g.spawnPickup('screwdriver', V(14.4, 0.05, 24.6));
    g.spawnPickup('fish', V(-21.9, 0.72, 26.2));
    g.spawnPickup('banana', V(4.4, 1.12, -3.7));
    g.spawnPickup('banana', V(-10.4, 0.98, 0.6));
    g.spawnPickup('coin', V(6, 0.05, 20.5));
    g.spawnPickup('duck', V(-25.0, -0.3, 1.6));
    g.spawnPickup('rifle', V(9.4, 2.62, 35.2));
    g.spawnPickup('pan', V(-12.6, 0.98, -4.1));
    // outfits
    K.outfitSpot(g, V(-25.4, 1.1, 22.9), 'sailor', 'Borrow a crew uniform (locker)', { time: 1.5 });
    K.outfitSpot(g, V(14.6, 1.1, 23), 'waiter', 'Grab a catering uniform', { time: 1.2 });
    // hiding spots: overboard!
    for (const [x, z] of [[-9, -5.4], [-9, 5.4], [18, -4.6]]) K.hideSpot(g, null, V(x, 0.6, z), 'Toss body overboard', { sound: 'splash', onHide: (n) => { g.particles.splash(V(x, WL, z + Math.sign(z) * 1.5), 40); } });
    const dump = P.dumpster('#2f6f9a'); L.solid(dump, -18, 30, 1.8, 1.0, 1.25, { dynamic: true }); K.hideSpot(g, dump, V(-18, 0.8, 29.2), 'Hide body in dumpster');
    // cameras + fuse box
    const cams = K.securityCameras(g, [
      { x: -14.15, y: 2.6, z: -3.9, yaw: -PI / 2 - 0.2, sweep: 0.6, range: 11, name: 'Aft deck camera' },
      { x: 7.9, y: 2.6, z: 4.4, yaw: PI / 2 + 0.6, sweep: 0.5, range: 12, name: 'Bow camera' },
      { x: -6.9, y: 2.6, z: 4.4, yaw: -PI * 0.8, sweep: 0.5, range: 10, name: 'Salon camera' },
    ]);
    K.fuseBox(g, -8.2, 1.5, -4.48, 0, cams);

    // ---------------------------------------------------------------- cast
    const bouncer = g.addNPC('guard', { role: 'guard', name: 'Bouncer', pos: V(1.7, 0, 16.0), yaw: 0, disguise: 'guard', palette: { cloth1: '#1d1d24', x1: '#1d1d24', cloth2: '#f2efe8' }, routine: [{ at: 'gate_post', face: 0, action: 'guard', dur: 30 }] });
    K.metalDetector(g, 0, 15.4, bouncer);
    g.addNPC('sailor', { role: 'guard', pos: V(-15.3, 0, 4.9), disguise: 'sailor', routine: [{ at: 'aft_post', face: -PI / 2, action: 'guard', dur: 18 }, { at: 'aft_post2', face: -PI / 2, action: 'guard', dur: 10 }, { at: 'crane_wait', dur: 4, action: 'radio' }] });
    g.addNPC('sailor', { role: 'guard', pos: V(0, 0, 5.3), disguise: 'sailor', palette: { skin: '#a8724c' }, routine: [{ at: 'walk_s', dur: 5, action: 'guard', face: 0 }, { at: 'bow_post', dur: 6, action: 'guard', face: PI / 2 }, { at: 'walk_p', dur: 5, action: 'guard', face: PI }, { at: 'walk_p2', dur: 4 }] });
    g.addNPC('guard2', { role: 'guard', pos: V(10, 0, 20), disguise: 'guard', palette: { cloth1: '#1d1d24', x1: '#1d1d24' }, routine: [{ at: 'dock_a', dur: 6, action: 'radio' }, { at: 'dock_b', dur: 5 }, { at: 'dock_c', dur: 6, action: 'guard', face: PI }] });
    // staff
    g.addNPC('chef', { role: 'staff', pos: V(-12.6, 0, -3.3), disguise: 'chef', routine: [
      { at: 'chef_stove', face: PI, action: 'stir', dur: 14, lines: [['self', 'Fugu for Mr. Cryptowski. The pufferfish! One wrong drop of anything and... pfft.'], ['self', 'Good thing nobody brings rat poison onto a yacht.']], range: 7, onHeard: () => g.discover('sushi') },
      { at: 'chef_prep', face: PI, action: 'stir', dur: 10 },
    ] });
    g.addNPC('waiter', { role: 'staff', pos: V(-9.5, 0, 2.4), disguise: 'waiter', routine: [{ at: 'galley_pass', action: 'carry', dur: 3 }, { at: 'aft_serve', action: 'carry', dur: 5 }, { at: 'salon_serve', action: 'carry', dur: 5 }] });
    g.addNPC('waiter', { role: 'staff', pos: V(4.2, 0, -2.6), disguise: 'waiter', palette: { skin: '#8a5a3c', hair: '#1a1210' }, routine: [{ at: 'bar_a', face: PI, action: 'type', dur: 18 }, { at: 'sun_a', action: 'carry', dur: 4 }, { at: 'bar_b', face: PI, action: 'type', dur: 12 }] });
    const dj = g.addNPC('dj', { role: 'staff', pos: V(-22.25, 0, 0), yaw: PI / 2, disguise: 'dj', routine: [
      { at: 'dj_spot', face: PI / 2, action: 'dance', dur: 20, lines: [['self', 'Chad wants the bass at TWO HUNDRED percent.'], ['self', 'Only the limiter on that amp is stopping these subs from launching someone into orbit!']], range: 8, onHeard: () => g.discover('speaker') },
      { at: 'dj_spot', face: PI / 2, action: 'dance', dur: 25 },
    ] });
    this._dj = dj;
    g.addNPC('sailor', { role: 'worker', name: 'Deckhand Gary', pos: V(-21.3, 0, 4.5), disguise: 'sailor', palette: { skin: '#f0c4a2', hair: '#c56a1f' }, routine: [
      { at: 'crane_wait', face: -PI / 2, action: 'radio', dur: 14, lines: [['self', 'Gold-plated jet ski. Weighs as much as a whale.'], ['self', 'If anyone touched the crane controls while Chad waits under it... SPLAT.']], range: 8, onHeard: () => g.discover('jetski') },
      { at: 'crane_wait', face: -PI / 2, action: 'guard', dur: 12 },
    ] });
    // guests
    g.addNPC('guestA', { role: 'guest', pos: V(-4.4, 0, 2.6), palette: { cloth1: '#7d5cff', hair: '#f2d24b' }, routine: [
      { at: 'salon_a', faceSpot: 'salon_b', action: 'talk', lines: [['self', 'Chad gets SO seasick. He spends half the party hanging over the railing.'], ['ladyB', 'Ew. Port side, by the salon?'], ['self', 'One little nudge and he\'d be fish food. Not that I\'d...']], range: 9, onHeard: () => { g.discover('overboard'); g.step('overboard', 0); } },
      { at: 'salon_a', faceSpot: 'salon_b', action: 'drink', dur: 14 },
    ] });
    g.addNPC('ladyB', { role: 'guest', pos: V(-3.2, 0, 3.2), palette: { cloth1: '#28e0c8' }, routine: [{ at: 'salon_b', faceSpot: 'salon_a', action: 'talk', dur: 30 }] });
    g.addNPC('guestB', { role: 'guest', pos: V(11.6, 0, 0.6), routine: [
      { at: 'sun_a', faceSpot: 'sun_b', action: 'talk', lines: [['self', 'Every hour Chad stands on the bow and yells "I\'m the king of the blockchain!"'], ['ladyC', 'Right next to the anchor winch. If that brake ever slipped... SPLOOSH.']], range: 9, onHeard: () => g.discover('anchor') },
      { at: 'sun_a', faceSpot: 'sun_b', action: 'drink', dur: 16 },
    ] });
    g.addNPC('ladyC', { role: 'guest', pos: V(13.4, 0, -0.6), routine: [{ at: 'sun_b', faceSpot: 'sun_a', action: 'selfie', dur: 12 }, { at: 'sun_b', faceSpot: 'sun_a', action: 'talk', dur: 16 }] });
    for (let i = 0; i < 4; i++) g.addNPC(['guestC', 'ladyA', 'guestA', 'ladyB'][i], { role: 'guest', pos: L.spots['df_' + i].clone(), palette: [{ cloth1: '#ff7a3d' }, { cloth1: '#ff4f9a', hair: '#1c1412' }, { cloth1: '#2fd2c2', hair: '#7a4a2a' }, { cloth1: '#f2c14e', hair: '#e07a3f' }][i], routine: [{ at: 'df_' + i, action: 'dance', dur: 25 + i * 3 }, { at: i % 2 ? 'salon_c' : 'salon_d', action: 'drink', dur: 12 }] });
    // ---------------------------------------------------------------- Chad
    this._phase = null; this._T = null;
    const T = g.addNPC('chad', { role: 'target', pos: V(23.6, 0, 0), yaw: PI / 2, stats: { speed: 1.15 } });
    T.fleeSpot = 'escape'; this._T = T;
    T.setRoutine([
      { at: 'bow_tip', face: PI / 2, action: 'cheer', dur: 16, busy: true, lines: [['self', 'I\'M THE KING OF THE BLOCKCHAIN!'], ['self', 'Woooo! To the MOOOON!']], range: 14, start: () => { this._phase = 'bow'; if (this._state.brakeLoose) g.hud.toast('Chad is on the bow. Release the anchor!', 'info'); }, end: () => { this._phase = null; } },
      { at: 'dj_spot', face: PI / 2, action: 'speech', dur: 18, busy: true, lines: [['self', 'Yo yo yo! Is this thing on? Of course it is. I bought it.'], ['self', 'Get ready for the CHAD DROP in three... two...']], range: 18, start: () => { this._phase = 'dj'; this._djAside(g, true); this._gather(g, true); }, end: () => { this._beatDrop(g); this._phase = null; this._djAside(g, false); } },
      { at: 'dining_head', face: -PI / 2, snap: true, action: 'sitEat', opts: { seatY: 0.6 }, dur: 22, busy: true, lines: [['self', 'Fugu! The most dangerous fish. Like me.'], ['self', 'Mmm. Tastes like... alpha.']], range: 10, start: () => { this._phase = 'sushi'; }, arrive: () => { P_.dinnerPlate.visible = true; this._sushiT = 0; }, end: () => { this._phase = null; P_.dinnerPlate.visible = false; } },
      { at: 'swim_wait', face: -PI / 2, y: -0.35, action: 'phone', dur: 20, busy: true, lines: [['self', 'GARY! Lower my golden jet ski!'], ['self', 'Gary? GARYYY!']], range: 14, start: () => { this._phase = 'jetski'; if (g.player.disguise === 'sailor') g.hud.toast('Chad is waiting under the jet ski...', 'info'); }, end: () => { this._phase = null; } },
      { at: 'rail_sick', face: PI, action: 'facepalm', dur: 14, busy: true, lines: [['self', 'Ugh... why is the ocean so... wobbly...'], ['self', 'Note to self: buy a bigger, less wobbly ocean.']], range: 9, start: () => { this._phase = 'rail'; if (g.opp('overboard').found) g.step('overboard', 1); }, end: () => { this._phase = null; } },
    ]);
    g.addCat('duchess', V(12.6, 0.36, 2.0)).root.position.y = 0.36;
    // ---------------------------------------------------------------- sabotage
    const st = this._state = { brakeLoose: false, anchorGone: false, limiterOff: false, sushiPoisoned: false, skiGone: false };
    L.addInteract({ pos: V(21.8, 0.6, -1.6), radius: 1.8, need: ['wrench'], label: 'Loosen the anchor brake', time: 2.5, illegal: true, sound: 'grind',
      visible: () => !st.brakeLoose, action: () => { st.brakeLoose = true; g.step('anchor', 1); audio.play('creak'); P_.brake.rotation.z = 0.6; g.hud.toast('The anchor brake is loose. Wait for Chad\'s bow pose...', 'good'); } });
    L.addInteract({ pos: V(21.8, 0.6, -1.6), radius: 1.8, label: 'Release the anchor', illegal: true,
      visible: () => st.brakeLoose && !st.anchorGone, action: () => this._dropAnchor(g) });
    L.addInteract({ pos: V(-23.0, 1.0, -4.3), radius: 1.6, need: ['screwdriver'], label: 'Remove the bass limiter', time: 2.2, illegal: true, sound: 'squeak',
      visible: () => !st.limiterOff, action: () => { st.limiterOff = true; g.step('speaker', 1); P_.ampLed.material = mat('bulb', { color: '#ff3030' }); P_.ampSign.visible = false; audio.play('spark'); g.particles.sparks(V(-23.0, 1.1, -4.3), 14); g.hud.toast('Bass limiter: OFF. Volume: irresponsible.', 'good'); } });
    L.addInteract({ pos: V(-9.6, 1.05, -4.0), radius: 1.7, need: ['poison'], label: 'Poison the fugu platter', time: 2, illegal: true, sound: 'pour',
      visible: () => !st.sushiPoisoned, action: (p) => { st.sushiPoisoned = true; p.take('poison'); g.step('sushi', 2); audio.play('bubble'); g.particles.bubbles(V(-9.6, 1.1, -4.0), 10); g.hud.toast('Extra seasoning added.', 'good'); } });
    L.addInteract({ pos: V(-13.6, UP + 1.0, 4.2), radius: 1.6, label: () => this._phase === 'jetski' ? 'Drop the jet ski!' : 'Crane controls (wait for Chad)', illegal: true,
      visible: () => !st.skiGone, action: () => { if (this._phase === 'jetski') this._dropSki(g); else { audio.play('buzzer'); g.hud.toast('Wait until Chad is standing under it.', 'info'); } } });
    g.hud.marker(V(21.8, 1.2, -1.6), '⚓', 'tool'); g.hud.marker(V(-23.0, 1.6, -4.3), '🔊', 'tool'); g.hud.marker(V(-9.6, 1.4, -4.0), '🍣', 'tool'); g.hud.marker(V(-13.6, UP + 1.5, 4.2), '🏗️', 'tool');
    // progress through steps
    const origGive = g.player.give.bind(g.player);
    g.player.give = (k, n) => { const r = origGive(k, n); if (k === 'wrench') g.step('anchor', 0); if (k === 'screwdriver') g.step('speaker', 0); if (k === 'poison') g.step('sushi', 0); return r; };
    M.onDisguise = (d) => { if (d === 'sailor') g.step('jetski', 0); };
    this._swam = false;
    // ---------------------------------------------------------------- random events
    K.randomEvents(g, [
      { name: 'Random event: CHADCOIN CRASHED!', run: (g) => { const T = this._T; if (!T || T.isDown) return; T.bark('It\'s FINE! It\'s a DIP! HODL!!', 3); for (const n of g.npcs) if (n.role === 'guest' && !n.isDown && n.state === 'routine') { n.doNow({ action: pick(['facepalm', 'cower', 'shrug']), dur: 8 }); n.bark(pick(['My life savings!', 'NOOOO', 'Sell! SELL!', 'I\'m HODLing. I\'m HODLing.']), 6); } audio.play('buzzer'); } },
      { name: 'Random event: A seagull stole a guard\'s hat!', run: (g) => { const gd = g.npcs.find(n => n.role === 'guard' && !n.isDown && n.state === 'routine' && n.key !== 'guard'); if (!gd) return; gd.bark('HEY! That\'s MY hat, you flying rat!', 3); audio.play('pigeon'); audio.play('flap'); const to = L.randomWalkable(gd.pos.x, gd.pos.z, 6); gd.doNow({ at: to || gd.pos.clone().add(V(4, 0, 0)), speed: 3.5, action: 'chase', dur: 8, start: (n) => { n.ignore = true; }, end: (n) => { n.ignore = false; } }); } },
      { name: 'Random event: Champagne shower!', run: (g) => { audio.play('pop'); audio.play('fizz'); g.particles.confetti(V(-17, 2, 0), 80); for (const n of g.npcs) if (n.role === 'guest' && !n.isDown) n.bark(pick(['WOOO!', 'To the moon!', 'My dress!']), 5); } },
      { name: 'Random event: Fireworks over the harbour!', run: (g) => { for (let i = 0; i < 7; i++) g.after(i * 0.45, () => { const p = V((Math.random() - 0.5) * 60, 22 + Math.random() * 10, -30 - Math.random() * 20); g.particles.confetti(p, 50); g.particles.sparks(p, 50, ['#ff4f9a', '#ffd23f', '#28e0c8', '#c77dff']); audio.play('boom', { vol: 0.3 }); }); for (const n of g.npcs) if (!n.isDown && n.state === 'routine' && n.role !== 'target') { n.ignore = true; g.after(7, () => { n.ignore = false; }); } g.hud.toast('Everyone is watching the fireworks...', 'info'); } },
      { name: 'Random event: Someone dropped their phone overboard', run: (g) => { const n = g.npcs.find(n => n.role === 'guest' && !n.isDown); if (!n) return; n.bark('MY PHONE! My NFTs were on there!!', 4); audio.play('splash', { vol: 0.5 }); n.doNow({ action: 'cower', dur: 6 }); } },
      { name: 'Random event: Dance-off!', run: (g) => { for (const n of g.npcs) if ((n.role === 'guest' || n.key === 'dj') && n.state === 'routine' && !n.isDown) n.doNow({ action: 'dance', dur: 14 }); audio.play('party'); } },
    ]);
    g.after(1.5, () => T.say('Who wants to see my NFT of a yacht? I\'m ON the yacht!', { range: 99, subtitle: false }));
  },

  _gather(g, on) {
    let i = 0;
    for (const n of g.npcs) {
      if (n.role !== 'guest' || n.isDown || n.state !== 'routine') continue;
      if (on && i < 6) { const s = 'df_' + (i++); n.doNow({ at: s, face: -PI / 2, action: 'cheer', dur: 16, busy: true }); }
    }
  },
  _djAside(g, on) {
    const dj = this._dj; if (!dj || dj.isDown || dj.state !== 'routine') return;
    if (on) dj.doNow({ at: 'dj_aside', face: PI / 2, action: 'clap', dur: 18 });
  },
  _beatDrop(g) {
    const T = this._T, st = this._state;
    if (T.isDown) return;
    if (st.limiterOff) {
      st.limiterOff = false;
      T.say('...DROP IT!', { range: 30 });
      g.after(0.6, () => {
        if (T.isDown) return;
        audio.play('boom'); audio.play('boom', { delay: 0.15, vol: 0.7 }); audio.play('whoosh');
        g.renderer.grade.uFlash.value = 0.3; g.renderer.grade.uFlashCol.value.set(1, 0.5, 0.9);
        for (const s of [-1, 1]) { g.particles.emit({ pos: [-21.9, 1.2, s * 3.1], n: 40, tile: 9, colors: ['#ff4f9a', '#28e0c8', '#ffffff'], size: 0.6, speed: 6, dir: [1, 0, 0], spread: 0.5, life: 0.9, grow: 3 }); g.particles.notes(V(-21.9, 1.6, s * 3.1), 12); }
        T.stopMove(); T.task = null;
        T.kill('speaker', V(-9.5, 7.5, 0.4), { spin: 3 });
        for (const n of g.npcs) if (n !== T && !n.isDown && n.pos.x < -19 && Math.abs(n.pos.z) < 4) n.knockout(V(-3, 3, (Math.random() - 0.5) * 4), { dur: 8 });
        g.noise(V(-20, 1, 0), 30, 'crash');
      });
    } else {
      audio.play('party'); g.particles.confetti(V(-19, 2.5, 0), 90); g.particles.notes(V(-21.2, 1.6, 0), 10);
    }
  },
  _dropAnchor(g) {
    const T = this._T, st = this._state, P_ = this._parts;
    if (st.anchorGone) return; st.anchorGone = true;
    audio.play('creak'); audio.play('grind', { delay: 0.1 }); audio.play('splash', { delay: 0.7 });
    P_.brake.rotation.z = 1.2;
    let v = 0; const fn = (dt) => { v += 14 * dt; P_.anchor.position.y -= v * dt; P_.chain.position.y -= v * dt * 0.2; if (P_.anchor.position.y < -4) { P_.anchor.visible = false; return true; } };
    g.fx.push(fn);
    g.after(0.6, () => g.particles.splash(V(26.8, WL, -0.2), 60));
    g.noise(V(22, 1, 0), 20, 'crash');
    if (this._phase === 'bow' && !T.isDown && T.pos.distanceTo(V(23.6, T.pos.y, 0)) < 2.2) {
      T.say('Wait, what\'s around my ankle— WHOAAA!', { range: 20 });
      T.stopMove(); T.task = null;
      T.kill('anchor', V(8.5, 6.5, -0.3), { spin: 2 });
    } else g.hud.toast('SPLOOSH. ...the anchor dropped, but nobody went with it.', 'bad');
  },
  _dropSki(g) {
    const T = this._T, st = this._state, P_ = this._parts;
    if (st.skiGone) return; st.skiGone = true;
    g.step('jetski', 2);
    audio.play('creak'); audio.play('whoosh', { delay: 0.15 });
    let v = 0; const floorY = -0.35;
    const fn = (dt) => {
      v += 18 * dt; P_.ski.position.y -= v * dt; P_.setCable();
      if (P_.ski.position.y <= floorY) {
        P_.ski.position.y = floorY; P_.cable.visible = false; P_.ski.rotation.z = 0.12;
        audio.play('crash'); audio.play('boom', { vol: 0.6 }); g.particles.coins(V(-26, 0.2, 0), 30); g.particles.puff(V(-26, 0, 0), 18, '#fff1c8');
        g.noise(V(-25, 0, 0), 22, 'crash');
        if (!T.isDown && T.pos.x < -24.1 && T.pos.x > -27.4 && Math.abs(T.pos.z) < 1.3) T.kill('jetski', V(0, -1.5, 1.2), { spin: 1 });
        else g.hud.toast('KA-CHUNK. Expensive. But Chad wasn\'t under it.', 'bad');
        return true;
      }
    };
    g.fx.push(fn);
  },
  _shove(g, n) {
    const T = this._T;
    if (n === T && this._phase === 'rail') {
      n.task = null; n.stopMove();
      n.say('Whoa— not the wobbly part— AAAH!', { range: 20 });
      n.knockout(V(0, 5.2, -4.6), { dur: 999, spin: 1 });
      n.char.setExpression('shock', 999);
      n.overboard = true; g.step('overboard', 2);
      // make sure he clears the rail: nudge the ragdoll outward for a moment
      let t = 0; const side = Math.sign(n.pos.z) || -1;
      g.fx.push((dt) => { t += dt; const rd = n.char.ragdoll; if (!rd) return true; let any = false; for (let i = 0; i < rd.n; i++) { const q = rd.p[i], o = rd.o[i]; if (Math.abs(q.z) < 6.9) { any = true; const dz = side * 3 * dt, dy = q.y < 1.5 ? 2 * dt : 0; q.z += dz; o.z += dz; q.y += dy; o.y += dy; } } rd.sleep = 0; return t > 2 || !any; });
      return true;
    }
    return false;
  },

  _update(dt, g, M) {
    const T = this._T, st = this._state, p = g.player;
    if (!T) return;
    // swim aboard challenge
    if (p.inWater) this._swam = true;
    if (this._swam && !this._swimDone && p.pos.x > -24.5 && p.pos.x < 26 && Math.abs(p.pos.z) < 5.8 && p.pos.y > -0.1) { this._swimDone = true; g.challenge('swim'); g.hud.toast('Sneaky! You boarded from the water.', 'good'); }
    // galley step
    if (p.pos.x > -14 && p.pos.x < -7 && Math.abs(p.pos.z) < 4.6 && p.pos.y < 1) g.step('sushi', 1);
    if (p.pos.y > 2.6 && p.pos.x > -15 && p.pos.x < 9 && Math.abs(p.pos.z) < 5.3 && p.disguise === 'sailor') g.step('jetski', 1);
    // sushi dinner
    if (this._phase === 'sushi' && !T.isDown) {
      this._sushiT = (this._sushiT || 0) + dt;
      if (st.sushiPoisoned && this._sushiT > 7) {
        st.sushiPoisoned = false;
        T.char.setExpression('sad', 99); T.say('Wait. Is fugu supposed to taste like... rat?', { range: 15 });
        audio.play('gulp'); audio.play('hiccup', { delay: 0.8 });
        g.after(2.2, () => { if (!T.isDown) { T.char.stop(); T.kill('sushi', V(1.2, 0.5, 0), { spin: 0.4 }); g.particles.bubbles(T.headPos(), 20); } });
      }
    }
    // overboard / falling in: drown
    if (!T.dead && T.wet && T.drowning > 2.5) {
      T.say('Blub... I can\'t swim in... designer... blub', { range: 20 });
      T.kill(T.slipped ? 'fall' : 'overboard', null, { noRagdoll: !!T.char.ragdoll });
    }
  },
};
