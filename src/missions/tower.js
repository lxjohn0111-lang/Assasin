// CONTRACT 4 — Gazillion Launch Day: the Chairman of the Gilded Club leaves Earth for the moon he bought. Help him leave.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Level } from '../world/level.js';
import * as P from '../world/props.js';
import { mat } from '../world/materials.js';
import { audio } from '../engine/audio.js';
import { Character } from '../game/character.js';
import { pick } from '../game/npc.js';
import * as K from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const ACC = {
  rocket: { id: 'tower_rocket', name: 'One Giant Leap' },
  helium: { id: 'tower_helium', name: 'Full of Hot Air' },
  spin: { id: 'tower_spin', name: 'Spin Cycle' },
  food: { id: 'tower_food', name: 'Freeze-Dried Fiasco' },
  slip: { id: 'tower_slip', name: 'Slip of the Century' },
};
const R = 30;          // roof half-size
const PH = 3.6;        // penthouse height
const DROP = 75;       // street level below the roof
const CF = V(-22, 0, -10), ARM = 4.2;   // centrifuge centre + arm length
const RK = V(0, 0.4, -21);              // rocket base

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function cityBelow() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const cx = c.getContext('2d'); const r = rng(9);
  cx.fillStyle = '#4e5470'; cx.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 124; y += 8) for (let x = 4; x < 60; x += 8) { const k = r(); cx.fillStyle = k < 0.33 ? '#ffb27a' : k < 0.45 ? '#ffe2b0' : k < 0.8 ? '#2b3150' : '#8fa6c8'; cx.fillRect(x, y, 5, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.55, metalness: 0.25 });
  const geos = [];
  for (let gx = -260; gx <= 260; gx += 26) for (let gz = -260; gz <= 260; gz += 26) {
    if (Math.abs(gx) < 46 && Math.abs(gz) < 46) continue;
    if (r() < 0.12) continue;
    const w = 10 + r() * 12, d = 10 + r() * 12, dist = Math.hypot(gx, gz);
    const h = 18 + r() * (dist > 130 ? 110 : 58);
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 8, uv.getY(i) * h / 16);
    geo.translate(gx + (r() - 0.5) * 6, -DROP + h / 2, gz + (r() - 0.5) * 6);
    geos.push(geo);
  }
  const grp = new THREE.Group();
  const city = new THREE.Mesh(mergeGeometries(geos), m); grp.add(city);
  // the tower itself, falling away below the roof
  const tt = t.clone(); tt.repeat.set(7, 5); tt.needsUpdate = true;
  const facade = new THREE.Mesh(new THREE.BoxGeometry(61, DROP, 61), new THREE.MeshStandardMaterial({ color: '#b8c8e0', map: tt, roughness: 0.2, metalness: 0.6, emissive: '#ffffff', emissiveMap: tt, emissiveIntensity: 0.15 }));
  facade.position.y = -DROP / 2 - 0.36; grp.add(facade);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ color: '#3a3946', roughness: 1 })); street.rotation.x = -PI / 2; street.position.y = -DROP; grp.add(street);
  grp.traverse(o => { o.userData.noMerge = true; if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return grp;
}
function parapet(g) {
  const L = g.level, curb = mat('paint', { color: '#d9d4ca', rough: 0.8 }), glass = mat('glass', { color: '#cfe8f2', opacity: 0.3 }), rail = mat('chrome');
  const len = 2 * R + 0.5;
  for (const s of [-1, 1]) {
    for (const along of ['x', 'z']) {
      const c = s * R, x = along === 'x' ? 0 : c, z = along === 'x' ? c : 0, sx = along === 'x' ? len : 0.5, sz = along === 'x' ? 0.5 : len;
      L.static.add(P.M(P.rbox(sx, 0.35, sz, 0.05), curb, x, 0.175, z));
      L.static.add(P.M(P.rbox(along === 'x' ? len : 0.04, 1.0, along === 'x' ? 0.04 : len, 0.01), glass, x, 0.86, z, { cast: false }));
      L.static.add(P.M(new THREE.CylinderGeometry(0.045, 0.045, len, 8), rail, x, 1.4, z, along === 'x' ? { rz: PI / 2 } : { rx: PI / 2 }));
      for (let i = 0; i <= 24; i++) { const a = -R + i * 2.5; L.static.add(P.M(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), rail, along === 'x' ? a : c, 0.9, along === 'x' ? c : a)); }
      if (along === 'x') L.addBox(-R - 0.3, 0, c - 0.25, R + 0.3, 1.45, c + 0.25, { sight: false }); else L.addBox(c - 0.25, 0, -R - 0.3, c + 0.25, 1.45, R + 0.3, { sight: false });
    }
  }
}
function astronautSuit() {
  const ch = new Character('tech', { statue: true });
  ch.statueAnim = true; ch.play('guard'); for (let i = 0; i < 30; i++) ch.update(0.05); ch.statueAnim = false;
  const suitM = new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.55, metalness: 0.05 });
  ch.root.traverse(o => { if (o.isMesh) o.material = suitM; });
  return ch;
}
function fishbowl() { return P.M(new THREE.SphereGeometry(0.3, 24, 16), mat('glass', { color: '#dff3ff', opacity: 0.32 }), 0, 0.2, 0.02, { cast: false }); }
function tank(color, label) {
  const g = new THREE.Group();
  g.add(P.M(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 16), mat('paint', { color, rough: 0.35, metal: 0.3 }), 0, 0.45, 0));
  g.add(P.M(new THREE.SphereGeometry(0.13, 16, 8, 0, PI * 2, 0, PI / 2), mat('paint', { color, rough: 0.35, metal: 0.3 }), 0, 0.9, 0));
  g.add(P.M(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), mat('chrome'), 0, 1.06, 0));
  const s = P.sign(label, 0.2, 0.12, '#ffffff', '#1b1b20'); s.position.set(0, 0.55, 0.135); g.add(s);
  return g;
}

export default {
  id: 'tower', env: 'sunset', music: 'tower', name: 'Gazillion Launch Day',
  oopsies: Object.values(ACC),
  intro: 'Mr. Gazillion, Chairman of the Gilded Club, is launching himself to the moon he bought. Make sure he gets there. Today.',
  build(g) {
    const L = new Level({ x0: -32, z0: -32, x1: 32, z1: 32 });
    g.level = L;
    const S = (n, x, z, y = 0) => { L.spots[n] = V(x, y, z); return L.spots[n]; };
    g.stepSound = 'stepHard';
    const white = mat('paint', { color: '#f2f0ea', rough: 0.4 });
    const gold = mat('gold');

    // ================================================================ the roof, the drop, the city
    for (const h of [{ x0: -400, z0: -400, x1: -R - 0.3, z1: 400 }, { x0: R + 0.3, z0: -400, x1: 400, z1: 400 }, { x0: -R - 0.3, z0: -400, x1: R + 0.3, z1: -R - 0.3 }, { x0: -R - 0.3, z0: R + 0.3, x1: R + 0.3, z1: 400 }]) L.holes.push({ ...h, y: -DROP });
    K.ground(g, -R - 0.3, -R - 0.3, R + 0.3, R + 0.3, 'concrete', 3, 0);
    K.ground(g, -14, 14, 14, 21.6, 'planks', 1.6, 0.004);
    K.ground(g, -14, -10.5, 14, -2, 'planks', 1.6, 0.004);
    L.root.add(cityBelow());
    parapet(g);
    // sweeping launch-day searchlights
    const beamM = new THREE.MeshBasicMaterial({ color: '#fff2d0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beams = [];
    for (const [x, z] of [[-28, -28], [28, 27]]) {
      const base = new THREE.Group(); base.position.set(x, 0, z); L.dynamic.add(base);
      base.add(P.M(new THREE.CylinderGeometry(0.5, 0.6, 0.6, 16), mat('darksteel'), 0, 0.3, 0));
      const head = new THREE.Group(); head.position.y = 0.9; base.add(head);
      head.add(P.M(new THREE.CylinderGeometry(0.45, 0.35, 0.8, 16), mat('darksteel'), 0, 0, 0, { rx: PI / 2 }));
      head.add(P.M(new THREE.CircleGeometry(0.42, 20), mat('emissive', { color: '#fff6dc', i: 5 }), 0, 0, 0.41, { cast: false }));
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(5, 0.4, 140, 20, 1, true), beamM); cone.position.z = 70.4; cone.rotation.x = PI / 2; head.add(cone);
      beams.push(head);
    }
    L.onUpdate(() => { const t = g.time * 0.35; beams.forEach((h, i) => { h.rotation.set(-1.05 + Math.sin(t * 1.3 + i) * 0.2, i * PI + Math.sin(t + i * 2) * 0.9, 0, 'YXZ'); }); });
    // antenna mast with a blinking light
    L.solid(P.M(new THREE.CylinderGeometry(0.12, 0.25, 12, 10), mat('darksteel'), 0, 6, 0), -27.5, -18, 0.5, 0.5, 12);
    const blink = P.M(new THREE.SphereGeometry(0.22, 10, 8), mat('emissive', { color: '#ff3030', i: 6 }), -27.5, 12.2, -18, { cast: false }); L.dynamic.add(blink);
    L.onUpdate(() => { blink.visible = (g.time % 1.6) < 0.5; });

    // ================================================================ elevator vestibule (arrival + exit)
    const VX0 = -5, VX1 = 5, VZ0 = 22, VZ1 = 30;
    const vm = mat('paint', { color: '#2a2d36', rough: 0.4, metal: 0.3 });
    L.wall('x', VZ0, VX0, VX1, { h: 3.2, t: 0.25, mat: vm, trim: 'gold', doors: [{ at: 0, w: 2.2, h: 2.6 }] });
    L.wall('x', VZ1, VX0, VX1, { h: 3.2, t: 0.25, mat: vm });
    L.wall('z', VX0, VZ0, VZ1, { h: 3.2, t: 0.25, mat: vm });
    L.wall('z', VX1, VZ0, VZ1, { h: 3.2, t: 0.25, mat: vm });
    L.room(VX0, VZ0, VX1, VZ1, { h: 3.2, t: 0.25, floor: 'marble', floorScale: 1.5, wall: '#e9e4da', wainscot: '#2a2d36', wainH: 1.0, trim: 'gold' });
    L.static.add(P.M(P.rbox(10.8, 0.35, 8.8, 0.08), mat('paint', { color: '#d9d4ca', rough: 0.7 }), 0, 3.35, 26));
    L.static.add(P.M(P.rbox(10.9, 0.12, 8.9, 0.03), gold, 0, 3.2, 26, { cast: false }));
    for (const z of [24, 28]) L.static.add(P.M(P.rbox(6, 0.03, 0.6, 0.01), mat('emissive', { color: '#fff0d0', i: 1.6 }), 0, 3.18, z, { cast: false }));
    const runner = P.rug(2.2, 7.4); runner.position.set(0, 0, 26); L.static.add(runner);
    for (const x of [-4.3, 4.3]) L.solid(P.plant(1.1), x, 22.8, 0.6, 0.6, 1.2);
    for (const x of [-2.2, 2.2]) {
      L.static.add(P.M(P.rbox(1.6, 2.4, 0.06, 0.02), gold, x, 1.2, VZ1 - 0.16));
      L.static.add(P.M(P.rbox(0.02, 2.4, 0.07, 0.005), mat('black'), x, 1.2, VZ1 - 0.17, { cast: false }));
      L.static.add(P.M(new THREE.CircleGeometry(0.12, 16), mat('emissive', { color: '#ffd27a', i: 2 }), x, 2.65, VZ1 - 0.13, { ry: PI, cast: false }));
    }
    const vsign = P.sign('GAZILLION TOWER · ROOF · FLOOR 404', 3.4, 0.4, '#1b1b20', '#e8b54a'); vsign.position.set(0, 2.9, VZ0 - 0.15); vsign.rotation.y = PI; L.static.add(vsign);
    const vlight = new THREE.PointLight('#ffe2b0', 6, 11, 1.4); vlight.position.set(0, 2.7, 26); L.dynamic.add(vlight);
    S('gate_post', 1.7, 21.2);

    // ================================================================ penthouse (glass) — lounge, suit-up room, mission control
    const frameM = mat('paint', { color: '#f4f2ee', rough: 0.35 });
    const gwall = (axis, c, a, b, doors = []) => {
      const ops = doors.map(d => ({ at: d.at, w: d.w, h: d.h ?? 2.5 })).sort((p, q) => p.at - q.at);
      const wins = []; let cur = a + 0.35; const segs = [];
      for (const d of ops) { segs.push([cur, d.at - d.w / 2 - 0.3]); cur = d.at + d.w / 2 + 0.3; }
      segs.push([cur, b - 0.35]);
      for (const [s0, s1] of segs) { const len = s1 - s0; if (len < 0.9) continue; const n = Math.max(1, Math.round(len / 2.6)); const w = len / n; for (let i = 0; i < n; i++) wins.push({ at: s0 + w * (i + 0.5), w: w - 0.22, h: PH - 0.4, kind: 'window', sill: 0.25 }); }
      L.wall(axis, c, a, b, { h: PH, t: 0.2, mat: frameM, trim: 'chrome', doors: [...ops, ...wins] });
      for (const wd of wins) K.windowGlass(g, axis, c, wd.at, wd.w, wd.sill, wd.h);
    };
    gwall('x', -2, -14, 14, [{ at: -5, w: 2.2 }, { at: 11.6, w: 1.4 }]);
    gwall('x', 14, -14, 14, [{ at: -5, w: 2.2 }]);
    gwall('z', -14, -2, 14, [{ at: 1, w: 1.6 }]);
    gwall('z', 14, -2, 14, [{ at: 2, w: 1.3 }, { at: 10, w: 1.3 }]);
    L.wall('z', 4, -2, 14, { h: PH, t: 0.16, color: '#f2f0ea', doors: [{ at: 2, w: 1.3 }, { at: 10, w: 1.3 }] });
    L.wall('x', 6, 4, 14, { h: PH, t: 0.16, color: '#2a2d36' });
    L.room(-14, -2, 4, 14, { h: PH, floor: 'marble', floorScale: 2, wall: '#f4f2ee', trim: 'gold', ceilColor: '#f6f2ea' });
    L.room(4, -2, 14, 6, { h: PH, floor: 'hexfloor', floorScale: 1.4, wall: '#e8edf3', crown: false });
    L.room(4, 6, 14, 14, { h: PH, floor: 'metal', floorScale: 1.4, wall: '#545b68', crown: false, ceilColor: '#3a3f4a' });
    L.zone('suitup', 4, -2, 14, 6, { allowed: ['tech', 'silverGuard'], label: 'Astronaut prep (crew only)' });
    L.zone('mission', 4, 6, 14, 14, { allowed: ['tech'], label: 'Mission Control (technicians only)' });
    L.static.add(P.M(P.rbox(28.8, 0.32, 16.8, 0.1), white, 0, PH + 0.16, 6));
    for (const [w, d, x, z] of [[29.2, 0.08, 0, -2.52], [29.2, 0.08, 0, 14.52], [0.08, 17.2, -14.52, 6], [0.08, 17.2, 14.52, 6]]) L.static.add(P.M(P.rbox(w, 0.36, d, 0.02), gold, x, PH + 0.16, z, { cast: false }));
    for (const x of [-9, -2, 5]) { // skylights
      L.static.add(P.M(P.rbox(3.2, 0.3, 2.4, 0.06), mat('paint', { color: '#d9d4ca', rough: 0.5 }), x, PH + 0.42, 6));
      L.static.add(P.M(P.rbox(2.9, 0.06, 2.1, 0.03), mat('glass', { color: '#9fd0ff', opacity: 0.6 }), x, PH + 0.58, 6, { cast: false }));
    }
    for (let i = 0; i < 6; i++) L.static.add(P.M(P.rbox(1.0, 0.06, 1.6, 0.02), mat('paint', { color: '#27324a', rough: 0.25, metal: 0.6 }), 9.5 + (i % 3) * 1.15, PH + 0.42, 9.4 + Math.floor(i / 3) * 1.8, { rx: -0.25, cast: false }));
    for (const [z, ry] of [[14.45, 0], [-2.45, PI]]) { const sg = P.sign('G A Z I L L I O N', 9, 1.1, '#1b1b20', '#e8b54a'); sg.position.set(0, PH + 1.05, z); sg.rotation.y = ry; L.static.add(sg); }
    for (const x of [-4, 4]) L.static.add(P.M(P.rbox(0.12, 1.0, 0.12, 0.02), mat('darksteel'), x, PH + 0.75, 14.4));
    // ---------------------------------------------------------------- lounge
    L.solid(P.bar(3.5), -12.9, 10, 3.5, 0.7, 1.1, { ry: PI / 2 });
    for (let i = 0; i < 3; i++) { const st = P.stool('#e8b54a'); st.position.set(-12.0, 0, 8.7 + i * 1.1); L.static.add(st); }
    S('lounge_a', -11.4, 9.0); S('lounge_b', -11.4, 11.0);
    L.solid(P.table(4, 1.3, 0.76, 'black'), -7.4, 4, 4, 1.3, 0.78);
    L.static.add(P.M(P.rbox(4.1, 0.01, 0.45, 0.004), mat('velvet', { color: '#e8b54a' }), -7.4, 0.786, 4, { cast: false }));
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const c = P.chair('#1b1b20', { wood: 'black', trim: 'gold' }); c.position.set(-8.6 + i * 1.2, 0, 4 + s * 1.0); c.rotation.y = s > 0 ? PI : 0; L.static.add(c); }
    const throne = P.chair('#e8b54a', { wood: 'gold', trim: 'gold' }); throne.scale.setScalar(1.25); throne.position.set(-9.95, 0, 4); throne.rotation.y = PI / 2; L.static.add(throne);
    S('vip_seat', -9.9, 4);
    const pouch = new THREE.Group(); pouch.position.set(-9.1, 0.79, 4); pouch.visible = false; L.dynamic.add(pouch);
    pouch.add(P.M(new THREE.CylinderGeometry(0.16, 0.14, 0.03, 20), mat('white'), 0, 0.015, 0));
    pouch.add(P.M(P.rbox(0.2, 0.26, 0.05, 0.03), mat('paint', { color: '#c9ced6', metal: 0.7, rough: 0.3 }), 0, 0.16, 0, { rx: -0.3 }));
    const pl = P.sign('MOON LASAGNA', 0.18, 0.06, '#1b1b20', '#e8b54a'); pl.position.set(0, 0.17, 0.035); pl.rotation.x = -0.3; pouch.add(pl);
    L.solid(P.sculptProp('sofa', { cloth1: '#1b1b20', cloth2: '#e8b54a', gold: '#e7b448' }), -2.5, 11.6, 2.0, 0.9, 0.8, { ry: PI });
    L.solid(P.sculptProp('armchair', { cloth1: '#e8b54a', cloth2: '#1b1b20' }), -5.2, 9.6, 0.9, 0.9, 0.8, { ry: PI / 2 });
    L.solid(P.roundTable(0.45, 0.45, 'gold'), -2.5, 9.6, 0.9, 0.9, 0.46);
    const rug = P.rug(4.4, 3.2); rug.position.set(-2.5, 0, 10.2); L.static.add(rug);
    const champ = P.champagneTower(4); const ct = P.roundTable(0.5, 0.8, 'black'); ct.position.set(-1.0, 0, 5.6); L.static.add(ct); champ.position.set(-1.0, 0.8, 5.6); L.static.add(champ); L.addBox(-1.5, 0, 5.1, -0.5, 1.3, 6.1);
    // the moon he bought
    const moon = new THREE.Group(); moon.position.set(1.8, 0, 1.2); L.dynamic.add(moon);
    moon.add(P.M(new THREE.CylinderGeometry(0.35, 0.5, 0.9, 16), gold, 0, 0.45, 0));
    const ball = P.M(new THREE.SphereGeometry(0.95, 32, 20), mat('tex', { tex: 'concrete', rep: [2, 1], color: '#e6e2da' }), 0, 1.9, 0); moon.add(ball);
    for (let i = 0; i < 9; i++) { const a = i * 2.3, b = (i % 3 - 1) * 0.6; ball.add(P.M(new THREE.SphereGeometry(0.12 + (i % 3) * 0.05, 12, 8), mat('paint', { color: '#b9b4aa', rough: 0.9 }), Math.cos(a) * Math.cos(b) * 0.9, Math.sin(b) * 0.9, Math.sin(a) * Math.cos(b) * 0.9, { s: [1, 1, 0.35], cast: false })); }
    const mflag = P.sign('MINE', 0.4, 0.25, '#e8b54a', '#1b1b20'); mflag.position.set(0.2, 0.95, 0.1); ball.add(mflag);
    L.onUpdate((dt) => { ball.rotation.y += dt * 0.15; });
    L.addBox(1.2, 0, 0.6, 2.4, 2.9, 1.8);
    const mplaque = P.sign('MY MOON · PURCHASED TUESDAY', 1.4, 0.18, '#1b1b20', '#e8b54a'); mplaque.position.set(1.8, 0.7, 1.72); L.static.add(mplaque);
    L.solid(P.trophyCase(), 3.45, 12.6, 1.6, 0.45, 2.0, { ry: -PI / 2 });
    for (let i = 0; i < 4; i++) { const tr = P.sculptProp('trophy'); tr.position.set(3.45, 0.55 + i * 0.46, 12.1 + (i % 2) * 0.9); L.static.add(tr); }
    const tv = P.tv(2.2); tv.position.set(-6, 1.7, 13.8); tv.rotation.y = PI; L.static.add(tv);
    const chart = P.sign('GZLN  ▲ ∞%', 1.9, 0.3, '#0b1a14', '#4dff8a'); chart.position.set(-6, 1.7, 13.76); chart.rotation.y = PI; L.static.add(chart);
    for (const [x, z] of [[-13.3, -1.3], [3.3, -1.3], [-13.3, 13.3]]) L.solid(P.plant(1.1), x, z, 0.6, 0.6, 1.2);
    const ch1 = P.chandelier(0.7); ch1.position.set(-6, PH - 0.05, 6); L.static.add(ch1);
    const loungeL = new THREE.PointLight('#ffe2b0', 5, 16, 1.6); loungeL.position.set(-5, 3.0, 6); L.dynamic.add(loungeL);
    S('lounge_c', -4, 7.6); S('serve_lounge', -6.2, 5.6);
    // ---------------------------------------------------------------- suit-up room
    const suit = astronautSuit(); suit.root.position.set(12.2, 0.25, 3.6); suit.root.rotation.y = -PI / 2; suit.root.scale.setScalar(1.05); L.dynamic.add(suit.root);
    L.static.add(P.M(new THREE.CylinderGeometry(0.6, 0.65, 0.25, 24), mat('darksteel'), 12.2, 0.125, 3.6));
    const bowl = fishbowl(); bowl.scale.setScalar(1.0); suit.headFrame.add(bowl);
    const o2 = tank('#3d8bff', 'O2'); o2.position.set(12.55, 1.0, 3.6); o2.scale.setScalar(0.7); L.dynamic.add(o2);
    L.addBox(11.6, 0, 3.0, 12.8, 2.1, 4.2);
    for (let i = 0; i < 3; i++) { const t2 = tank('#3d8bff', 'O2'); t2.position.set(13.55, 0, -0.8 + i * 0.4); L.static.add(t2); }
    for (let i = 0; i < 4; i++) L.solid(P.locker(['#3d8bff', '#f2f2f2', '#3d8bff', '#f2f2f2'][i]), 5.0 + i * 0.64, -1.5, 0.6, 0.5, 1.9);
    L.solid(P.M(P.rbox(2.2, 0.45, 0.5, 0.05), mat('chrome'), 0, 0.23, 0), 7.6, 2.4, 2.2, 0.5, 0.45);
    const prepSign = P.sign('GAZILLION SPACE PROGRAM · SUIT UP', 2.4, 0.3, '#f2f2f2', '#1b1b20'); prepSign.position.set(9, 2.6, 5.9); prepSign.rotation.y = PI; L.static.add(prepSign);
    const prepL = new THREE.PointLight('#e8f2ff', 3, 10, 1.6); prepL.position.set(9, 3.0, 2); L.dynamic.add(prepL);
    // ---------------------------------------------------------------- mission control
    for (const x of [7.4, 11.4]) { const mb = P.monitorBank(3); mb.position.set(x, 0, 13.5); mb.rotation.y = PI; L.static.add(mb); L.addBox(x - 1.0, 0, 13.0, x + 1.0, 1.0, 13.9); }
    const modeA = P.sign('GAZILLION ONE · MODE: REHEARSAL', 3.6, 0.45, '#0b1a14', '#4dff8a'), modeB = P.sign('GAZILLION ONE · MODE: LAUNCH!', 3.6, 0.45, '#2a0b0b', '#ff4a4a');
    for (const m of [modeA, modeB]) { m.position.set(9, 2.6, 6.13); L.dynamic.add(m); } modeB.visible = false;
    const pedestal = new THREE.Group(); L.solid(pedestal, 6.2, 8.3, 0.7, 0.7, 1.1);
    pedestal.add(P.M(new THREE.CylinderGeometry(0.28, 0.35, 1.0, 16), mat('darksteel'), 0, 0.5, 0));
    pedestal.add(P.M(P.rbox(0.6, 0.12, 0.5, 0.03), mat('black'), 0, 1.05, 0));
    const flip = new THREE.Group(); flip.position.set(0, 1.12, 0); pedestal.add(flip);
    flip.add(P.M(P.rbox(0.12, 0.08, 0.3, 0.03), mat('red'), 0, 0.03, 0)); flip.rotation.x = -0.5;
    const cover = P.M(P.rbox(0.3, 0.12, 0.4, 0.03), mat('glass', { color: '#ffb0b0', opacity: 0.5 }), 0, 1.2, 0); pedestal.add(cover);
    const mcL = new THREE.PointLight('#f2f4ff', 3, 10, 1.6); mcL.position.set(9, 3.0, 10); L.dynamic.add(mcL);
    S('mc_a', 7.4, 12.3); S('mc_b', 11.4, 12.3);

    // ================================================================ north deck: stage + press + the rocket
    L.solid(P.stage(6, 2.6, 0.4), 0, -13, 6, 2.6, 0.4, { walk: true });
    const pod = P.podium(); pod.position.set(0, 0.4, -12.3); L.static.add(pod); L.addBox(-0.35, 0, -12.6, 0.35, 1.6, -12.0);
    for (const x of [-3.2, 3.2]) L.static.add(P.M(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), mat('chrome'), x, 1.7, -14.5));
    const banner = P.sign('GAZILLION ONE · LAUNCH DAY', 6.2, 0.9, '#1b1b20', '#e8b54a'); banner.position.set(0, 2.9, -14.45); L.static.add(banner);
    for (const x of [-3.8, 3.8]) { const sp = P.speaker(1.6); L.solid(sp, x, -13.2, 0.6, 0.5, 1.6); }
    S('podium', 0, -13.0); for (let i = 0; i < 6; i++) S('press_' + i, -5 + i * 2, -8.6 + Math.abs(i - 2.5) * 0.35);
    // launch pad
    L.floorBox(-4.6, -25.6, 4.6, -16.4, 0.4, { mat: mat('tex', { tex: 'hexfloor', rep: [3, 3] }) });
    L.stairs(-2, -16.4, 2, -15.0, 0, 0.4, 'z', { mat: mat('darksteel'), reverse: true });
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; L.static.add(P.M(P.rbox(1.1, 0.02, 0.22, 0.01), mat('paint', { color: i % 2 ? '#1b1b20' : '#ffd23f' }), Math.cos(a) * 3.6, 0.415, -21 + Math.sin(a) * 3.6, { ry: -a + PI / 2, cast: false })); }
    const rk = new THREE.Group(); rk.position.copy(RK); L.dynamic.add(rk);
    const rocket = P.rocket(14, { finRot: PI / 4 }); rk.add(rocket);
    const hinge = new THREE.Group(); hinge.position.set(-0.42, 0, 1.27); rk.add(hinge);
    hinge.add(P.M(P.rbox(0.84, 1.7, 0.07, 0.04), mat('paint', { color: '#d8d4cc', metal: 0.2, rough: 0.35 }), 0.42, 1.25, 0));
    hinge.add(P.M(new THREE.CircleGeometry(0.15, 16), mat('glass', { color: '#335', opacity: 0.85 }), 0.42, 1.7, 0.04, { cast: false }));
    hinge.add(P.M(new THREE.TorusGeometry(0.16, 0.025, 6, 18), gold, 0.42, 1.7, 0.04));
    const flame = new THREE.Group(); flame.visible = false; rk.add(flame);
    flame.add(P.M(new THREE.ConeGeometry(1.0, 4.5, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), 0, -2.2, 0, { rx: PI, cast: false }));
    flame.add(P.M(new THREE.ConeGeometry(0.55, 2.6, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }), 0, -1.2, 0, { rx: PI, cast: false }));
    const rkBox = L.addBox(-1.45, 0.4, -22.45, 1.45, 14.4, -19.55);
    S('rocket_hatch', 0, -19.05, 0.4);
    // service gantry
    const gantry = new THREE.Group(); gantry.position.set(3.7, 0.4, -21); L.static.add(gantry);
    const red = mat('paint', { color: '#d8433a', rough: 0.5, metal: 0.3 });
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) gantry.add(P.M(P.rbox(0.14, 15, 0.14, 0.03), red, x, 7.5, z));
    for (let y = 1; y < 15; y += 1.5) { for (const s of [-1, 1]) { gantry.add(P.M(P.rbox(1.3, 0.08, 0.08, 0.02), red, 0, y, s * 0.6, { rz: (Math.floor(y) % 2 ? 0.85 : -0.85) })); gantry.add(P.M(P.rbox(0.08, 0.08, 1.3, 0.02), red, s * 0.6, y, 0, { rx: (Math.floor(y) % 2 ? 0.85 : -0.85) })); } }
    gantry.add(P.M(P.rbox(2.4, 0.15, 1.6, 0.03), mat('darksteel'), -1.0, 10.8, 0));
    gantry.add(P.M(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), mat('black'), -1.4, 6, 0.5, { rz: 0.45 }));
    L.addBox(3.0, 0, -21.7, 4.4, 15.4, -20.3);
    const tminus = P.sign('T-MINUS: REHEARSAL', 2.2, 0.36, '#1b1b20', '#4dff8a'); tminus.position.set(-4.1, 1.6, -16.35); L.dynamic.add(tminus);
    const tminus2 = P.sign('T-MINUS: LAUNCH!!', 2.2, 0.36, '#2a0b0b', '#ff4a4a'); tminus2.position.copy(tminus.position); tminus2.visible = false; L.dynamic.add(tminus2);
    L.static.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), mat('darksteel'), -4.1, 0.8, -16.42));
    S('pad_post', -6.2, -17.5); S('pad_post2', 6.5, -17); S('deck_n1', -9, -6); S('deck_n2', 9.5, -8);
    // helmet-test photo backdrop
    const bd = P.sign('★ GAZILLION SPACE PROGRAM ★', 3.4, 1.6, '#1b1b20', '#e8b54a'); bd.position.set(8.6, 1.6, -2.14); bd.rotation.y = PI; L.static.add(bd);
    S('helmet_test', 8.6, -3.2);

    // ================================================================ west: Spin-o-Tron centrifuge
    const cf = new THREE.Group(); cf.position.copy(CF); L.static.add(cf);
    cf.add(P.M(new THREE.CylinderGeometry(1.2, 1.4, 0.3, 28), mat('darksteel'), 0, 0.15, 0));
    cf.add(P.M(new THREE.CylinderGeometry(0.45, 0.6, 1.6, 20), white, 0, 1.1, 0));
    cf.add(P.M(new THREE.CylinderGeometry(0.75, 0.75, 0.35, 24), gold, 0, 2.0, 0));
    L.addBox(CF.x - 0.8, 0, CF.z - 0.8, CF.x + 0.8, 2.3, CF.z + 0.8);
    const arm = new THREE.Group(); arm.position.set(CF.x, 2.1, CF.z); L.dynamic.add(arm);
    arm.add(P.M(P.rbox(ARM, 0.22, 0.3, 0.08), white, ARM / 2, 0.12, 0));
    arm.add(P.M(P.rbox(1.6, 0.2, 0.26, 0.08), white, -0.8, 0.12, 0));
    arm.add(P.M(new THREE.SphereGeometry(0.42, 18, 12), gold, -1.7, 0.12, 0));
    // bucket seat hanging off the arm (rider faces local -z = direction of travel)
    const podM = mat('paint', { color: '#3d8bff', rough: 0.35, metal: 0.2 });
    const seat = new THREE.Group(); seat.position.set(ARM, -2.1, 0); arm.add(seat);
    seat.add(P.M(P.rbox(0.66, 0.12, 0.58, 0.05), podM, 0, 0.44, -0.02));
    seat.add(P.M(P.rbox(0.66, 0.8, 0.1, 0.05), podM, 0, 0.86, 0.3, { rx: 0.08 }));
    for (const x of [-0.36, 0.36]) seat.add(P.M(P.rbox(0.06, 0.3, 0.56, 0.03), podM, x, 0.62, 0));
    seat.add(P.M(new THREE.TorusGeometry(0.3, 0.03, 8, 20, PI), mat('chrome'), 0, 0.72, -0.12, { rx: -PI / 2 + 0.3, ry: 0 }));
    seat.add(P.M(P.rbox(0.5, 0.05, 0.22, 0.02), mat('darksteel'), 0, 0.14, -0.38));
    seat.add(P.M(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), mat('chrome'), 0, 0.29, -0.3, { rx: 0.5 }));
    seat.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), mat('chrome'), 0, 1.65, 0.34));
    seat.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8), mat('chrome'), 0, 2.16, 0.17, { rx: PI / 2 }));
    const ringPts = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * PI * 2; ringPts.push([CF.x + Math.cos(a) * 5.8, CF.z + Math.sin(a) * 5.8]); }
    K.railing(g, ringPts, { h: 1.0, mat: 'chrome', gaps: [[CF.x + 4.5, CF.z - 1.2, CF.x + 7, CF.z + 1.2]] });
    const spinSign = P.sign('SPIN-O-TRON 3000 · ASTRONAUTS ONLY', 2.6, 0.34, '#3d8bff', '#ffffff'); spinSign.position.set(CF.x + 6.6, 1.9, CF.z + 2.2); spinSign.rotation.y = PI / 2; L.static.add(spinSign);
    L.static.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 8), mat('chrome'), CF.x + 6.6, 0.95, CF.z + 2.2));
    // governor box (G-limiter)
    const gov = new THREE.Group(); L.solid(gov, -27.6, -4.0, 0.8, 0.6, 1.4);
    gov.add(P.M(P.rbox(0.8, 1.2, 0.6, 0.05), mat('paint', { color: '#f2c14e', rough: 0.5 }), 0, 0.6, 0));
    const govLed = P.M(new THREE.SphereGeometry(0.05, 8, 6), mat('bulb', { color: '#40ff70' }), 0.25, 1.05, 0.31); gov.add(govLed);
    const govSign = P.sign('G-LIMITER: ON', 0.6, 0.12, '#111', '#40ff70'); govSign.position.set(-0.05, 1.05, 0.31); gov.add(govSign);
    gov.add(P.M(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), mat('darksteel'), 0, 0.1, -1.0, { rx: PI / 2 }));
    gov.rotation.y = PI / 2;
    S('spin_seat', CF.x + ARM, CF.z); S('spin_op', -15.4, -4.6); S('spin_post', -14.6, -15.5);
    const desk = P.table(1.2, 0.6, 0.9, 'white'); desk.position.set(-15.4, 0, -3.8); L.static.add(desk); L.addBox(-16.0, 0, -4.1, -14.8, 0.9, -3.5);
    const dmon = P.monitorBank(1); dmon.position.set(-15.4, 0, -3.6); dmon.rotation.y = PI; L.static.add(dmon);

    // ================================================================ south-west: catering tent + water tower perch
    const TX0 = -28, TX1 = -18, TZ0 = 6, TZ1 = 15;
    const canvasM = mat('fabric', { color: '#f4f1ea' }), stripeM = mat('fabric', { color: '#e8b54a' });
    for (const [x, z] of [[TX0, TZ0], [TX1, TZ0], [TX0, TZ1], [TX1, TZ1]]) L.solid(P.M(new THREE.CylinderGeometry(0.07, 0.07, 3.0, 8), mat('chrome'), 0, 1.5, 0), x, z, 0.2, 0.2, 3.0);
    const tent = P.M(new THREE.ConeGeometry(7.1, 1.8, 4, 1, true), canvasM, (TX0 + TX1) / 2, 3.9, (TZ0 + TZ1) / 2, { ry: PI / 4, s: [1, 1, 0.9], cast: true });
    tent.material = tent.material.clone(); tent.material.side = THREE.DoubleSide; L.static.add(tent);
    for (let i = 0; i < 10; i++) L.static.add(P.M(P.rbox(1.0, 0.35, 0.03, 0.01), i % 2 ? canvasM : stripeM, TX0 + 0.5 + i * 1.0, 2.85, TZ1, { cast: false }));
    L.solid(P.counter(4.4, 0.7, 0.92, 'white', 'steel'), -24, 7.2, 4.4, 0.7, 0.95);
    L.solid(P.fridge(), -27.3, 9.5, 0.85, 0.7, 2.0, { ry: PI / 2 });
    const crate = new THREE.Group(); crate.position.set(-22.9, 0.95, 7.2); L.static.add(crate);
    crate.add(P.M(P.rbox(0.6, 0.25, 0.4, 0.03), mat('paint', { color: '#c9ced6', metal: 0.6, rough: 0.3 }), 0, 0.12, 0));
    for (let i = 0; i < 4; i++) crate.add(P.M(P.rbox(0.12, 0.2, 0.04, 0.02), mat('paint', { color: '#e6e8ec', metal: 0.7, rough: 0.25 }), -0.2 + i * 0.13, 0.3, 0, { rx: -0.2 }));
    const cl = P.sign('MOON LASAGNA · MR. G ONLY', 0.6, 0.1, '#1b1b20', '#e8b54a'); cl.position.set(0, 0.12, 0.21); crate.add(cl);
    L.zone('catering', TX0, TZ0, TX1, TZ1, { allowed: ['waiter'], label: 'Catering (staff only)' });
    const rack = new THREE.Group(); L.solid(rack, -23, 16.3, 1.6, 0.5, 1.8);
    rack.add(P.M(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), mat('chrome'), 0, 1.7, 0, { rz: PI / 2 }));
    for (const x of [-0.8, 0.8]) rack.add(P.M(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), mat('chrome'), x, 0.85, 0));
    for (let i = 0; i < 4; i++) rack.add(P.M(P.rbox(0.42, 0.75, 0.1, 0.04), mat('paint', { color: i % 2 ? '#2a2a33' : '#f6f3ee' }), -0.5 + i * 0.33, 1.25, 0));
    S('cater_a', -24, 8.3); S('cater_out', -17, 12);
    const chest = P.dumpster('#f4f1ea'); L.solid(chest, -27.4, 13.4, 1.8, 1.0, 1.25, { dynamic: true, ry: PI / 2 });
    // water tower (sniper perch)
    const WX = -24, WZ = 24;
    for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) L.solid(P.M(new THREE.CylinderGeometry(0.14, 0.18, 3.8, 10), mat('darksteel'), 0, 1.9, 0), WX + x, WZ + z, 0.3, 0.3, 3.8);
    L.floorBox(WX - 3, WZ - 3, WX + 3, WZ + 3, 4.0, { y0: 3.75, mat: mat('tex', { tex: 'planks', rep: [2, 2] }) });
    const wtank = new THREE.Group(); wtank.position.set(WX, 4.0, WZ); L.static.add(wtank);
    wtank.add(P.M(new THREE.CylinderGeometry(2.2, 2.3, 4.0, 28), mat('tex', { tex: 'planks', rep: [6, 1], color: '#b07a4a' }), 0, 2.0, 0));
    for (const y of [0.6, 2.0, 3.4]) wtank.add(P.M(new THREE.TorusGeometry(2.28, 0.05, 6, 32), mat('darksteel'), 0, y, 0, { rx: PI / 2 }));
    wtank.add(P.M(new THREE.ConeGeometry(2.5, 1.3, 28), mat('paint', { color: '#5a3622', rough: 0.8 }), 0, 4.65, 0));
    L.addBox(WX - 2.25, 4.0, WZ - 2.25, WX + 2.25, 9.3, WZ + 2.25);
    L.stairs(WX + 3, WZ - 1.8, WX + 5.6, WZ - 0.6, 0, 4.0, 'x', { mat: mat('darksteel'), reverse: true });
    K.railing(g, [[WX - 2.95, WZ - 2.95], [WX + 2.95, WZ - 2.95], [WX + 2.95, WZ + 2.95], [WX - 2.95, WZ + 2.95], [WX - 2.95, WZ - 2.95]], { y: 4.0, h: 0.95, mat: 'darksteel', gaps: [[WX + 2.5, WZ - 2, WX + 3.5, WZ - 0.4]] });
    const perch = L.zone('perch', WX - 3.2, WZ - 3.2, WX + 3.2, WZ + 3.2, { y0: 3.0, label: 'Water tower' }); perch.high = true;

    // ================================================================ south-east: maintenance shed, HVAC, balloon stand
    const MX0 = 19, MX1 = 28, MZ0 = 17, MZ1 = 26;
    const shedM = mat('paint', { color: '#8c939e', rough: 0.6, metal: 0.3 });
    L.wall('x', MZ0, MX0, MX1, { h: 2.8, t: 0.15, mat: shedM });
    L.wall('x', MZ1, MX0, MX1, { h: 2.8, t: 0.15, mat: shedM });
    L.wall('z', MX0, MZ0, MZ1, { h: 2.8, t: 0.15, mat: shedM, doors: [{ at: 21.5, w: 1.4, h: 2.2 }, { at: 24.5, w: 1.4, h: 2.0, kind: 'window', sill: 1.0 }] });
    L.wall('z', MX1, MZ0, MZ1, { h: 2.8, t: 0.15, mat: shedM });
    K.windowGlass(g, 'z', MX0, 24.5, 1.4, 1.0, 2.0);
    L.room(MX0, MZ0, MX1, MZ1, { h: 2.8, t: 0.15, floor: 'metal', floorScale: 1.4, wall: '#d9dde3', crown: false });
    L.static.add(P.M(P.rbox(9.6, 0.25, 9.6, 0.06), shedM, 23.5, 2.92, 21.5));
    const ms = P.sign('MAINTENANCE', 1.6, 0.3, '#1b1b20', '#ffd23f'); ms.position.set(MX0 - 0.1, 2.45, 21.5); ms.rotation.y = -PI / 2; L.static.add(ms);
    for (let i = 0; i < 4; i++) L.solid(P.locker('#3d8bff'), 20.4 + i * 0.64, 25.5, 0.6, 0.5, 1.9, { ry: PI });
    L.solid(P.table(1.8, 0.8, 0.88, 'lightwood'), 26.4, 25.3, 1.8, 0.8, 0.88);
    L.solid(P.shelf(1.4, 1.7, 0.4, 'darkwood', { kind: 'jars', seed: 13, shelves: 3 }), 27.6, 19.2, 0.4, 1.4, 1.7, { ry: -PI / 2 });
    L.solid(P.toolbox(), 25.6, 17.6, 0.6, 0.4, 0.4);
    const mL = new THREE.PointLight('#fff0d8', 2.4, 9, 1.6); mL.position.set(23.5, 2.5, 21.5); L.dynamic.add(mL);
    const fans = [];
    for (const [x, z] of [[24, 6], [24, 11], [28, 11]]) {
      const u = new THREE.Group(); L.solid(u, x, z, 2.6, 1.6, 1.4);
      u.add(P.M(P.rbox(2.6, 1.3, 1.6, 0.08), mat('paint', { color: '#c9ced6', metal: 0.5, rough: 0.4 }), 0, 0.65, 0));
      u.add(P.M(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 24), mat('black'), 0, 1.31, 0));
      const fan = new THREE.Group(); fan.position.set(0, 1.36, 0); u.add(fan); fans.push(fan);
      for (let i = 0; i < 4; i++) fan.add(P.M(P.rbox(0.55, 0.02, 0.16, 0.01), mat('darksteel'), 0.28, 0, 0, { ry: i * PI / 2 }).translateX(0));
      fan.children.forEach((b, i) => { b.position.set(Math.cos(i * PI / 2) * 0.28, 0, -Math.sin(i * PI / 2) * 0.28); b.rotation.y = i * PI / 2; });
    }
    L.onUpdate((dt) => { for (const f of fans) f.rotation.y += dt * 9; });
    // balloon cart
    const cart = new THREE.Group(); L.solid(cart, 10.5, 18.4, 1.6, 0.9, 1.0);
    cart.add(P.M(P.rbox(1.6, 0.7, 0.9, 0.06), mat('paint', { color: '#ff4f9a', rough: 0.5 }), 0, 0.55, 0));
    for (const x of [-0.6, 0.6]) cart.add(P.M(new THREE.TorusGeometry(0.18, 0.05, 8, 18), mat('black'), x, 0.18, 0.46));
    for (let i = 0; i < 3; i++) { const t3 = tank('#ff4f9a', 'He'); t3.position.set(-0.45 + i * 0.45, 0.9, -0.1); t3.scale.setScalar(0.75); cart.add(t3); }
    const bcols = ['#ff4f9a', '#ffd23f', '#28e0c8', '#7d5cff', '#ff7a3d', '#e8b54a'];
    const balloons = new THREE.Group(); balloons.position.set(10.5, 0, 18.4); L.dynamic.add(balloons);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 0.25 + (i % 3) * 0.2, y = 2.7 + (i % 4) * 0.35;
      balloons.add(P.M(new THREE.SphereGeometry(0.28, 16, 12), mat('plastic', { color: bcols[i % bcols.length] }), Math.cos(a) * r, y, Math.sin(a) * r, { s: [1, 1.2, 1], cast: false }));
      const st = P.M(new THREE.CylinderGeometry(0.004, 0.004, y - 1.0, 4), mat('white'), Math.cos(a) * r * 0.5, (y + 1.0) / 2, Math.sin(a) * r * 0.5, { cast: false }); balloons.add(st);
    }
    L.onUpdate(() => { balloons.rotation.y = Math.sin(g.time * 0.6) * 0.08; });
    S('balloon_bob', 12.2, 18.6); S('balloon_g', 8.6, 19.4);
    // south deck furniture
    for (const [x, z] of [[-9, 17.5], [6, 16.2], [-3.5, 19.6]]) { L.solid(P.roundTable(0.45, 0.75, 'white'), x, z, 0.9, 0.9, 0.76); for (const s of [-1, 1]) { const c = P.chair('#e8b54a', { wood: 'chrome' }); c.position.set(x + s * 0.85, 0, z); c.rotation.y = -s * PI / 2; L.static.add(c); } }
    for (const [x, z] of [[-13.4, 20.8], [13.4, 20.8], [-13.4, -9.8], [13.4, -9.8]]) L.solid(P.plant(1.2), x, z, 0.6, 0.6, 1.2);
    S('south_a', -6, 17.2); S('coffee', 17.4, 7.2); S('mc_door', 15.0, 10.4); S('heli_look', 17, -14);
    // ================================================================ helipad
    const HX = 21.5, HZ = -21;
    L.static.add(P.M(new THREE.CircleGeometry(6.4, 48), mat('paint', { color: '#4a4f58', rough: 0.8 }), HX, 0.01, HZ, { rx: -PI / 2, cast: false }));
    L.static.add(P.M(new THREE.RingGeometry(5.6, 6.0, 48), mat('paint', { color: '#ffd23f', rough: 0.6 }), HX, 0.015, HZ, { rx: -PI / 2, cast: false }));
    const hsign = P.sign('H', 3.2, 3.2, '#4a4f58', '#ffffff'); hsign.position.set(HX, 0.02, HZ); hsign.rotation.x = -PI / 2; L.static.add(hsign);
    const heli = P.helicopter('#1b1b20'); L.solid(heli, HX + 0.4, HZ - 1.2, 2.6, 5.4, 2.8, { dynamic: true, ry: 0.5 });
    const gstripe = P.sign('GAZILLION AIR', 1.4, 0.3, '#1b1b20', '#e8b54a'); gstripe.position.set(1.23, 1.5, 0.2); gstripe.rotation.y = PI / 2; heli.add(gstripe);
    this._rotor = 0;
    L.onUpdate((dt) => { heli.userData.rotor.rotation.y += dt * this._rotor; if (heli.userData.tail) heli.userData.tail.rotation.x += dt * this._rotor * 1.6; });

    S('escape', 0, 27.2);
    this._parts = { rk, hinge, flame, rkBox, modeA, modeB, flip, cover, tminus, tminus2, arm, govLed, govSign, suit, o2, pouch, heli, chest, crate };
    return this._content(g, L);
  },

  _content(g, L) {
    const M = {
      level: L, spawn: { pos: V(0, 0, 27.8), yaw: 0 }, exit: V(0, 0, 27.2), exitR: 2.6, exitText: 'Escape! Get back to the elevator', exitIcon: '🛗',
      speedrun: 480,
      accidents: ACC,
      opportunities: [
        { id: 'rocket', name: 'One Giant Leap', steps: [{ at: 'outfit:tech', text: 'Get a technician outfit' }, { at: [9, 1, 10], text: 'Sneak into Mission Control' }, { at: [6.2, 1.3, 8.3], text: 'Flip REHEARSAL to LAUNCH' }] },
        { id: 'helium', name: 'Full of Hot Air', steps: [{ at: [10.5, 1.2, 18.0], text: 'Swipe a helium tank (balloon cart)' }, { at: [12.2, 1.2, 3.6], text: 'Swap it into his space suit' }, { at: 'target', text: 'Wait for his helmet test' }] },
        { id: 'spin', name: 'Spin Cycle', steps: [{ at: 'item:wrench', text: 'Find a wrench' }, { at: [-27.3, 1.1, -4.0], text: 'Remove the Spin-o-Tron G-limiter' }, { at: 'target', text: 'Wait for his training spin' }] },
        { id: 'food', name: 'Freeze-Dried Fiasco', steps: [{ at: 'item:poison', text: 'Find the rat poison' }, { at: [-23, 1, 10.5], text: 'Get into the catering tent (waiter)' }, { at: [-22.9, 1.2, 7.2], text: 'Poison the moon lasagna' }] },
      ],
      challenges: [
        { id: 'rocket', name: 'One Giant Leap', desc: 'Launch him to the moon. Early.' },
        { id: 'helium', name: 'Full of Hot Air', desc: 'Float him away with helium' },
        { id: 'spin', name: 'Spin Cycle', desc: 'Fling him off the centrifuge' },
        { id: 'food', name: 'Freeze-Dried Fiasco', desc: 'Poison the moon lasagna' },
        { id: 'slip', name: 'Slip of the Century', desc: 'Slip him on a banana peel' },
        { id: 'tech', name: 'Rocket Scientist', desc: 'Disguise as a technician' },
        { id: 'silent', name: 'Silent Oopsie', desc: 'Never get spotted' },
        { id: 'suitonly', name: 'Suit Only', desc: 'Finish without any disguise' },
        { id: 'cat', name: 'Cat Person', desc: 'Pet Sir Moonpie' },
        { id: 'selfie', name: 'Say Cheese', desc: 'Take a selfie with the target' },
        { id: 'speed', name: 'Escape Velocity', desc: 'Finish in under 8 minutes' },
        { id: 'hide', name: 'Out of Sight', desc: 'Hide a body' },
        { id: 'nobodies', name: 'Tidy Agent', desc: 'No bodies found' },
      ],
    };
    M.start = (g) => this._start(g, M);
    M.update = (dt, g) => this._update(dt, g, M);
    M.onTargetDown = (npc, cause) => { if (M.accidents[cause] || (cause === 'fall' && npc.slipped)) g.challenge(cause === 'fall' ? 'slip' : cause); };
    M.onDisguise = (d) => { if (d === 'tech') { g.challenge('tech'); g.step('rocket', 0); } };
    return M;
  },

  _start(g, M) {
    const L = g.level, P_ = this._parts;
    g.exitMarker = g.hud.marker(V(0, 1.6, 27.2), '🛗', 'exit');
    // ---------------------------------------------------------------- items
    g.spawnPickup('wrench', V(26.0, 0.9, 25.3));
    g.spawnPickup('poison', V(27.6, 1.25, 18.8));
    g.spawnPickup('screwdriver', V(24, 1.32, 6));
    g.spawnPickup('banana', V(-12.9, 1.12, 9.2));
    g.spawnPickup('banana', V(-25.4, 0.98, 7.2));
    g.spawnPickup('pan', V(-26.0, 0.98, 7.2));
    g.spawnPickup('coin', V(-4, 0.05, 17.8));
    g.spawnPickup('camera', V(-9.0, 0.79, 17.5));
    g.spawnPickup('rifle', V(-26.6, 4.05, 21.4));
    // outfits
    K.outfitSpot(g, V(21.4, 1.1, 25.0), 'tech', 'Borrow technician coveralls (locker)', { time: 1.5 });
    K.outfitSpot(g, V(-23, 1.1, 16.8), 'waiter', 'Grab a waiter jacket (garment rack)', { time: 1.2 });
    // hiding spots
    K.hideSpot(g, P_.chest, V(-26.4, 0.8, 13.4), 'Hide body in the catering cooler');
    K.hideSpot(g, null, V(25.8, 0.8, 11), 'Stuff body into the air vent', { sound: 'thud' });
    K.hideSpot(g, null, V(-23.2, 0.6, 21.0), 'Hide body under the water tower', { sound: 'thud' });
    // cameras + fuse box
    const cams = K.securityCameras(g, [
      { x: 3.7, y: 3.2, z: -1.7, yaw: -PI * 0.75, sweep: 0.6, range: 14, name: 'Lounge camera' },
      { x: 2.95, y: 4.0, z: -20.3, yaw: PI * 0.85, sweep: 0.6, range: 12, name: 'Launch pad camera' },
      { x: 13.7, y: 3.2, z: 6.3, yaw: -PI * 0.25, sweep: 0.5, range: 10, name: 'Mission Control camera' },
    ]);
    K.fuseBox(g, 23.5, 1.5, 17.12, 0, cams);
    this._cams = cams;

    // ---------------------------------------------------------------- cast
    const gate = g.addNPC('silverGuard', { role: 'guard', name: 'Elevator Guard', pos: V(1.7, 0, 21.2), yaw: 0, disguise: 'silverGuard', routine: [{ at: 'gate_post', face: 0, action: 'guard', dur: 30 }] });
    K.metalDetector(g, 0, 20.6, gate);
    g.addNPC('silverGuard', { role: 'guard', pos: V(-9, 0, -6), disguise: 'silverGuard', palette: { skin: '#f0c4a2' }, routine: [{ at: 'deck_n1', dur: 5, action: 'radio' }, { at: 'pad_post', dur: 6, action: 'guard', face: PI / 2 }, { at: 'pad_post2', dur: 5, action: 'guard', face: -PI / 2 }, { at: 'heli_look', dur: 5 }, { at: 'deck_n2', dur: 4, action: 'guard', face: PI }] });
    g.addNPC('silverGuard', { role: 'guard', name: 'Mission Control Guard', pos: V(15.0, 0, 10.4), disguise: 'silverGuard', palette: { skin: '#8a5a3c' }, routine: [{ at: 'mc_door', face: PI / 2, action: 'guard', dur: 22 }, { at: 'coffee', dur: 6, action: 'radio' }] });
    g.addNPC('silverGuard', { role: 'guard', pos: V(-14.6, 0, -15.5), disguise: 'silverGuard', palette: { skin: '#e3ae86' }, routine: [{ at: 'spin_post', dur: 6, action: 'guard', face: -PI / 2 }, { at: 'cater_out', dur: 5, action: 'radio' }, { at: 'south_a', dur: 6, action: 'guard', face: PI }] });
    // technicians
    g.addNPC('tech', { role: 'staff', pos: V(7.4, 0, 12.3), disguise: 'tech', routine: [{ at: 'mc_a', face: 0, action: 'type', dur: 30 }] });
    g.addNPC('tech', { role: 'staff', pos: V(11.4, 0, 12.3), disguise: 'tech', palette: { skin: '#a8724c', hair: '#1a1210' }, routine: [{ at: 'mc_b', face: 0, action: 'type', dur: 24 }, { at: 'mc_b', face: 0, action: 'phone', dur: 8 }] });
    g.addNPC('tech', { role: 'staff', name: 'Spin-o-Tron Operator', pos: V(-15.4, 0, -4.6), disguise: 'tech', palette: { hair: '#c56a1f' }, routine: [
      { at: 'spin_op', face: PI, action: 'type', dur: 16, lines: [['self', 'The Spin-o-Tron does two gentle laps. The G-limiter box makes sure of it.'], ['self', 'Without the limiter? Mr. Gazillion becomes a very expensive frisbee.']], range: 8, onHeard: () => g.discover('spin') },
      { at: 'spin_op', face: PI, action: 'type', dur: 12 },
    ] });
    g.addNPC('tech', { role: 'staff', name: 'Tech on a coffee break', pos: V(17.4, 0, 7.2), disguise: 'tech', palette: { skin: '#f3c8a8', hair: '#f2d24b' }, routine: [
      { at: 'coffee', face: PI, action: 'drink', dur: 18, lines: [['self', 'The big switch in Mission Control says REHEARSAL. Do NOT flip it to LAUNCH.'], ['self', 'If anyone did while he\'s sitting in the rocket... the moon gets its owner a little early.']], range: 8, onHeard: () => g.discover('rocket') },
      { at: 'coffee', face: PI, action: 'phone', dur: 10 },
    ] });
    // waiters
    g.addNPC('waiter', { role: 'staff', pos: V(-24, 0, 8.3), disguise: 'waiter', routine: [
      { at: 'cater_a', face: PI, action: 'stir', dur: 16, lines: [['self', 'Mr. Gazillion eats nothing but freeze-dried moon lasagna now. Astronaut food.'], ['self', 'Nobody else may touch the pouches. Imagine if someone added a little... something.']], range: 7, onHeard: () => g.discover('food') },
      { at: 'cater_a', face: PI, action: 'stir', dur: 10 },
    ] });
    g.addNPC('waiter', { role: 'staff', pos: V(-17, 0, 12), disguise: 'waiter', palette: { skin: '#8a5a3c', hair: '#1a1210' }, routine: [{ at: 'cater_out', action: 'carry', dur: 3 }, { at: 'serve_lounge', action: 'carry', dur: 5 }, { at: 'press_1', action: 'carry', dur: 4 }, { at: 'south_a', action: 'carry', dur: 4 }] });
    // guests
    const pals = [{ cloth1: '#7d5cff', hair: '#f2d24b' }, { cloth1: '#e8b54a' }, { cloth1: '#1f8a8a', hair: '#1c1412' }, { cloth1: '#d1497a' }];
    ['guestA', 'ladyA', 'guestB', 'ladyC'].forEach((k, i) => g.addNPC(k, { role: 'guest', pos: L.spots['press_' + (i + 1)].clone(), palette: pals[i], routine: [
      { at: 'press_' + (i + 1), face: PI, action: i % 2 ? 'selfie' : 'talk', dur: 20 + i * 3, lines: i === 0 ? [['self', 'They say he bought the moon with pocket change.'], ['ladyA', 'He bought the SUN too. Returned it. Too hot.']] : undefined, range: 9 },
      { at: i < 2 ? 'lounge_c' : 'south_a', action: 'drink', dur: 14 },
    ] }));
    g.addNPC('guestC', { role: 'guest', pos: V(-11.4, 0, 9), palette: { cloth1: '#2f4c7a' }, routine: [{ at: 'lounge_a', face: -PI / 2, action: 'drink', dur: 25 }, { at: 'lounge_a', faceSpot: 'lounge_b', action: 'talk', dur: 15 }] });
    g.addNPC('ladyB', { role: 'guest', pos: V(-11.4, 0, 11), palette: { cloth1: '#f2c14e', hair: '#e07a3f' }, routine: [{ at: 'lounge_b', face: -PI / 2, action: 'selfie', dur: 15 }, { at: 'lounge_b', faceSpot: 'lounge_a', action: 'talk', dur: 20 }] });
    g.addNPC('guestB', { role: 'worker', name: 'Balloon Bob', pos: V(12.2, 0, 18.6), palette: { cloth1: '#ff4f9a', hair: '#c56a1f' }, routine: [
      { at: 'balloon_bob', face: -PI / 2, action: 'wave', dur: 12, lines: [['self', 'Balloons! Get your launch-day balloons!'], ['self', 'Careful, these helium tanks look EXACTLY like the oxygen tanks for his space suit. Imagine the mix-up!']], range: 8, onHeard: () => g.discover('helium') },
      { at: 'balloon_bob', face: -PI / 2, action: 'shrug', dur: 10 },
    ] });
    g.addNPC('ladyA', { role: 'guest', pos: V(8.6, 0, 19.4), palette: { cloth1: '#28e0c8', hair: '#5a321c' }, routine: [{ at: 'balloon_g', faceSpot: 'balloon_bob', action: 'cheer', dur: 14 }, { at: 'balloon_g', faceSpot: 'balloon_bob', action: 'talk', dur: 12 }] });
    // ---------------------------------------------------------------- Mr. Gazillion
    this._phase = null;
    const T = g.addNPC('gazillion', { role: 'target', pos: V(0, 0.4, -13), yaw: 0, stats: { speed: 1.05 } });
    T.fleeSpot = 'escape'; this._T = T;
    T.setRoutine([
      { at: 'podium', face: 0, action: 'speech', dur: 20, busy: true, lines: [['self', 'Today I, Mr. Gazillion, leave this boring planet... for a better one. Which I bought.'], ['self', 'The moon! Population: ME. No taxes. No neighbours. No poor people.']], range: 18, start: () => { this._phase = 'speech'; this._gather(g); }, end: () => { this._phase = null; } },
      { at: 'spin_seat', action: 'sit', opts: { seatY: 0.52 }, until: (n) => n.taskT >= 16 && !(this._spin && this._spin.fast), busy: true, lines: [['self', 'Astronaut training! I am a natural. Wheee!'], ['self', 'Faster! I did not get rich by going SLOW!']], range: 12, start: () => { this._phase = 'spin'; }, arrive: () => { this._spin = { on: true, theta: 0, omega: 0, free: false }; }, tick: (n, dt) => this._spinTick(g, n, dt), end: () => { this._phase = null; if (this._spin && !this._spin.free) { this._spin.on = false; P_.arm.rotation.y = 0; } } },
      { at: 'helmet_test', face: PI, action: 'thumbsup', dur: 16, busy: true, lines: [['self', 'Helmet test! Can everyone hear my magnificent breathing?'], ['self', 'Smile for the press. Smile, I said! I paid for those smiles.']], range: 12, start: () => { this._phase = 'helmet'; }, arrive: () => { this._helmetOn(g, true); }, end: () => { this._phase = null; this._helmetOn(g, false); } },
      { at: 'vip_seat', face: PI / 2, snap: true, action: 'sitEat', opts: { seatY: 0.58 }, dur: 20, busy: true, lines: [['self', 'Freeze-dried moon lasagna. Tastes like the future. And money.'], ['self', 'Crunchy. Like my enemies.']], range: 10, start: () => { this._phase = 'lunch'; }, arrive: () => { P_.pouch.visible = true; this._lunchT = 0; }, end: () => { this._phase = null; P_.pouch.visible = false; } },
      { at: 'rocket_hatch', face: PI, action: 'wave', dur: 16, busy: true, lines: [['self', 'Rehearsal time! Strap in the most important man in the universe.']], range: 14, start: () => { this._phase = 'board'; }, arrive: () => this._board(g, true), end: () => { this._board(g, false); this._phase = null; } },
    ]);
    g.addCat('moonpie', V(-2.5, 0.48, 11.6)).root.position.y = 0.48;
    // ---------------------------------------------------------------- sabotage
    const st = this._state = { armed: false, launched: false, hasHelium: false, helium: false, floated: false, limiterOff: false, poisoned: false };
    L.addInteract({ pos: V(10.5, 1.2, 18.0), radius: 1.8, label: 'Swipe a helium tank', time: 1.2, illegal: true, sound: 'pickup',
      visible: () => !st.hasHelium, action: () => { st.hasHelium = true; g.step('helium', 0); g.hud.toast('Got a helium tank. It\'s pink. Nobody will notice.', 'good'); } });
    L.addInteract({ pos: V(12.2, 1.2, 3.6), radius: 1.8, label: 'Swap his O2 tank for helium', time: 2, illegal: true, sound: 'squeak',
      visible: () => st.hasHelium && !st.helium, action: () => { st.helium = true; g.step('helium', 1); P_.o2.traverse(o => { if (o.isMesh && o.material.color && o.geometry.type !== 'PlaneGeometry') { o.material = mat('paint', { color: '#ff4f9a', rough: 0.35, metal: 0.3 }); } }); audio.play('fizz'); g.hud.toast('Oxygen? Helium? Same thing, basically.', 'good'); if (this._phase === 'helmet' && this._helmetT !== undefined) this._helmetT = Math.max(this._helmetT, 1); } });
    L.addInteract({ pos: V(-27.3, 1.1, -4.0), radius: 1.7, need: ['wrench'], label: 'Remove the G-limiter', time: 2.4, illegal: true, sound: 'grind',
      visible: () => !st.limiterOff, action: () => { st.limiterOff = true; g.step('spin', 1); P_.govLed.material = mat('bulb', { color: '#ff3030' }); P_.govSign.visible = false; audio.play('spark'); g.particles.sparks(V(-27.3, 1.1, -4.0), 16); g.hud.toast('G-limiter removed. Recommended max speed: yes.', 'good'); } });
    L.addInteract({ pos: V(-22.9, 1.2, 7.2), radius: 1.7, need: ['poison'], label: 'Season the moon lasagna', time: 2, illegal: true, sound: 'pour',
      visible: () => !st.poisoned, action: (p) => { st.poisoned = true; p.take('poison'); g.step('food', 2); audio.play('bubble'); g.particles.bubbles(V(-22.9, 1.3, 7.2), 10); g.hud.toast('One small sprinkle for man...', 'good'); } });
    L.addInteract({ pos: V(6.2, 1.3, 8.3), radius: 1.6, label: () => 'Flip REHEARSAL → LAUNCH', time: 1.0, illegal: true, sound: 'click',
      visible: () => !st.armed, action: () => this._arm(g) });
    g.hud.marker(V(-27.3, 1.8, -4.0), '🌀', 'tool'); g.hud.marker(V(-22.9, 1.6, 7.2), '🍝', 'tool'); g.hud.marker(V(6.2, 1.9, 8.3), '🚀', 'tool'); g.hud.marker(V(10.5, 2.0, 18.0), '🎈', 'tool'); g.hud.marker(V(12.2, 2.4, 3.6), '👨‍🚀', 'tool');
    const origGive = g.player.give.bind(g.player);
    g.player.give = (k, n) => { const r = origGive(k, n); if (k === 'wrench') g.step('spin', 0); if (k === 'poison') g.step('food', 0); return r; };
    // ---------------------------------------------------------------- random events
    K.randomEvents(g, [
      { name: 'Random event: GZLN stock just hit a gazillion!', run: (g) => { audio.play('cash'); g.particles.coins(V(0, 6, -8), 60); for (const n of g.npcs) if (n.role === 'guest' && !n.isDown && n.state === 'routine') { n.doNow({ action: 'cheer', dur: 8 }); n.bark(pick(['We\'re RICH!', 'Buy! BUY!', 'I own 0.0001%!']), 5); } const T = this._T; if (T && !T.isDown) T.bark('Obviously.', 3); } },
      { name: 'Random event: Pigeon attack!', run: (g) => { const gd = g.npcs.find(n => n.role === 'guard' && !n.isDown && n.state === 'routine' && n.name !== 'Elevator Guard'); if (!gd) return; audio.play('pigeon'); audio.play('flap'); gd.bark('Shoo! SHOO! Not the uniform!', 3); const to = L.randomWalkable(gd.pos.x, gd.pos.z, 7); gd.doNow({ at: to || gd.pos.clone().add(V(4, 0, 0)), speed: 3.5, action: 'chase', dur: 8, start: (n) => { n.ignore = true; }, end: (n) => { n.ignore = false; } }); } },
      { name: 'Random event: Drone light show!', run: (g) => { for (let i = 0; i < 10; i++) g.after(i * 0.5, () => { const p = V((Math.random() - 0.5) * 50, 24 + Math.random() * 12, -35 - Math.random() * 20); g.particles.sparks(p, 30, ['#e8b54a', '#28e0c8', '#ff4f9a', '#ffffff']); }); for (const n of g.npcs) if (!n.isDown && n.state === 'routine' && n.role !== 'target') { n.doNow({ action: 'point', face: PI, dur: 8 }); n.ignore = true; g.after(8, () => { n.ignore = false; }); } g.hud.toast('Everyone is watching the drones...', 'info'); } },
      { name: 'Random event: Helicopter fly-by!', run: (g) => { const h = this._parts.heli, y0 = h.position.y; this._rotor = 30; audio.play('engine'); let t = 0; g.fx.push((dt) => { t += dt; h.position.y = y0 + Math.min(1, t / 3) * 7 * (t < 9 ? 1 : Math.max(0, 1 - (t - 9) / 3)); h.rotation.y += dt * (t < 9 ? 0.3 : 0); if (t > 12) { h.position.y = y0; this._rotor = 0; return true; } }); for (const n of g.npcs) if (n.role === 'guard' && !n.isDown && n.state === 'routine') { n.doNow({ action: 'point', face: PI * 0.75, dur: 7 }); } } },
      { name: 'Random event: Power flicker!', run: (g) => { const cams = this._cams; if (!cams || !cams.powered) return; cams.powered = false; audio.play('powerdown'); g.hud.toast('📹 Cameras flickered off for a moment!', 'good'); g.after(12, () => { cams.powered = true; audio.play('beep'); }); } },
      { name: 'Random event: Free gold-plated selfie sticks!', run: (g) => { audio.play('shutter'); for (const n of g.npcs) if (n.role === 'guest' && !n.isDown && n.state === 'routine') { n.doNow({ action: 'selfie', dur: 12 }); n.bark(pick(['#LaunchDay!', 'Is it real gold?', 'Get the rocket in!']), 5); } } },
    ]);
    g.after(1.5, () => T.say('Hurry up, everyone! The moon won\'t own itself! Wait. It does. I own it.', { range: 99, subtitle: false }));
  },

  _gather(g) {
    let i = 0;
    for (const n of g.npcs) {
      if (n.role !== 'guest' || n.isDown || n.state !== 'routine' || n.name === 'Balloon Bob') continue;
      if (i < 6) { const s = 'press_' + (i++); n.doNow({ at: s, face: PI, action: pick(['clap', 'cheer', 'selfie']), dur: 18, busy: true }); }
    }
  },
  _helmetOn(g, on) {
    const T = this._T;
    if (on) {
      if (!this._bowl) this._bowl = fishbowl();
      T.char.headFrame.add(this._bowl); this._helmetT = 0;
      audio.play('click');
    } else if (this._bowl && !this._state.floated) this._bowl.removeFromParent();
  },
  _board(g, entering) {
    const T = this._T, P_ = this._parts;
    if (T.isDown || this._state.launched) return;
    P_.hinge.rotation.y = -1.7; audio.play('door');
    if (entering) {
      g.after(0.7, () => { if (this._state.launched || T.isDown || this._phase !== 'board') return; T.root.visible = false; T.pos.set(RK.x, RK.y, RK.z); P_.hinge.rotation.y = 0; this._inside = true; audio.play('door', { vol: 0.6 }); if (this._state.armed) g.after(0.8, () => this._launch(g)); });
    } else {
      if (this._inside) T.pos.copy(g.level.spots.rocket_hatch); this._inside = false; T.root.visible = true;
      g.after(0.8, () => { if (!this._state.launched) P_.hinge.rotation.y = 0; });
    }
  },
  _arm(g) {
    const st = this._state, P_ = this._parts;
    if (st.armed) return; st.armed = true;
    g.step('rocket', 2);
    P_.flip.rotation.x = 0.5; P_.cover.visible = false; P_.modeA.visible = false; P_.modeB.visible = true; P_.tminus.visible = false; P_.tminus2.visible = true;
    audio.play('alarm', { vol: 0.4 }); audio.play('click');
    if (this._inside && this._phase === 'board') this._launch(g);
    else g.hud.toast('LAUNCH MODE ARMED. His next "rehearsal" will be very real.', 'good');
  },
  _launch(g) {
    const T = this._T, st = this._state, P_ = this._parts;
    if (st.launched || T.isDown) return; st.launched = true;
    T.setState('scripted'); T.script = null; T.ignore = true;
    g.hud.toast('🚀 Launch sequence initiated!', 'info', 2.5);
    const voice = ['3...', '2...', '1...'];
    voice.forEach((v, i) => g.after(i * 0.9, () => { g.hud.toast('T-minus ' + v, 'info', 0.8); audio.play('beep'); }));
    g.after(0.3, () => { const s = T.say('Wait, this doesn\'t feel like a rehearsal— LARS?! Who\'s Lars? STOP THE—', { range: 40 }); void s; });
    g.after(2.8, () => {
      if (T.isDown) return;
      audio.play('rocket'); audio.play('boom'); audio.play('whoosh', { delay: 0.3 });
      P_.flame.visible = true; P_.rkBox.enabled = false;
      g.renderer.grade.uFlash.value = 0.35; g.renderer.grade.uFlashCol.value.set(1, 0.7, 0.35);
      g.noise(V(0, 1, -21), 40, 'crash');
      T.pos.set(RK.x, RK.y + 5, RK.z);
      T.root.visible = false;
      let t = 0, v = 0;
      g.fx.push((dt) => {
        t += dt; v += (t < 1 ? 6 : 22) * dt;
        if (t > 1.1 && !T.dead) { T.killcamDist = 16; T.killcamAng = -0.35; T.kill('rocket', null, { noRagdoll: true }); } // wide, clear of the gantry
        P_.rk.position.y += v * dt; P_.rk.rotation.z = Math.sin(t * 7) * 0.04 * Math.min(1, t);
        P_.flame.scale.set(1 + Math.sin(t * 40) * 0.1, 1 + Math.sin(t * 33) * 0.2 + t * 0.15, 1 + Math.sin(t * 40) * 0.1);
        T.pos.set(P_.rk.position.x, P_.rk.position.y + 5, P_.rk.position.z);
        if (t < 3) { g.particles.smoke(V(RK.x + (Math.random() - 0.5) * 3, 0.8, RK.z + (Math.random() - 0.5) * 3), 2, '#d8d4cc'); if (Math.random() < 0.5) g.particles.sparks(V(P_.rk.position.x, P_.rk.position.y - 1, P_.rk.position.z), 6, ['#ffd23f', '#ff7a3d', '#ffffff']); }
        if (t > 9 && !this._burst) {
          this._burst = true; const p = P_.rk.position.clone().add(V(0, 8, 0));
          g.particles.confetti(p, 120); g.particles.sparks(p, 80, ['#e8b54a', '#ffffff', '#ff4f9a']); audio.play('boom', { vol: 0.5 });
          g.hud.toast('Mr. Gazillion has left the planet. Permanently.', 'good', 3);
        }
        if (t > 12) { P_.rk.visible = false; return true; }
      });
    });
  },
  _spinTick(g, n, dt) {
    const sp = this._spin, st = this._state, P_ = this._parts;
    if (!sp || !sp.on || sp.free) return;
    const t = n.taskT, D = 16;
    if (!st.limiterOff || t < 2.2) {
      const f = Math.min(1, t / D);
      const th = 4 * PI * (f - Math.sin(2 * PI * f) / (2 * PI));
      sp.omega = (th - sp.theta) / Math.max(1e-4, dt); sp.theta = th;
    } else {
      if (!sp.warned) { sp.warned = true; sp.fast = true; n.say('Hm? Faster?! Not THAT much faster— WHAAA!', { range: 20 }); audio.play('engine'); audio.play('alarm', { vol: 0.3 }); }
      const prev = ((sp.theta % (2 * PI)) + 2 * PI) % (2 * PI);
      sp.omega = Math.min(11, Math.max(sp.omega, 1) + 4.5 * dt);
      sp.theta += sp.omega * dt;
      const now = ((sp.theta % (2 * PI)) + 2 * PI) % (2 * PI);
      const rel = 1.5 * PI;
      if (sp.omega > 8 && prev < rel && now >= rel && !n.dead) {
        sp.free = true; g.step('spin', 2);
        this._seat(n, sp.theta);
        n.say('WHEEEEEEEEE—', { range: 30 });
        audio.play('whoosh'); audio.play('boing', { delay: 0.1 });
        g.noise(V(CF.x, 1, CF.z), 22, 'crash');
        n.kill('spin', V(10.5, 5, 0.3), { spin: 5 });
        // the arm keeps whirling, then winds down
        g.fx.push((dt2) => { sp.omega = Math.max(0, sp.omega - 1.8 * dt2); sp.theta += sp.omega * dt2; P_.arm.rotation.y = sp.theta; return sp.omega <= 0; });
        return;
      }
    }
    P_.arm.rotation.y = sp.theta;
    this._seat(n, sp.theta);
  },
  _seat(n, th) {
    n.pos.set(CF.x + Math.cos(th) * ARM, 0, CF.z - Math.sin(th) * ARM);
    n.yaw = Math.atan2(-Math.sin(th), -Math.cos(th));
  },
  _float(g) {
    const T = this._T, st = this._state;
    if (st.floated || T.isDown) return; st.floated = true;
    g.step('helium', 2);
    T.say('Why does my voice sound like thiiiiis?!', { range: 25 });
    audio.play('kazoo'); audio.play('boing', { delay: 0.4 }); audio.play('fizz');
    T.stopMove(); T.setState('scripted'); T.script = null; T.char.play('cower');
    let t = 0, killed = false;
    const base = T.pos.clone();
    g.fx.push((dt) => {
      t += dt;
      const inf = Math.min(1, t / 1.6);
      T.root.scale.set(1 + inf * 0.75, 1 + inf * 0.18, 1 + inf * 0.75);
      if (t > 1.6) {
        const u = t - 1.6;
        if (!killed && u > 1.3) { killed = true; T.killcamDist = 4.5; T.kill('helium', null, { noRagdoll: true }); T.char.play('wave'); g.noise(T.pos.clone(), 18, 'crash'); }
        T.pos.set(base.x + Math.sin(u * 1.3) * 0.8 + u * 0.4, base.y + u * u * 0.3 + u * 1.6, base.z - u * 0.3);
        T.root.rotation.z = Math.sin(u * 1.7) * 0.25;
        if (Math.random() < 0.1) g.particles.bubbles(T.headPos(), 1);
      }
      if (t > 40) { T.root.visible = false; return true; }
    });
  },

  _update(dt, g, M) {
    const T = this._T, st = this._state, p = g.player, P_ = this._parts;
    if (!T) return;
    if (p.pos.x > 4 && p.pos.x < 14 && p.pos.z > 6 && p.pos.z < 14) g.step('rocket', 1);
    if (p.pos.x > -28 && p.pos.x < -18 && p.pos.z > 6 && p.pos.z < 15) g.step('food', 1);
    // helmet test
    if (this._phase === 'helmet' && !T.isDown && this._helmetT !== undefined && T.task && T.taskPhase === 1) {
      this._helmetT += dt;
      if (st.helium && this._helmetT > 3.5) this._float(g);
    }
    // lunch
    if (this._phase === 'lunch' && !T.isDown && T.task && T.taskPhase === 1) {
      this._lunchT = (this._lunchT || 0) + dt;
      if (st.poisoned && this._lunchT > 7) {
        st.poisoned = false;
        T.char.setExpression('sad', 99); T.say('This lasagna tastes... freeze-dried and deep-fried and... ugh.', { range: 15 });
        audio.play('gulp'); audio.play('hiccup', { delay: 0.8 });
        g.after(2.2, () => { if (!T.isDown) { T.char.stop(); T.kill('food', V(-1.2, 0.5, 0), { spin: 0.4 }); g.particles.bubbles(T.headPos(), 20); } });
      }
    }
    void P_;
  },
};
