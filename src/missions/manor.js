// CONTRACT 1 — Goldbottom Manor: sunny garden party at a gilded country mansion.
import * as THREE from 'three';
import { Level } from '../world/level.js';
import * as P from '../world/props.js';
import { mat } from '../world/materials.js';
import { hills, waterMaterial } from '../world/env.js';
import { Character } from '../game/character.js';
import { audio } from '../engine/audio.js';
import { pick } from '../game/npc.js';
import * as K from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ACC = {
  chandelier: { id: 'manor_chandelier', name: 'Chandelier Surprise' },
  statue: { id: 'manor_statue', name: 'Crushed by His Own Ego' },
  soup: { id: 'manor_soup', name: 'Souper Poisoned' },
  rocket: { id: 'manor_rocket', name: 'Champagne Supernova' },
  massage: { id: 'manor_massage', name: 'Shiatsu Overdrive' },
  pool: { id: 'manor_pool', name: 'Sink or Swim' },
  slip: { id: 'manor_slip', name: 'Banana Republic' },
};

const PI = Math.PI;

export default {
  id: 'manor', env: 'day', music: 'mission', name: 'Goldbottom Manor',
  oopsies: Object.values(ACC),
  intro: 'Sir Reginald Goldbottom is celebrating himself. Again. Make sure it\'s his last party, and make it look like an accident.',
  build(g) {
    const L = new Level({ x0: -42, z0: -40, x1: 42, z1: 50 });
    g.level = L;
    const S = (n, x, z, y = 0) => { L.spots[n] = V(x, y, z); return L.spots[n]; };

    // ================================================================ terrain
    const POOLH = [{ x0: -7, z0: -28, x1: 7, z1: -19 }];
    K.ground(g, -120, -120, 120, 120, 'grass', 5, -0.01, 0.95, POOLH);
    K.ground(g, -42, 40.5, 42, 50, 'concrete', 3, 0.0);
    K.ground(g, -5.5, 14, 5.5, 40.5, 'gravel', 3, 0.004);
    K.ground(g, -9, 18, 9, 31, 'gravel', 3, 0.003);
    K.ground(g, -18.5, -15, 18.5, -10, 'tiles', 2, 0.004);
    K.ground(g, -9, -30, 9, -15, 'tiles', 2, 0.003, 0.95, POOLH);
    K.ground(g, -5.5, 14, 5.5, 17.5, 'marble', 2.5, 0.006);
    L.root.add(hills('#86ad6c', 210, 4, 26)); L.root.add(hills('#6e9a5e', 150, 9, 14));

    // street + van (exit)
    for (let x = -40; x < 42; x += 6) L.static.add(P.M(P.rbox(3, 0.02, 0.18, 0.005), mat('paint', { color: '#f4f1ea' }), x, 0.012, 45.5, { cast: false }));
    const van = L.solid(P.van(), -10, 44.6, 2.1, 4.7, 2.2, { ry: PI / 2 });
    void van;
    g.M_exit = V(-10, 0, 42.4);

    // boundary hedges
    K.hedgeLine(g, -38, 40, -3.6, 40, 1.8, 1.0); K.hedgeLine(g, 3.6, 40, 38, 40, 1.8, 1.0);
    K.hedgeLine(g, -38, -36, 38, -36, 1.8, 1.0);
    K.hedgeLine(g, -38, -36, -38, 40, 1.8, 1.0); K.hedgeLine(g, 38, -36, 38, 40, 1.8, 1.0);
    for (const x of [-3.6, 3.6]) {
      L.solid(P.column(2.6, 0.32, 'white', 'gold'), x, 40, 0.9, 0.9, 2.6);
      const lamp = P.sconce(); lamp.position.set(x, 2.75, 40); L.static.add(lamp);
    }
    // open gold gates
    for (const s of [-1, 1]) { const gate = P.rail(3, 2.0, { spacing: 0.15 }); gate.position.set(s * 3.4, 0, 39.2); gate.rotation.y = s * 1.2; L.static.add(gate); }
    const sign = P.sign('GOLDBOTTOM MANOR', 2.6, 0.45, '#1d3b2a', '#f2c14e'); sign.position.set(6, 1.6, 40.6); L.static.add(sign);

    // checkpoint hedge row (forces the detector unless you sneak around)
    K.hedgeLine(g, -38, 33, -1.0, 33, 1.5, 0.9); K.hedgeLine(g, 1.0, 33, 29, 33, 1.5, 0.9); K.hedgeLine(g, 31.2, 33, 38, 33, 1.5, 0.9);
    // sneaky crates by the west hedge
    L.solid(P.crate(0.8), -30, 34.1, 0.8, 0.8, 0.8, { walk: true });
    L.solid(P.crate(0.8), -31, 34.2, 0.8, 0.8, 0.8, { walk: true });
    L.zone('service', 28.6, 31, 31.6, 35, { allowed: ['gardener', 'waiter', 'chef', 'guard'], label: 'Service entrance' });

    // ================================================================ courtyard
    L.solid(P.fountain(), 0, 24.5, 4.1, 4.1, 0.6);
    for (const [x, z] of [[-6, 20], [6, 20], [-6, 29], [6, 29], [-4.5, 16], [4.5, 16]]) L.solid(P.topiary(), x, z, 0.7, 0.7, 2.2);
    for (const [x, z] of [[-10, 22], [10, 22], [-10, 30], [10, 30]]) { const lp = P.lamp({ base: 'black', shade: '#fff1c8' }); lp.scale.setScalar(2.6); L.solid(lp, x, z, 0.4, 0.4, 2.6); }
    for (const [x, z, r] of [[-14, 25, PI / 2], [14, 25, -PI / 2]]) L.solid(P.sculptProp('sofa', { cloth1: '#f4f1ea', cloth2: '#e2b23c', gold: '#e7b448' }), x, z, 2.0, 0.9, 0.8, { ry: r });
    for (let i = 0; i < 10; i++) { const t = P.tree(4 + (i % 3), ['#5a9e4b', '#4f8f45', '#6aa851'][i % 3]); L.solid(t, (i % 2 ? 1 : -1) * (24 + (i % 4) * 3), 18 + Math.floor(i / 2) * 4, 0.6, 0.6, 3); }
    K.ground(g, -36, 34, -20, 39, 'grass', 3, 0.002);

    // ================================================================ mansion shell
    const H = 3.6, facade = mat('paint', { color: '#f3e6cf', rough: 0.85 });
    const W = { h: H, t: 0.25, mat: facade, trim: 'white' };
    const win = (at) => ({ at, w: 1.6, h: 2.7, kind: 'window', sill: 0.9 });
    L.wall('x', 14, -18, 18, { ...W, doors: [{ at: 0, w: 2.6, h: 2.9 }, win(-14), win(-10), win(10), win(14)] });
    L.wall('x', -10, -18, 18, { ...W, doors: [{ at: -4, w: 1.4 }, { at: 12, w: 1.4 }, win(-15), win(1)] });
    L.wall('z', -18, -10, 14, { ...W, doors: [win(-5), win(5), win(10)] });
    L.wall('z', 18, -10, 14, { ...W, doors: [win(-5), win(10)] });
    for (const at of [-14, -10, 10, 14]) K.windowGlass(g, 'x', 14, at, 1.6);
    for (const at of [-15, 1]) K.windowGlass(g, 'x', -10, at, 1.6);
    for (const at of [-5, 5, 10]) K.windowGlass(g, 'z', -18, at, 1.6);
    for (const at of [-5, 10]) K.windowGlass(g, 'z', 18, at, 1.6);
    const IW = { h: H, t: 0.2, color: '#efe6d6' };
    L.wall('x', 1, -18, 18, { ...IW, doors: [{ at: 0, w: 1.4 }, { at: 12, w: 1.6 }] });
    L.wall('z', -6, 1, 14, { ...IW, doors: [{ at: 7.5, w: 2.6, h: 2.9 }] });
    L.wall('z', 6, 1, 14, { ...IW, doors: [{ at: 7.5, w: 2.6, h: 2.9 }] });
    L.wall('z', -10, -10, 1, { ...IW, doors: [{ at: -5, w: 1.3 }] });
    L.wall('z', 6, -10, 1, { ...IW, doors: [{ at: -4, w: 1.3 }] });
    // room finishes
    L.room(-6, 1, 6, 14, { h: H, floor: 'marble', floorScale: 2.5, wallTex: 'wallpaper', wainscot: '#efe4cf', coffer: true, trim: 'gold' });
    L.room(-18, 1, -6, 14, { h: H, floor: 'parquet', floorScale: 2, wallTex: 'wallpaperGreen', wainscot: '#6b4228', trim: 'white' });
    L.room(6, 1, 18, 14, { h: H, floor: 'parquet', floorScale: 2, wall: '#8e2d3a', wainscot: '#5a3622', trim: 'gold' });
    L.room(-18, -10, -10, 1, { h: H, floor: 'concrete', floorScale: 3, wall: '#c7d2d8', crown: false });
    L.room(-10, -10, 6, 1, { h: H, floor: 'concrete', floorScale: 3, wall: '#e4e8e2', wainscot: '#7d8d96', trim: 'white' });
    L.room(6, -10, 18, 1, { h: H, floor: 'checker', floorScale: 1.2, wall: '#f2e6cf', wainscot: '#8fd1bd', wainH: 1.1, trim: 'white', crown: false });
    L.roof(-18, -10, 18, 14, H, { slope: 3.8, roofColor: '#2f5d6b' });
    // facade details: pilasters + plinth + portico
    for (const x of [-18, -6, 6, 18]) L.static.add(P.M(P.rbox(0.5, H, 0.15, 0.03), mat('white'), x, H / 2, 14.18));
    L.static.add(P.M(P.rbox(36.6, 0.4, 0.35, 0.05), mat('paint', { color: '#d9ccb4' }), 0, 0.2, 14.1, { cast: false }));
    L.static.add(P.M(P.rbox(36.6, 0.4, 0.35, 0.05), mat('paint', { color: '#d9ccb4' }), 0, 0.2, -10.1, { cast: false }));
    for (const x of [-4.4, -2, 2, 4.4]) L.solid(P.column(H, 0.24, 'white', 'gold'), x, 16.9, 0.6, 0.6, H);
    L.static.add(P.M(P.rbox(10.5, 0.4, 3.6, 0.06), mat('white'), 0, H + 0.2, 15.9, { cast: false }));
    const ped = new THREE.Shape(); ped.moveTo(-5.4, 0); ped.lineTo(5.4, 0); ped.lineTo(0, 1.6); ped.lineTo(-5.4, 0);
    const pedG = new THREE.ExtrudeGeometry(ped, { depth: 0.4, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 });
    L.static.add(P.M(pedG, mat('white'), 0, H + 0.4, 17.3, { cast: false }));
    const crest = P.sign('G', 0.6, 0.6, '#2f5d6b', '#f2c14e'); crest.position.set(0, H + 0.95, 17.75); L.static.add(crest);
    for (const s of [-1, 1]) { const d = P.M(P.rbox(1.25, 2.85, 0.08, 0.03), mat('darkwood'), s * 1.9, 1.43, 14.6, { ry: s * -1.0 }); L.static.add(d); }
    // back terrace awning lights
    for (const x of [-12, -4, 4, 12]) { const l = P.sconce(); l.position.set(x, 2.6, -10.2); l.rotation.y = PI; L.static.add(l); }

    // ================================================================ LOBBY
    L.zone('lobby', -6, 1, 6, 14, { label: 'Grand Hall' });
    { const _o = P.rug(5, 7, 'rug'); _o.position.set(0, 0.012, 9); L.static.add(_o); }
    // golden self-statue (sculpted target, frozen in a heroic pose)
    const statueG = new THREE.Group(); statueG.position.set(0, 0, 3.6); L.dynamic.add(statueG);
    const pivot = new THREE.Group(); pivot.position.set(0, 0, 0.75); statueG.add(pivot);
    const plinth = P.statueBase(1.0, 0.65); plinth.position.set(0, 0, -0.75); pivot.add(plinth);
    const statue = new Character('goldbottom', { statue: true });
    statue.statueAnim = true; statue.play('speech'); for (let i = 0; i < 40; i++) statue.update(0.05); statue.statueAnim = false;
    statue.root.scale.setScalar(1.45); statue.root.position.set(0, 1.0, -0.75); pivot.add(statue.root);
    const statueBox = L.addBox(-0.85, 0, 2.85, 0.85, 3.4, 4.35);
    const plaque = P.sign('MY GREATEST ACHIEVEMENT: ME', 1.2, 0.2, '#2a1d12', '#f2c14e'); plaque.position.set(0, 0.55, 4.37); L.static.add(plaque);
    S('statue_admire', 0, 6.3);
    { const _o = P.chandelier(1.1); _o.position.set(0, 2.25, 9.5); L.static.add(_o); }
    for (const [x, z] of [[-4.6, 12.5], [4.6, 12.5], [-4.6, 2.5], [4.6, 2.5]]) L.solid(P.plant(1.3), x, z, 0.6, 0.6, 1.4);
    for (const x of [-5.6, 5.6]) for (const z of [4.5, 11]) { const sc = P.sconce(); sc.position.set(x, 2.3, z); sc.rotation.y = x < 0 ? PI / 2 : -PI / 2; L.static.add(sc); }
    const portrait = P.painting(1.3, 1.6, g.portraitTexture ? g.portraitTexture('goldbottom') : null); portrait.position.set(0, 2.2, 1.14); L.static.add(portrait);
    L.solid(P.sculptProp('sofa', { cloth1: '#7a1f33', cloth2: '#e2b23c', gold: '#e7b448' }), -4.3, 8.5, 0.9, 2.0, 0.8, { ry: PI / 2 });
    L.solid(P.sculptProp('sofa', { cloth1: '#7a1f33', cloth2: '#e2b23c', gold: '#e7b448' }), 4.3, 8.5, 0.9, 2.0, 0.8, { ry: -PI / 2 });
    L.solid(P.rope(2.2), 0, 5.1, 2.4, 0.2, 0, {});

    // ================================================================ LOUNGE (massage chair)
    L.zone('lounge', -18, 1, -6, 14, { label: 'Lounge' });
    { const _o = P.rug(6, 5, 'carpet'); _o.position.set(-12, 0.012, 7.5); L.static.add(_o); }
    const fire = P.fireplace(); L.solid(fire, -12, 13.6, 2.3, 0.6, 1.4, { ry: PI });
    L.onUpdate((dt) => { fire.userData.fire.scale.y = 1 + Math.sin(g.time * 13) * 0.1 + Math.sin(g.time * 7.3) * 0.08; fire.userData.light.intensity = 2.2 + Math.sin(g.time * 11) * 0.4; if (Math.random() < dt * 4) g.particles.emit({ pos: [-12 + (Math.random() - 0.5) * 0.4, 0.55, 13.3], n: 1, tile: 1, colors: ['#ffb347', '#ff7a2a'], size: 0.05, speed: 0.6, dir: [0, 1, 0], spread: 0.3, life: 0.9, gravity: -1 }); });
    const chair = P.sculptProp('massage', { cloth1: '#3a2a50', cloth2: '#e2b23c', dark: '#1d1b22' });
    chair.scale.setScalar(1.15);
    L.solid(chair, -16.9, 9, 0.9, 0.9, 1.0, { ry: PI / 2, dynamic: true });
    const chairPanel = P.M(P.rbox(0.12, 0.2, 0.06, 0.02), mat('paint', { color: '#222' }), -16.55, 0.75, 8.4, { cast: false }); L.dynamic.add(chairPanel);
    const panelLed = P.M(new THREE.SphereGeometry(0.02, 8, 6), mat('bulb', { color: '#40ff70' }), -16.55, 0.82, 8.36, { cast: false }); L.dynamic.add(panelLed);
    S('massage_seat', -16.75, 9);
    L.solid(P.sculptProp('sofa', { cloth1: '#2f6b5a', cloth2: '#f4f1ea' }), -12, 4.2, 2.0, 0.9, 0.8, {});
    L.solid(P.sculptProp('armchair', { cloth1: '#2f6b5a', cloth2: '#f4f1ea' }), -9, 7.5, 0.9, 0.9, 0.9, { ry: -PI / 2 });
    L.solid(P.table(1.2, 0.7, 0.45, 'darkwood'), -12, 7.3, 1.2, 0.7, 0.45);
    L.solid(P.piano(), -8.2, 11.6, 1.6, 2.2, 1.0, { ry: PI * 0.85 });
    L.solid(P.shelf(2.4, 2.6, 0.45, 'darkwood', { seed: 4 }), -17.65, 3.5, 0.45, 2.4, 2.6, { ry: PI / 2 });
    L.solid(P.plant(1.2), -16.9, 12.9, 0.6, 0.6, 1.3);
    const tvm = P.tv(1.6); tvm.position.set(-17.82, 1.7, 9); tvm.rotation.y = PI / 2; L.static.add(tvm);

    // ================================================================ DINING (chandelier)
    L.zone('dining', 6, 1, 18, 14, { label: 'Dining Hall' });
    { const _o = P.rug(9, 3.6, 'rug'); _o.position.set(12, 0.012, 7.5); L.static.add(_o); }
    L.solid(P.table(7, 1.5, 0.78, 'darkwood', { cloth: true, legs: 'darkwood' }), 11.8, 7.5, 7.1, 1.6, 0.8);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const ch = P.chair('#7a1f33'); ch.position.set(9.2 + i * 1.05, 0, 7.5 + s * 1.15); ch.rotation.y = s > 0 ? PI : 0; L.static.add(ch); }
    const headChair = P.chair('#e2b23c', { trim: 'gold' }); headChair.scale.setScalar(1.2); L.solid(headChair, 16.1, 7.5, 0.6, 0.6, 0.5, { ry: -PI / 2 });
    S('dining_seat', 16.05, 7.5);
    for (let i = 0; i < 5; i++) { const c = P.bottle(['#e8d6a0', '#7a1f33', '#2b6b3a'][i % 3]); c.position.set(9.5 + i * 1.3, 0.8, 7.5 + (i % 2 ? 0.3 : -0.3)); L.static.add(c); }
    const soupBowl = new THREE.Group(); soupBowl.add(P.M(new THREE.LatheGeometry([0, 0.1, 0.12, 0.13].map((r, i) => new THREE.Vector2(r, i * 0.025)), 16), mat('ceramic'), 0, 0, 0));
    const soupTop = P.M(new THREE.CircleGeometry(0.115, 16), mat('paint', { color: '#e8a040', rough: 0.2 }), 0, 0.06, 0, { rx: -PI / 2, cast: false }); soupBowl.add(soupTop);
    soupBowl.position.set(15.35, 0.81, 7.5); soupBowl.visible = false; L.dynamic.add(soupBowl);
    // the chandelier over Sir Reginald's seat
    const chand = P.chandelier(1.0); const chandY = 2.35; chand.position.set(15.6, chandY, 7.5); L.dynamic.add(chand);
    const winch = new THREE.Group(); winch.position.set(17.8, 1.3, 3.2); winch.rotation.y = -PI / 2; L.dynamic.add(winch);
    winch.add(P.M(P.rbox(0.5, 0.6, 0.06, 0.02), mat('darkwood'), 0, 0, 0));
    const wheel = new THREE.Group(); wheel.position.z = 0.12; winch.add(wheel);
    wheel.add(P.M(new THREE.TorusGeometry(0.17, 0.025, 8, 24), mat('brass'), 0, 0, 0));
    for (let i = 0; i < 4; i++) wheel.add(P.M(P.rbox(0.33, 0.025, 0.025, 0.01), mat('brass'), 0, 0, 0, { rz: i * PI / 4 }));
    wheel.add(P.M(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), mat('red'), 0.17, 0, 0.07, { rx: PI / 2 }));
    const winchRope = P.M(new THREE.CylinderGeometry(0.012, 0.012, 2.2, 6), mat('paint', { color: '#c9a274' }), 17.75, 2.5, 3.2); L.dynamic.add(winchRope);
    for (const z of [3, 12]) { const sb = P.counter(2.0, 0.5, 0.9, 'darkwood', 'darkwood'); sb.position.set(17.5, 0, z); sb.rotation.y = -PI / 2; L.static.add(sb); L.addBox(17.2, 0, z - 1, 17.8, 0.9, z + 1); }
    for (const z of [4.5, 10.5]) { const pa = P.painting(1.2, 0.9, null); pa.position.set(6.13, 2.1, z); pa.rotation.y = PI / 2; L.static.add(pa); }
    for (const x of [8, 16]) L.solid(P.plant(1.1), x, 13.2, 0.6, 0.6, 1.2);

    // ================================================================ KITCHEN (soup)
    L.zone('kitchen', 6, -10, 18, 1, { allowed: ['chef', 'waiter'], label: 'Kitchen (staff only)' });
    for (const [x, w] of [[8.2, 1.2], [9.5, 1.2]]) { const st = P.stove(w); L.solid(st, x + 0.6, -9.4, w, 0.7, 0.95); }
    L.solid(P.counter(3, 0.7, 0.92, 'mint', 'steel'), 13.5, -9.4, 3, 0.7, 0.95);
    L.solid(P.counter(3.2, 1.2, 0.92, 'mint', 'lightwood'), 12.5, -5, 3.2, 1.2, 0.95);
    L.solid(P.fridge(), 17.4, -1.4, 0.7, 0.85, 2.0, { ry: -PI / 2 });
    L.solid(P.shelf(2, 2, 0.4, 'lightwood', { kind: 'jars', seed: 9 }), 17.6, -6, 0.4, 2, 2, { ry: -PI / 2 });
    const soupPot = P.pot(0.2, 0.26, '#c9ced6', '#e8a040'); soupPot.position.set(9.4, 0.95, -9.3); L.dynamic.add(soupPot);
    S('chef_stove', 9.4, -8.55);
    const kp = P.pendantLamp('#c94b3a'); kp.position.set(12.5, 2.6, -5); L.static.add(kp);
    // swing doors
    const swingL = P.M(P.rbox(0.78, 1.6, 0.05, 0.02), mat('paint', { color: '#f4f1ea' }), 0, 0, 0); const swingR = swingL.clone();
    const hingeL = new THREE.Group(); hingeL.position.set(11.2, 1.1, 1); hingeL.add(swingL); swingL.position.x = 0.4; L.dynamic.add(hingeL);
    const hingeR = new THREE.Group(); hingeR.position.set(12.8, 1.1, 1); hingeR.add(swingR); swingR.position.x = -0.4; L.dynamic.add(hingeR);
    L.onUpdate((dt) => {
      let near = g.player.pos.distanceTo(V(12, g.player.pos.y, 1)) < 1.4 ? 1 : 0;
      for (const n of g.npcs) if (!n.isDown && Math.abs(n.pos.x - 12) < 1 && Math.abs(n.pos.z - 1) < 1.2) near = 1;
      const a = THREE.MathUtils.damp(hingeL.rotation.y, near ? -1.4 : 0, 8, dt);
      hingeL.rotation.y = a; hingeR.rotation.y = -a;
    });

    // ================================================================ CORRIDOR (staff)
    L.zone('staff', -10, -10, 6, 1, { allowed: ['waiter', 'chef', 'guard', 'gardener'], label: 'Staff corridor' });
    for (let i = 0; i < 4; i++) L.solid(P.locker(['#5a6b7d', '#6b7d5a', '#7d5a6b', '#5a7d78'][i]), -9.2 + i * 0.64, 0.45, 0.6, 0.5, 1.9, { ry: PI });
    const laundry = P.laundryBin(); L.solid(laundry, 2.2, -9.3, 0.96, 0.66, 1.0);
    const toolShelf = P.shelf(1.4, 1.6, 0.4, 'lightwood', { fill: false, shelves: 3 }); L.solid(toolShelf, 4.6, -9.5, 1.4, 0.4, 1.6);
    L.solid(P.toolbox(), 4.3, -9.45, 0, 0, 0, { y: 0.54 });
    const partyCrate = P.crate(0.7, '#d9a15a'); L.solid(partyCrate, -2.5, -9.3, 0.7, 0.7, 0.7);
    const pcLabel = P.sign('PARTY SUPPLIES', 0.6, 0.14, '#7a1f33', '#fff4c8'); pcLabel.position.set(-2.5, 0.5, -8.93); L.static.add(pcLabel);
    L.solid(P.table(1.2, 0.8, 0.76, 'lightwood'), -4.5, -3, 1.2, 0.8, 0.78);
    for (const s of [-1, 1]) { const c = P.chair('#5a6b7d', { wood: 'lightwood', trim: 'steel' }); c.position.set(-4.5 + s * 0.9, 0, -3); c.rotation.y = s > 0 ? -PI / 2 : PI / 2; L.static.add(c); }
    const cp = P.pendantLamp('#e4e8e2'); cp.position.set(-2, 2.6, -4.5); L.static.add(cp);

    // ================================================================ SECURITY ROOM
    L.zone('security', -18, -10, -10, 1, { allowed: ['guard'], label: 'Security room' });
    const mons = P.monitorBank(3); L.solid(mons, -17.5, -5, 0.4, 2, 0, { ry: PI / 2 });
    L.solid(P.counter(2.2, 0.8, 0.78, 'darksteel', 'black'), -17.3, -5, 0.8, 2.2, 0.8, { ry: PI / 2 });
    const secChair = P.chair('#2a2a30', { wood: 'darksteel', trim: 'darksteel' }); secChair.position.set(-16.2, 0, -5); secChair.rotation.y = -PI / 2; L.static.add(secChair);
    S('security_seat', -16.2, -5);

    // ================================================================ TERRACE & POOL
    L.zone('terrace', -18, -36, 18, -10, { label: 'Terrace' });
    const stage = P.stage(4.4, 2.2, 0.35); stage.position.set(0, 0, -11.4); L.static.add(stage);
    L.addBox(-2.2, 0, -12.5, 2.2, 0.35, -10.3, { walk: true, sight: false });
    const podium = P.podium(); podium.position.set(0, 0.35, -12.1); podium.rotation.y = PI; L.static.add(podium); L.addBox(-0.32, 0.35, -12.42, 0.32, 1.5, -11.78);
    S('podium', 0, -11.4, 0.35);
    const champTable = P.roundTable(0.35, 0.95, 'white', { cloth: true }); L.solid(champTable, 1.5, -11.0, 0.7, 0.7, 0.95, { y: 0.35 });
    const champ = P.bottle('#2b6b3a'); champ.position.set(1.5, 1.3, -11.0); L.dynamic.add(champ);
    L.solid(P.roundTable(0.6, 0.8, 'white', { cloth: true }), -3.4, -13.8, 1.2, 1.2, 0.8);
    const tower = P.champagneTower(4); tower.position.set(-3.4, 0.8, -13.8); L.static.add(tower);
    // pool
    const PX0 = -7, PX1 = 7, PZ0 = -28, PZ1 = -19, PD = 1.6, WL = -0.22;
    L.holes.push({ x0: PX0, z0: PZ0, x1: PX1, z1: PZ1, y: -PD });
    const tileM = mat('tex', { tex: 'tiles', rough: 0.3, color: '#a8e0f0' });
    L.static.add(P.M(new THREE.PlaneGeometry(PX1 - PX0, PZ1 - PZ0), tileM, 0, -PD, (PZ0 + PZ1) / 2, { rx: -PI / 2, cast: false }));
    for (const [x, z, w, ry] of [[0, PZ0, PX1 - PX0, 0], [0, PZ1, PX1 - PX0, PI], [PX0, (PZ0 + PZ1) / 2, PZ1 - PZ0, PI / 2], [PX1, (PZ0 + PZ1) / 2, PZ1 - PZ0, -PI / 2]]) {
      L.static.add(P.M(new THREE.PlaneGeometry(w, PD), tileM, x, -PD / 2, z, { ry, cast: false }));
    }
    for (const [x, z, w, d] of [[0, PZ0 - 0.25, PX1 - PX0 + 1, 0.5], [0, PZ1 + 0.25, PX1 - PX0 + 1, 0.5], [PX0 - 0.25, (PZ0 + PZ1) / 2, 0.5, PZ1 - PZ0], [PX1 + 0.25, (PZ0 + PZ1) / 2, 0.5, PZ1 - PZ0]])
      L.static.add(P.M(P.rbox(w, 0.08, d, 0.03), mat('offwhite'), x, 0.04, z, { cast: false }));
    const water = P.M(new THREE.PlaneGeometry(PX1 - PX0, PZ1 - PZ0), waterMaterial('#3fc0dc', { rep: 3 }), 0, WL, (PZ0 + PZ1) / 2, { rx: -PI / 2, cast: false, receive: true });
    water.userData.noMerge = true; L.dynamic.add(water);
    const poolLight = new THREE.PointLight('#7fe8ff', 1.4, 9, 2); poolLight.position.set(0, -0.8, -23.5); L.dynamic.add(poolLight);
    g.waterLevelAt = (x, z) => (x > PX0 && x < PX1 && z > PZ0 && z < PZ1) ? WL : null;
    L.stairs(5.2, -28, 6.9, -25.2, -PD, 0, 'z', { mat: mat('offwhite'), reverse: true });
    S('pool_edge', 0, -18.35);
    for (const [x, z] of [[-9.5, -21], [-9.5, -24], [-9.5, -27], [9.5, -21], [9.5, -24]]) L.solid(P.lounger(['#f4f1ea', '#e8574a', '#ffd23f'][Math.abs(Math.round(z)) % 3]), x, z, 0.7, 1.9, 0.6, { ry: x < 0 ? PI / 2 : -PI / 2 });
    for (const [x, z, c] of [[-10.5, -22.5, '#e8574a'], [10.5, -22.5, '#2f9bd6'], [-10.5, -26, '#ffd23f']]) L.solid(P.umbrella(c), x, z, 0.3, 0.3, 2.4);
    L.solid(P.sculptProp('lifebuoy'), 7.6, -18.6, 0, 0, 0, { ry: 0.3 });
    // bar
    L.solid(P.bar(3), 13, -16, 3.1, 0.75, 1.1);
    for (let i = 0; i < 3; i++) { const s = P.stool(); s.position.set(12 + i, 0, -15.3); L.static.add(s); }
    const backbar = P.shelf(3, 2, 0.4, 'darkwood', { kind: 'bottles', seed: 2, shelves: 3 }); L.solid(backbar, 13, -17.6, 3, 0.4, 2);
    S('bar', 13, -16.9);

    // ================================================================ GARDEN & SHED
    L.zone('garden', 19, -36, 38, 33, { label: 'Gardens' });
    for (const [x, z] of [[24, -4], [30, -4], [24, 4], [30, 4], [24, 12], [30, 12]]) {
      L.solid(P.hedge(4, 0.6, 1.6), x, z, 4, 1.6, 0.6);
      const fl = new THREE.Group();
      for (let i = 0; i < 14; i++) fl.add(P.M(new THREE.IcosahedronGeometry(0.12, 0), mat('paint', { color: ['#ff6b8a', '#ffd23f', '#c77dff', '#ff8a3d'][i % 4], rough: 0.8 }), x - 1.8 + (i % 7) * 0.6, 0.68, z - 0.4 + Math.floor(i / 7) * 0.8, { cast: false }));
      L.static.add(fl);
    }
    S('garden_a', 27, -8); S('garden_b', 27, 8); S('garden_c', 33, 16);
    for (let i = 0; i < 8; i++) L.solid(P.tree(4.5, '#5a9e4b'), 34 + (i % 2) * 2, -30 + i * 7, 0.6, 0.6, 3);
    // shed
    const SX = 28, SZ = -22;
    const shedM = mat('paint', { color: '#8a5a3a', rough: 0.85 });
    L.wall('x', SZ - 3, SX - 3, SX + 3, { h: 2.8, t: 0.15, mat: shedM });
    L.wall('x', SZ + 3, SX - 3, SX + 3, { h: 2.8, t: 0.15, mat: shedM, doors: [{ at: SX + 1.5, w: 1.0, h: 1.8, kind: 'window', sill: 1.0 }] });
    L.wall('z', SX - 3, SZ - 3, SZ + 3, { h: 2.8, t: 0.15, mat: shedM, doors: [{ at: SZ, w: 1.4, h: 2.2 }] });
    L.wall('z', SX + 3, SZ - 3, SZ + 3, { h: 2.8, t: 0.15, mat: shedM });
    L.room(SX - 3, SZ - 3, SX + 3, SZ + 3, { h: 2.8, t: 0.15, floor: 'planks', floorScale: 1.5, wall: '#b88a5a', crown: false, ceiling: true });
    L.roof(SX - 3, SZ - 3, SX + 3, SZ + 3, 2.8, { slope: 1.4, roofColor: '#6b3e26', color: '#8a5a3a' });
    L.zone('shed', SX - 3, SZ - 3, SX + 3, SZ + 3, { allowed: ['gardener'], label: 'Garden shed' });
    L.solid(P.table(2.2, 0.8, 0.9, 'lightwood'), SX + 1.5, SZ - 2.4, 2.2, 0.8, 0.9);
    L.solid(P.shelf(2, 2, 0.4, 'lightwood', { kind: 'jars', seed: 13, shelves: 3 }), SX + 2.7, SZ + 0.5, 0.4, 2, 2, { ry: -PI / 2 });
    L.solid(P.crate(0.7, '#9a7a4a'), SX - 2.3, SZ - 2.2, 0.7, 0.7, 0.7);
    const hook = P.M(P.rbox(0.5, 0.05, 0.1, 0.02), mat('darkwood'), SX - 2.9, 1.7, SZ + 1.8, { ry: PI / 2 }); L.static.add(hook);
    const ovr = P.M(P.rbox(0.45, 0.8, 0.12, 0.08), mat('fabric', { color: '#e0763a' }), SX - 2.85, 1.25, SZ + 1.8, { ry: PI / 2 }); L.static.add(ovr);
    S('shed_inside', SX, SZ);
    // west orchard + treehouse sniper perch
    for (let i = 0; i < 9; i++) L.solid(P.tree(4 + (i % 3), '#6aa851'), -24 - (i % 3) * 4.5, -6 - Math.floor(i / 3) * 6, 0.6, 0.6, 3);
    const TX = -31, TZ = -17;
    L.floorBox(TX - 1.6, TZ - 1.6, TX + 1.6, TZ + 1.6, 3.4, { y0: 3.2, mat: mat('lightwood') });
    for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) L.solid(P.M(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8), mat('bark'), 0, 1.6, 0), TX + x, TZ + z, 0.26, 0.26, 3.2);
    L.stairs(TX + 1.6, TZ - 0.5, TX + 6.4, TZ + 0.5, 0, 3.4, 'x', { mat: mat('lightwood'), reverse: true });
    const rail1 = P.rail(3.2, 1.0, { mat: 'lightwood', spacing: 0.3 }); rail1.position.set(TX, 3.4, TZ - 1.55); L.static.add(rail1);
    const rail2 = P.rail(3.2, 1.0, { mat: 'lightwood', spacing: 0.3 }); rail2.position.set(TX - 1.55, 3.4, TZ); rail2.rotation.y = PI / 2; L.static.add(rail2);
    L.addBox(TX - 1.6, 3.4, TZ - 1.65, TX + 1.6, 4.4, TZ - 1.45, { sight: false }); L.addBox(TX - 1.65, 3.4, TZ - 1.6, TX - 1.45, 4.4, TZ + 1.6, { sight: false });
    L.static.add(P.M(new THREE.ConeGeometry(2.6, 1.6, 4), mat('paint', { color: '#7a4a2a' }), TX, 6.3, TZ, { ry: PI / 4 }));
    for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) L.static.add(P.M(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 6), mat('lightwood'), TX + x, 4.5, TZ + z));
    L.zone('perch', TX - 1.6, TZ - 1.6, TX + 1.6, TZ + 1.6, { label: 'Treehouse', y0: 3, y1: 9 });
    L.zones[L.zones.length - 1].high = true;

    // ================================================================ cats
    // (added after nav is built in start())

    // ================================================================ spots for routines
    S('gate_post', 1.7, 33.8); S('lobby_patrol_a', -3, 12); S('lobby_patrol_b', 3, 4); S('lounge_patrol', -11, 9); S('dining_patrol', 9, 11);
    S('terrace_post', -3.2, -11.2); S('garden_patrol_a', 22, 26); S('garden_patrol_b', 22, -14); S('garden_patrol_c', 33, -14);
    S('chef_fridge', 16.6, -1.4); S('chef_island', 12.5, -4.0); S('waiter_kitchen', 11.5, -7.5); S('waiter_dining', 15.0, 8.4); S('waiter_bar', 13, -16.9);
    S('court_a', -2.6, 21.6); S('court_b', -1.4, 22.0); S('court_c', 3.0, 27.6); S('court_d', 3.6, 28.6);
    S('lobby_a', -3.0, 9.8); S('lobby_b', -2.2, 10.6); S('lounge_a', -10.6, 6.0); S('lounge_b', -9.6, 6.6);
    S('aud_1', -2.2, -15.8); S('aud_2', -0.8, -16.2); S('aud_3', 0.8, -16.0); S('aud_4', 2.2, -15.6); S('aud_5', 1.4, -17.2); S('aud_6', -1.5, -17.4);
    S('pool_a', -8.2, -19.4); S('pool_b', 8.4, -19.6); S('bar_guest', 12.5, -14.8);
    S('escape', -10, 41.5);

    this._L = L; this._parts = { statueG, pivot, statueBox, chand, chandY, winch, wheel, winchRope, soupPot, soupBowl, champ, chairPanel, panelLed, chair, laundry, partyCrate, toolShelf };
    return this._content(g, L);
  },

  _content(g, L) {
    const P_ = this._parts;
    const M = {
      level: L, spawn: { pos: V(-6.5, 0, 45.2), yaw: 0.25 }, exit: V(-10, 0, 42.2), exitR: 2.8, exitText: 'Escape! Get back to the van',
      speedrun: 360,
      accidents: ACC,
      opportunities: [
        { id: 'chandelier', name: 'A Shocking Lunch', steps: [{ at: 'item:screwdriver', text: 'Find a screwdriver' }, { at: [17.55, 1.3, 3.2], text: 'Loosen the chandelier winch (Dining Hall)' }, { at: [17.55, 1.3, 3.2], text: 'Release it while Reginald is seated for lunch' }] },
        { id: 'statue', name: 'Ego Trip', steps: [{ at: 'item:wrench', text: 'Find a wrench' }, { at: [0, 1.2, 4.4], text: 'Loosen the bolts on the golden statue' }, { at: [0, 1.2, 4.4], text: 'Give it a nudge while he admires himself' }] },
        { id: 'soup', name: 'Souper Villain', steps: [{ at: 'item:poison', text: 'Find the rat poison (garden shed)' }, { at: [12, 1, -4.5], text: 'Sneak into the kitchen (chef or waiter outfit)' }, { at: [9.4, 1.15, -9.3], text: 'Poison Sir Reginald\'s pumpkin soup' }] },
        { id: 'rocket', name: 'Champagne Supernova', steps: [{ at: [-2.5, 0.8, -9.0], text: 'Find a bottle of Rocket Fizz' }, { at: [1.5, 1.4, -11.0], text: 'Swap it with the champagne by the podium' }, { at: 'target', text: 'Wait for the big toast' }] },
        { id: 'massage', name: 'Deep Tissue', steps: [{ at: 'item:wrench', text: 'Find a wrench' }, { at: [-16.55, 0.8, 8.4], text: 'Overclock the massage chair (Lounge)' }, { at: 'target', text: 'Wait for his afternoon nap' }] },
        { id: 'pool', name: 'Sink or Swim', steps: [{ at: 'spot:court_a', text: 'Learn his deepest secret' }, { at: 'target', text: 'Catch him admiring the pool' }, { at: 'target', text: 'Give him a friendly shove' }] },
      ],
      challenges: [
        { id: 'chandelier', name: 'Chandelier Surprise', desc: 'Drop the chandelier on Reginald' },
        { id: 'statue', name: 'Crushed by His Own Ego', desc: 'Topple the golden statue onto him' },
        { id: 'soup', name: 'Souper Poisoned', desc: 'Poison his pumpkin soup' },
        { id: 'rocket', name: 'Champagne Supernova', desc: 'Send him to space with Rocket Fizz' },
        { id: 'massage', name: 'Shiatsu Overdrive', desc: 'Overclock the massage chair' },
        { id: 'pool', name: 'Sink or Swim', desc: 'Push him into the pool' },
        { id: 'slip', name: 'Banana Republic', desc: 'Make him slip on a banana peel' },
        { id: 'silent', name: 'Silent Oopsie', desc: 'Never get spotted' },
        { id: 'suitonly', name: 'Suit Only', desc: 'Finish without any disguise' },
        { id: 'cat', name: 'Cat Person', desc: 'Pet Mr. Muffins' },
        { id: 'selfie', name: 'Say Cheese', desc: 'Take a selfie with the target' },
        { id: 'speed', name: 'In and Out', desc: 'Finish in under 6 minutes' },
        { id: 'nobodies', name: 'Tidy Agent', desc: 'No bodies found' },
      ],
    };
    // ---------------------------------------------------------------- pickups
    g.after(0, () => {});
    M.start = (g) => this._start(g, M);
    M.update = (dt, g) => this._update(dt, g, M);
    M.onTargetDown = (npc, cause) => { if (M.accidents[cause] || (cause === 'fall' && npc.slipped)) g.challenge(cause === 'fall' ? 'slip' : cause); };
    M.onShove = (n, imp) => this._shove(g, n, imp);
    M.onSplash = (n) => { if (n.role === 'target' && !n.dead) { n.drownCheck = true; } };
    return M;
  },

  _start(g, M) {
    const L = g.level, P_ = this._parts;
    g.exitMarker = g.hud.marker(V(-10, 1.6, 42.2), '🚐', 'exit');
    // ---------------------------------------------------------------- items in the world
    g.spawnPickup('screwdriver', V(4.4, 0.62, -9.45));
    g.spawnPickup('pan', V(13.6, 0.98, -9.4));
    g.spawnPickup('wrench', V(28.9, 0.95, -24.4));
    g.spawnPickup('poison', V(30.6, 1.36, -21.6));
    g.spawnPickup('banana', V(12.4, 0.98, -5.1));
    g.spawnPickup('banana', V(13.6, 1.12, -16.0));
    g.spawnPickup('coin', V(-12, 0.48, 7.3));
    g.spawnPickup('duck', V(-6.4, 0.05, -18.8));
    g.spawnPickup('rifle', V(-31, 3.45, -17.4));
    // party crate → Rocket Fizz
    let fizzTaken = false;
    L.addInteract({ pos: V(-2.5, 0.8, -9.0), radius: 1.8, label: 'Search party supplies', visible: () => !fizzTaken, action: (p) => { fizzTaken = true; p.give('rocketfizz'); audio.play('pickup'); g.step('rocket', 0); g.hud.toast('Found: Rocket Fizz (extremely fizzy)', 'good'); } });
    g.hud.marker(V(-2.5, 1.0, -9.0), '🎉', 'tool');
    // outfits
    K.outfitSpot(g, V(-9.2, 1.2, 0.2), 'waiter', 'Borrow a waiter uniform (locker)', { time: 1.5 });
    K.outfitSpot(g, V(25.2, 1.3, -20.2), 'gardener', 'Put on spare gardening overalls', { time: 1.2 });
    // hiding spots
    K.hideSpot(g, P_.laundry, V(2.2, 0.6, -8.8), 'Stuff body in the laundry');
    const dump = P.dumpster(); L.solid(dump, 33, 30, 1.8, 1.0, 1.25, { dynamic: true }); K.hideSpot(g, dump, V(33, 0.8, 29.2), 'Hide body in dumpster');
    const shrub = P.hedge(2.2, 1.3, 1.2); L.solid(shrub, -22, 10, 2.2, 1.2, 0, {}); K.hideSpot(g, null, V(-22, 0.6, 10), 'Hide body in the bushes');
    // cameras + fuse box
    const cams = K.securityCameras(g, [
      { x: 5.6, y: 3.3, z: 13.6, yaw: -PI * 0.75, sweep: 0.6, range: 11, name: 'Hall camera' },
      { x: 5.6, y: 3.3, z: 0.6, yaw: -PI * 0.7, sweep: 0.5, range: 11, name: 'Corridor camera' },
      { x: 17.6, y: 3.3, z: 0.6, yaw: -PI * 0.75, sweep: 0.5, range: 10, name: 'Kitchen camera' },
      { x: 30, y: 2.6, z: 33.6, yaw: PI, sweep: 0.5, range: 9, name: 'Service gate camera', pitch: 0.35 },
    ]);
    K.fuseBox(g, -9.85, 1.5, -7.5, PI / 2, cams);

    // ---------------------------------------------------------------- cast
    const gateGuard = g.addNPC('guard', { role: 'guard', pos: V(1.7, 0, 33.8), yaw: 0, disguise: 'guard', routine: [{ at: 'gate_post', face: 0, action: 'guard', dur: 30 }] });
    K.metalDetector(g, 0, 33, gateGuard);
    g.addNPC('guard2', { role: 'guard', pos: V(-3, 0, 12), disguise: 'guard', routine: [
      { at: 'lobby_patrol_a', action: 'guard', dur: 6, face: PI },
      { at: 'lounge_patrol', action: 'guard', dur: 5 },
      { at: 'lobby_patrol_b', action: 'guard', dur: 6, face: 0 },
      { at: 'dining_patrol', action: 'guard', dur: 5 },
    ] });
    g.addNPC('guard', { role: 'guard', pos: V(-3.2, 0, -11.2), yaw: PI, disguise: 'guard', routine: [{ at: 'terrace_post', action: 'guard', dur: 20, face: PI }, { at: 'pool_b', dur: 4 }, { at: 'terrace_post', action: 'guard', dur: 20, face: PI }, { at: 'pool_a', dur: 4 }] });
    g.addNPC('guard2', { role: 'guard', pos: V(-16.2, 0, -5), disguise: 'guard', routine: [{ at: 'security_seat', face: -PI / 2, action: 'type', dur: 25 }, { at: V(-8, 0, -4), dur: 3 }, { at: V(-6, 0, -9), dur: 2, action: 'search' }] });
    g.addNPC('guard', { role: 'guard', pos: V(22, 0, 26), disguise: 'guard', routine: [{ at: 'garden_patrol_a', dur: 3 }, { at: 'garden_patrol_b', dur: 3, action: 'radio' }, { at: 'garden_patrol_c', dur: 3 }] });
    const chef = g.addNPC('chef', { role: 'staff', pos: V(9.4, 0, -8.55), disguise: 'chef', routine: [
      { at: 'chef_stove', face: PI, action: 'stir', dur: 16, lines: [['self', 'Pumpkin soup for Sir Reginald... only HE gets the pumpkin soup.'], ['self', 'If anything happened to this pot, I\'d be ruined!']], range: 7, onHeard: () => g.discover('soup') },
      { at: 'chef_fridge', face: PI / 2, action: 'search', dur: 4 },
      { at: 'chef_island', face: PI, action: 'stir', dur: 8 },
    ] });
    const waiter = g.addNPC('waiter', { role: 'staff', pos: V(13, 0, -16.9), disguise: 'waiter', routine: [
      { at: 'waiter_bar', face: 0, action: 'type', dur: 14 },
      { at: 'waiter_kitchen', action: 'carry', dur: 2 },
      { at: 'waiter_dining', action: 'carry', dur: 3, lines: [['self', 'Careful with the chandelier winch, Jeeves said. The bolts are loose as it is.']], range: 8, onHeard: () => g.discover('chandelier') },
    ] });
    const gardener = g.addNPC('gardener', { role: 'worker', pos: V(27, 0, -8), disguise: 'gardener', routine: [
      { at: 'garden_a', action: 'rake', dur: 14 }, { at: 'shed_inside', action: 'search', dur: 4 }, { at: 'garden_b', action: 'rake', dur: 14 }, { at: 'garden_c', action: 'rake', dur: 10 },
    ] });
    void chef; void waiter; void gardener;
    // guests with gossip (eavesdropping reveals opportunities)
    const gA = g.addNPC('guestA', { role: 'guest', pos: V(-2.6, 0, 21.6), routine: [
      { at: 'court_a', faceSpot: 'court_b', action: 'talk', lines: [['self', 'Did you know Reginald can\'t swim? Never learned. Too busy counting money.'], ['ladyA', 'And yet he built that enormous pool!'], ['self', 'Only to admire his own reflection, darling.']], range: 9, onHeard: () => { g.discover('pool'); g.step('pool', 0); } },
      { at: 'court_a', faceSpot: 'court_b', action: 'drink', dur: 12 },
    ] });
    g.addNPC('ladyA', { role: 'guest', pos: V(-1.4, 0, 22.0), routine: [{ at: 'court_b', faceSpot: 'court_a', action: 'drink', dur: 30 }] });
    g.addNPC('guestB', { role: 'guest', pos: V(-3.0, 0, 9.8), routine: [
      { at: 'lobby_a', faceSpot: 'lobby_b', action: 'talk', lines: [['self', 'He visits that hideous golden statue of himself every hour.'], ['ladyB', 'I heard the bolts on the plinth are only finger tight.'], ['self', 'Imagine. Crushed by his own ego!']], range: 9, onHeard: () => g.discover('statue') },
      { at: 'lobby_a', faceSpot: 'lobby_b', action: 'drink', dur: 15 },
    ] });
    g.addNPC('ladyB', { role: 'guest', pos: V(-2.2, 0, 10.6), routine: [{ at: 'lobby_b', faceSpot: 'lobby_a', action: 'talk', dur: 25 }] });
    g.addNPC('guestC', { role: 'guest', pos: V(-10.6, 0, 6.0), routine: [
      { at: 'lounge_a', faceSpot: 'lounge_b', action: 'talk', lines: [['self', 'Reginald naps in that massage chair every afternoon.'], ['ladyC', 'The one with the "DO NOT EXCEED LEVEL 3" sticker?'], ['self', 'Someone with a wrench could make it go to eleven...']], range: 9, onHeard: () => g.discover('massage') },
      { at: 'lounge_a', faceSpot: 'lounge_b', action: 'drink', dur: 14 },
    ] });
    g.addNPC('ladyC', { role: 'guest', pos: V(-9.6, 0, 6.6), routine: [{ at: 'lounge_b', faceSpot: 'lounge_a', action: 'clap', dur: 6 }, { at: 'lounge_b', faceSpot: 'lounge_a', action: 'talk', dur: 18 }] });
    g.addNPC('guestA', { role: 'guest', pos: V(12.5, 0, -14.8), palette: { cloth1: '#6b4a8a', hair: '#e0c070' }, routine: [
      { at: 'bar_guest', faceSpot: 'bar', action: 'drink', lines: [['self', 'Reginald always ends his speech with a champagne toast. POP!'], ['self', 'Mind you, if someone swapped it for that Rocket Fizz stuff... whoosh!']], range: 8, onHeard: () => g.discover('rocket') },
      { at: 'aud_5', face: PI, action: 'clap', dur: 10 }, { at: 'pool_b', action: 'drink', dur: 12 },
    ] });
    g.addNPC('ladyA', { role: 'guest', pos: V(3, 0, 27.6), palette: { cloth1: '#e8574a', hair: '#f2d24b' }, routine: [{ at: 'court_c', faceSpot: 'court_d', action: 'talk', dur: 20 }, { at: 'aud_1', face: PI, action: 'clap', dur: 12 }, { at: 'pool_a', action: 'drink', dur: 10 }] });
    // ---------------------------------------------------------------- the target
    this._phase = null; this._lunchT = 0; this._napT = 0;
    const T = g.addNPC('goldbottom', { role: 'target', pos: V(0, 0, 6.3), yaw: PI, stats: { speed: 1.05 } });
    T.fleeSpot = 'escape';
    this._T = T;
    const lunchLines = [['self', 'Soup! Bring me my SOUP!'], ['self', 'Mmm. Pumpkin. Like liquid gold.']];
    T.setRoutine([
      { at: 'statue_admire', face: PI, action: 'admire', dur: 14, lines: [['self', 'Magnificent. Simply magnificent.'], ['self', 'Is it big enough, though? Make a note: bigger statue.']], range: 9, busy: true, start: () => { this._phase = 'statue'; } , end: () => { this._phase = null; } },
      { at: 'podium', face: PI, action: 'speech', dur: 20, y: 0.35, busy: true, lines: [['self', 'Friends! Investors! Lesser people!'], ['self', 'Today we celebrate the most important thing in the world...'], ['self', 'ME! A toast!']], range: 16, start: () => { this._phase = 'speech'; this._gather(g, true); }, end: () => { this._toast(g); this._phase = null; this._gather(g, false); } },
      { at: 'pool_edge', face: PI, action: 'admire', dur: 12, busy: true, lines: [['self', 'Look at that reflection. Gorgeous.'], ['self', 'Good thing I never go IN there. Brrr.']], range: 9, start: () => { this._phase = 'pool'; if (g.opp('pool').found) g.step('pool', 1); }, end: () => { this._phase = null; } },
      { at: 'dining_seat', face: -PI / 2, snap: true, action: 'sitEat', opts: { seatY: 0.56 }, dur: 24, busy: true, lines: lunchLines, range: 10, start: () => { this._phase = 'lunch'; }, arrive: () => { P_.soupBowl.visible = true; this._lunchT = 0; }, end: () => { this._phase = null; P_.soupBowl.visible = false; } },
      { at: 'massage_seat', face: PI / 2, snap: true, action: 'sleep', opts: { seatY: 0.5 }, dur: 22, busy: true, start: () => { this._phase = 'nap'; }, arrive: () => { this._napT = 0; }, end: () => { this._phase = null; } },
    ]);
    // cats
    const muff = g.addCat('muffins', V(-12, 0.5, 4.4));
    muff.root.position.y = 0.42;
    // ---------------------------------------------------------------- sabotage interactables
    this._state = { winchLoose: false, chandFalling: false, chandGone: false, statueLoose: false, statueGone: false, soupPoisoned: false, fizzSwapped: false, chairTurbo: false };
    const st = this._state;
    L.addInteract({ pos: V(17.55, 1.3, 3.2), radius: 1.9, need: ['screwdriver'], label: () => 'Loosen chandelier winch', time: 2.5, illegal: true, sound: 'squeak',
      visible: () => !st.winchLoose && !st.chandGone, action: () => { st.winchLoose = true; g.step('chandelier', 1); audio.play('creak'); g.hud.toast('Winch loosened. Now wait for lunch...', 'good'); } });
    L.addInteract({ pos: V(17.55, 1.3, 3.2), radius: 1.9, label: () => 'Release the chandelier', illegal: true,
      visible: () => st.winchLoose && !st.chandGone, action: () => this._dropChandelier(g) });
    L.addInteract({ pos: V(0, 0.8, 4.4), radius: 1.9, need: ['wrench'], label: 'Loosen statue bolts', time: 3, illegal: true, sound: 'grind',
      visible: () => !st.statueLoose && !st.statueGone, action: () => { st.statueLoose = true; g.step('statue', 1); audio.play('creak'); g.hud.toast('The statue wobbles ominously.', 'good'); } });
    L.addInteract({ pos: V(0, 1.2, 4.4), radius: 1.9, label: 'Give the statue a nudge', illegal: true,
      visible: () => st.statueLoose && !st.statueGone, action: () => this._toppleStatue(g) });
    L.addInteract({ pos: V(9.4, 1.15, -9.3), radius: 1.8, need: ['poison'], label: 'Poison the pumpkin soup', time: 2, illegal: true, sound: 'pour',
      visible: () => !st.soupPoisoned, action: (p) => { st.soupPoisoned = true; p.take('poison'); g.step('soup', 2); audio.play('bubble'); g.particles.bubbles(V(9.4, 1.25, -9.3), 12); P_.soupPot.userData.soup.material = mat('paint', { color: '#8fd14f', rough: 0.2 }); g.hud.toast('The soup is now... extra green.', 'good'); } });
    L.addInteract({ pos: V(1.5, 1.4, -11.0), radius: 1.8, need: ['rocketfizz'], label: 'Swap the champagne for Rocket Fizz', time: 1.2, illegal: true, sound: 'clink',
      visible: () => !st.fizzSwapped && this._phase !== 'speech', action: (p) => { st.fizzSwapped = true; p.take('rocketfizz'); g.step('rocket', 1); P_.champ.children[0].material = mat('glass', { color: '#e8574a', opacity: 0.9 }); g.hud.toast('Swapped! Now wait for the toast.', 'good'); } });
    L.addInteract({ pos: V(-16.55, 0.8, 8.4), radius: 1.8, need: ['wrench'], label: 'Overclock the massage chair', time: 2.5, illegal: true, sound: 'grind',
      visible: () => !st.chairTurbo, action: () => { st.chairTurbo = true; g.step('massage', 1); P_.panelLed.material = mat('bulb', { color: '#ff3030' }); audio.play('spark'); g.particles.sparks(V(-16.55, 0.8, 8.4), 20); g.hud.toast('Massage intensity: ELEVEN.', 'good'); } });
    g.hud.marker(V(17.55, 1.3, 3.2), '⚙️', 'tool'); g.hud.marker(V(0, 1.4, 4.4), '🗿', 'tool'); g.hud.marker(V(9.4, 1.5, -9.3), '🍲', 'tool');
    g.hud.marker(V(1.5, 1.6, -11.0), '🍾', 'tool'); g.hud.marker(V(-16.55, 1.3, 8.4), '💺', 'tool');
    // item pickups advance steps
    const origGive = g.player.give.bind(g.player);
    g.player.give = (k, n) => { const r = origGive(k, n); if (k === 'screwdriver') g.step('chandelier', 0); if (k === 'wrench') { g.step('statue', 0); g.step('massage', 0); } if (k === 'poison') g.step('soup', 0); return r; };
    // ---------------------------------------------------------------- random events
    K.randomEvents(g, [
      { name: 'Random event: Conga line!', run: (g) => this._conga(g) },
      { name: 'Random event: A guard has a sneezing fit', run: (g) => { const gd = g.npcs.find(n => n.role === 'guard' && !n.isDown && n.state === 'routine'); if (!gd) return; gd.doNow({ action: 'sneeze', dur: 14, start: (n) => { n.ignore = true; n.say('Ah... AH... AAAH-CHOO!'); }, end: (n) => { n.ignore = false; }, tick: (n, dt) => { if (Math.random() < dt * 0.6) { audio.play('sneeze', { vol: 0.6 }); g.particles.puff(n.headPos().add(V(Math.sin(n.yaw) * 0.3, 0, Math.cos(n.yaw) * 0.3)), 5, '#ffffff', 0.15); } } }); } },
      { name: 'Random event: Cat zoomies!', run: (g) => { const c = g.cats[0]; if (!c) return; let t = 0; const fn = (dt) => { t += dt; const a = t * 2.6; c.root.position.set(-1 + Math.cos(a) * 3.5, 0, 9 + Math.sin(a) * 2.6); c.root.rotation.y = -a; c.setMove(5); if (t > 10) { c.root.position.copy(c.home); return true; } }; g.fx.push(fn); g.npcs.filter(n => n.role === 'guest').forEach(n => n.bark(pick(['Awww!', 'Look at him go!', 'ZOOMIES!']), 5)); } },
      { name: 'Random event: Early fireworks!', run: (g) => { for (let i = 0; i < 6; i++) g.after(i * 0.5, () => { const p = V((Math.random() - 0.5) * 30, 18 + Math.random() * 8, -20 + (Math.random() - 0.5) * 20); g.particles.confetti(p, 60); g.particles.sparks(p, 40, ['#ff5a5f', '#ffd23f', '#7fe7ff', '#c77dff']); audio.play('boom', { vol: 0.35 }); }); for (const n of g.npcs) if (!n.isDown && n.state === 'routine' && n.role !== 'target') { n.ignore = true; n.char.setExpression('happy', 6); g.after(6, () => { n.ignore = false; }); } g.hud.toast('Everyone is looking at the sky...', 'info'); } },
      { name: 'Random event: Reginald has the hiccups', run: (g) => { const t = this._T; if (!t || t.isDown) return; let k = 0; const fn = (dt) => { k += dt; if (Math.random() < dt * 0.8) { audio.play('hiccup'); t.char.setExpression('shock', 0.3); } return k > 25 || t.isDown; }; g.fx.push(fn); t.bark('*HIC!* Oh dear. *HIC!*', 3); } },
      { name: 'Random event: The waiter trips!', run: (g) => { const w = g.npcByKey('waiter'); if (!w || w.isDown) return; audio.play('crash'); g.particles.puff(w.pos.clone().setY(1), 12); w.bark('My soufflé!! NOOOO!', 3); w.char.setExpression('sad', 4); g.noise(w.pos, 10, 'crash'); } },
      { name: 'Random event: Dance break!', run: (g) => { for (const n of g.npcs) if (n.role === 'guest' && n.state === 'routine' && !n.isDown) { n.doNow({ action: 'dance', dur: 16 }); } audio.play('party'); } },
    ]);
    // intro VO
    g.after(1.5, () => T.say('Where is everyone? It\'s MY party!', { range: 99, subtitle: false }));
  },

  _gather(g, on) { // guests gather for the speech
    const spots = ['aud_1', 'aud_2', 'aud_3', 'aud_4', 'aud_5', 'aud_6'];
    let i = 0;
    for (const n of g.npcs) {
      if (n.role !== 'guest' || n.isDown || n.state !== 'routine') continue;
      if (on && i < spots.length) { const s = spots[i++]; n.doNow({ at: s, face: PI, action: 'clap', dur: 18, busy: true }); }
    }
  },
  _toast(g) {
    const T = this._T, P_ = this._parts, st = this._state;
    if (T.isDown) return;
    if (st.fizzSwapped) {
      // Rocket Fizz! The target blasts off
      T.char.play('drink'); T.say('A toast, to ME! *POP*', { range: 30 });
      g.after(1.2, () => {
        if (T.isDown) return;
        audio.play('rocket'); audio.play('fizz');
        P_.champ.visible = false;
        T.stopMove(); T.task = null;
        T.kill('rocket', V(0, 3, 0), { gravity: -2.5, spin: 1 });
        const fn = (dt) => { const c = T.char.ragdoll ? T.char.ragdoll.center : T.pos; g.particles.emit({ pos: [c.x, c.y - 0.6, c.z], n: 3, tile: 15, colors: ['#ffffff', '#ffd9a0'], size: 0.5, speed: 1.5, dir: [0, -1, 0], spread: 0.4, life: 1.2, grow: 2.5 }); g.particles.sparks(V(c.x, c.y - 0.5, c.z), 3, ['#ffd23f', '#ff8a2a']); if (c.y > 34) { g.particles.boom(c.clone()); g.particles.confetti(c.clone(), 140); audio.play('boom'); T.hide(); return true; } };
        g.fx.push(fn);
      });
    } else {
      T.char.play('drink'); audio.play('pop'); g.particles.confetti(V(1.5, 1.6, -11.0), 30);
    }
  },
  _dropChandelier(g) {
    const P_ = this._parts, st = this._state, T = this._T;
    if (st.chandFalling) return;
    st.chandFalling = true; st.chandGone = true;
    audio.play('creak'); audio.play('whoosh', { delay: 0.2 });
    let v = 0; let y = P_.chandY;
    P_.wheel.userData.spin = 30;
    const fn = (dt) => {
      P_.wheel.rotation.z += dt * 30;
      v += 18 * dt; y -= v * dt;
      if (y <= 0.95) {
        y = 0.95; P_.chand.position.y = y; P_.chand.rotation.z = 0.2;
        audio.play('crash'); audio.play('clink', { delay: 0.1 }); audio.play('crash', { delay: 0.15, vol: 0.6 });
        g.particles.sparks(V(15.6, 1.1, 7.5), 40, ['#ffffff', '#fff4c0', '#bfe8ff']); g.particles.puff(V(15.6, 1, 7.5), 20);
        g.noise(V(15.6, 1, 7.5), 25, 'crash');
        if (!T.isDown && T.pos.distanceTo(V(16.05, T.pos.y, 7.5)) < 1.3) T.kill('chandelier', V(0, -2, 0), { spin: 1 });
        else g.hud.toast('Missed! The chandelier shattered on an empty seat.', 'bad');
        for (const n of g.npcs) if (n !== T && !n.isDown && n.pos.distanceTo(V(15.6, n.pos.y, 7.5)) < 1.2) n.kill('chandelier', V(0, -2, 0));
        return true;
      }
      P_.chand.position.y = y;
    };
    g.fx.push(fn);
    P_.winchRope.visible = false;
  },
  _toppleStatue(g) {
    const P_ = this._parts, st = this._state, T = this._T;
    if (st.statueGone) return;
    st.statueGone = true; audio.play('creak'); audio.play('grind', { delay: 0.3 });
    let a = 0, va = 0; P_.statueBox.enabled = false;
    const fn = (dt) => {
      va += 2.2 * dt * (0.3 + Math.sin(a)); a += va * dt;
      if (a >= PI / 2 - 0.08) {
        a = PI / 2 - 0.08; P_.pivot.rotation.x = a;
        audio.play('boom', { vol: 0.8 }); audio.play('thud');
        g.particles.puff(V(0, 0.4, 6.3), 30, '#f2e6c8', 0.8); g.particles.coins(V(0, 0.6, 6.3), 20);
        g.renderer.grade.uFlash.value = 0.15;
        g.noise(V(0, 1, 6), 25, 'crash');
        g.level.addBox(-0.7, 0, 4.0, 0.7, 0.9, 7.4);
        if (!T.isDown && Math.abs(T.pos.x) < 1.1 && T.pos.z > 4.4 && T.pos.z < 7.6) T.kill('statue', V(0, -1, 1.5), { spin: 1 });
        else g.hud.toast('Timber! ...but nobody was there.', 'bad');
        for (const n of g.npcs) if (n !== T && !n.isDown && Math.abs(n.pos.x) < 1.0 && n.pos.z > 4.4 && n.pos.z < 7.6) n.kill('statue', V(0, -1, 1));
        return true;
      }
      P_.pivot.rotation.x = a;
    };
    g.fx.push(fn);
  },
  _shove(g, n, imp) {
    const T = this._T;
    if (n === T && this._phase === 'pool') {
      // straight into the pool
      n.task = null; n.stopMove();
      n.say('Wait— I can\'t sw—', { range: 20 });
      n.knockout(V(0, 2.4, -4.2), { dur: 999, spin: 1 });
      n.char.setExpression('shock', 999);
      n.poolPushed = true;
      g.step('pool', 2);
      return true;
    }
    return false;
  },
  _conga(g) {
    const guests = g.npcs.filter(n => n.role === 'guest' && n.state === 'routine' && !n.isDown).slice(0, 5);
    if (guests.length < 2) return;
    const path = [V(-6, 0, 19), V(6, 0, 19), V(6, 0, 30), V(-6, 0, 30)];
    guests.forEach((n, i) => {
      n.setState('scripted'); let k = (i * 0.12) % 1; let tt = 0;
      n.script = (n, dt) => {
        tt += dt; k += dt * 0.025; const seg = Math.floor(k * 4) % 4, f = (k * 4) % 1; const a = path[seg], b = path[(seg + 1) % 4];
        const target = a.clone().lerp(b, f); target.x -= i * 0.0;
        if (!n.moving || tt % 1 < dt) n.goTo(target, 1.6);
        n.char.play('conga');
        if (tt > 24) { n.char.stop(); n.setState('routine'); }
      };
    });
    audio.play('kazoo');
  },

  _update(dt, g, M) {
    const T = this._T, st = this._state;
    if (!T) return;
    // lunch: poisoned soup
    if (this._phase === 'lunch' && !T.isDown) {
      this._lunchT = (this._lunchT || 0) + dt;
      if (this._lunchT > 3 && this._lunchT < 3 + dt * 1.5 && st.chandFalling === false && st.winchLoose) g.hud.toast('He\'s seated under the chandelier. Release it now!', 'info');
      if (st.soupPoisoned && this._lunchT > 7) {
        st.soupPoisoned = false;
        T.char.setExpression('sad', 99); T.say('Urk... this soup tastes... GREEN.', { range: 15 });
        audio.play('gulp'); audio.play('hiccup', { delay: 0.8 });
        g.after(2.2, () => { if (!T.isDown) { T.char.stop(); T.kill('soup', V(-1.2, 0.5, 0), { spin: 0.3 }); g.particles.bubbles(T.headPos(), 20); } });
      }
    }
    // nap: turbo massage chair
    if (this._phase === 'nap' && !T.isDown) {
      this._napT = (this._napT || 0) + dt;
      if (Math.random() < dt * 0.7) g.particles.zzz(T.headPos().add(V(0, 0.3, 0)));
      if (st.chairTurbo && this._napT > 3) {
        st.chairTurbo = false;
        T.say('Mmm... level three... wait, ELEVEN?!', { range: 15 });
        audio.play('engine'); audio.play('grind');
        let k = 0; const ch = this._parts.chair; const base = ch.position.clone();
        const fn = (dt) => {
          k += dt; ch.position.set(base.x + (Math.random() - 0.5) * 0.08 * k, base.y + Math.random() * 0.05 * k, base.z + (Math.random() - 0.5) * 0.08 * k);
          T.pos.x = base.x + (Math.random() - 0.5) * 0.06 * k; T.char.setExpression('shock', 1);
          if (Math.random() < dt * 10) g.particles.sparks(V(-16.6, 0.6, 9), 4);
          if (k > 2.4) { ch.position.copy(base); audio.play('boing'); audio.play('boom', { vol: 0.5 }); g.particles.puff(V(-16.6, 0.8, 9), 16); T.task = null; T.kill('massage', V(7.5, 9, 0.8), { spin: 4 }); return true; }
        };
        g.fx.push(fn);
      }
    }
    // pool: target drowns if he ends up in the water
    if (!T.dead && T.wet && T.drowning > 2.5) {
      T.say('Blub... blub...', { range: 20 });
      T.kill(T.poolPushed ? 'pool' : (T.slipped ? 'fall' : 'pool'), null, { noRagdoll: !!T.char.ragdoll });
    }
    // guards notice the knocked-down target after a shove etc.
  },
};
