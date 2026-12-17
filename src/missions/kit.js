// Reusable mission building blocks: security cameras, fuse boxes, metal
// detectors, hiding containers, outfit lockers and random funny events.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { mat } from '../world/materials.js';
import { audio } from '../engine/audio.js';
import { ITEMS } from '../game/items.js';
import { pick } from '../game/npc.js';
import { uvPlane } from '../world/level.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------------------------------------------------------------- security cameras
export function securityCameras(g, defs, o = {}) {
  const L = g.level;
  const sys = { cams: [], powered: true };
  for (const d of defs) {
    const cam = P.securityCam();
    cam.position.set(d.x, d.y ?? 3.1, d.z);
    L.dynamic.add(cam);
    const head = cam.userData.head;
    // translucent vision cone
    const len = d.range || 9;
    const coneG = new THREE.ConeGeometry(Math.tan(0.45) * len, len, 20, 1, true);
    coneG.translate(0, -len / 2, 0); coneG.rotateX(-Math.PI / 2);
    const coneM = new THREE.MeshBasicMaterial({ color: '#5dff8a', transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(coneG, coneM); cone.position.z = 0.2; cone.rotation.x = 0; head.add(cone);
    const c = { obj: cam, head, cone, coneM, base: d.yaw, sweep: d.sweep ?? 0.7, pitch: d.pitch ?? 0.5, t: Math.random() * 6, susp: 0, range: len, led: cam.userData.led, name: d.name || 'Camera' };
    head.rotation.set(c.pitch, c.base, 0);
    sys.cams.push(c);
  }
  sys.update = (dt) => {
    const p = g.player;
    for (const c of sys.cams) {
      if (!sys.powered) { c.cone.visible = false; c.led.material = mat('bulb', { color: '#333333' }); continue; }
      c.t += dt * 0.35;
      const yaw = c.base + Math.sin(c.t) * c.sweep;
      c.head.rotation.set(c.pitch, yaw, 0, 'YXZ');
      const wp = c.obj.getWorldPosition(_v).add(_v2.set(0, -0.15, 0));
      const pp = _v2.set(p.pos.x, p.pos.y + 1.2, p.pos.z);
      const dist = wp.distanceTo(pp);
      let sees = false;
      if (dist < c.range) {
        const dir = pp.clone().sub(wp).normalize();
        const fwd = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(c.pitch, yaw, 0, 'YXZ'));
        if (dir.dot(fwd) > Math.cos(0.5) && g.level.los(wp, pp)) sees = true;
      }
      const off = sees ? g.offenseFor({ role: 'guard', disguise: null }, dist) : 0;
      if (off > 0) c.susp = Math.min(1.2, c.susp + off * dt * 0.9); else c.susp = Math.max(0, c.susp - dt * 0.3);
      c.coneM.color.set(c.susp >= 1 ? '#ff4040' : (c.susp > 0.05 ? '#ffd23f' : '#5dff8a'));
      c.coneM.opacity = 0.07 + c.susp * 0.08 + g.snoop * 0.08;
      g.hud.meter(c, c.susp, c.susp >= 1);
      c.headPos = () => c.obj.getWorldPosition(new THREE.Vector3());
      if (c.susp >= 1 && !c.fired) {
        c.fired = true; audio.play('alarm', { vol: 0.6 });
        g.hud.toast('📹 ' + c.name + ' spotted you!', 'bad');
        g.raiseAlarm(null, p.pos.clone(), 'spotted');
        setTimeout(() => { c.fired = false; c.susp = 0.5; }, 9000);
      }
    }
  };
  // NPC-like adapter so the HUD can project the meter
  for (const c of sys.cams) { c.headPos = (out = new THREE.Vector3()) => c.obj.getWorldPosition(out).add(new THREE.Vector3(0, -0.6, 0)); c.hidden = false; }
  L.onUpdate((dt) => sys.update(dt));
  return sys;
}

export function fuseBox(g, x, y, z, ry, sys, o = {}) {
  const fb = P.fuseBox(); fb.position.set(x, y, z); fb.rotation.y = ry; g.level.dynamic.add(fb);
  const it = g.level.addInteract({
    pos: new THREE.Vector3(x, y, z), radius: 1.8, label: () => sys.powered ? 'Cut power to the cameras' : 'Restore camera power', time: 1.6, illegal: true, sound: 'spark',
    action: () => {
      sys.powered = !sys.powered;
      fb.userData.lever.rotation.x = sys.powered ? 0 : Math.PI * 0.8;
      audio.play(sys.powered ? 'beep' : 'powerdown'); g.particles.sparks(new THREE.Vector3(x, y, z), 25);
      if (!sys.powered) { g.hud.toast('📹 Cameras offline', 'good'); g.challenge('cams'); for (const c of sys.cams) g.hud.clearMeter(c); o.onOff && o.onOff(); }
      g.noise(new THREE.Vector3(x, y, z), 6, 'noise');
    },
  });
  g.hud.marker(fb, '⚡', 'tool');
  return it;
}

// ---------------------------------------------------------------- metal detector checkpoint
export function metalDetector(g, x, z, guard, o = {}) {
  const md = P.metalDetector(); md.position.set(x, 0, z); md.rotation.y = o.ry || 0; g.level.static.add(md);
  const light = md.userData.light; light.userData.keep = true; md.traverse(m => { if (m.isMesh) m.userData.noMerge = true; });
  const hw = 0.55;
  g.level.addBox(x - 0.75, 0, z - 0.25, x - 0.45, 2.3, z + 0.25); g.level.addBox(x + 0.45, 0, z - 0.25, x + 0.75, 2.3, z + 0.25);
  g.level.addBox(x - 0.75, 2.1, z - 0.25, x + 0.75, 2.4, z + 0.25);
  const xr = P.xrayScreen(); xr.position.set(x + 1.9, 0, z - 0.5); xr.rotation.y = -0.4; g.level.static.add(xr);
  xr.traverse(m => { if (m.isMesh) m.userData.noMerge = true; });
  g.level.addBox(x + 1.4, 0, z - 0.8, x + 2.4, 1.7, z - 0.2);
  const bin = P.table(0.9, 0.6, 0.85, 'steel', { legs: 'darksteel' }); bin.position.set(x - 1.9, 0, z - 0.4); g.level.static.add(bin);
  g.level.addBox(x - 2.35, 0, z - 0.7, x - 1.45, 0.85, z - 0.1);
  let inside = false, cool = 0;
  const confiscated = [];
  g.level.onUpdate((dt) => {
    cool -= dt;
    const p = g.player;
    const now = Math.abs(p.pos.x - x) < hw && Math.abs(p.pos.z - z) < 0.4;
    if (now && !inside && cool <= 0) {
      cool = 2;
      const metal = p.inv.filter(k => ITEMS[k] && ITEMS[k].metal);
      if (metal.length) {
        light.material = mat('bulb', { color: '#ff3030' });
        audio.play('alarm', { vol: 0.5 }); audio.play('buzzer');
        g.renderer.grade.uFlash.value = 0.2; g.renderer.grade.uFlashCol.value.set(1, 0.2, 0.2);
        if (guard && !guard.isDown) {
          guard.say(pick(['FREEZE! Metal detected!', 'Hold it! What\'s in the pockets?', 'BEEP BEEP. That\'s the sound of you getting searched.']), { important: true });
          guard.char.play('point');
          setTimeout(() => guard.char.stop(), 2500);
          const illegal = metal.filter(k => ITEMS[k].illegal);
          for (const k of illegal) { p.take(k); confiscated.push(k); g.confiscated++; }
          if (illegal.length) {
            g.hud.toast('Confiscated: ' + illegal.map(k => ITEMS[k].name).join(', '), 'bad', 3.5);
            illegal.forEach((k, i) => g.spawnPickup(k, new THREE.Vector3(x - 1.9 + (i - 0.5) * 0.25, 0.92, z - 0.4), null, { marker: true, count: k === 'coin' ? 1 : 1, onPick: () => { g.player.markHostile(2, 1.2); } }));
            o.onConfiscate && o.onConfiscate(illegal);
          } else { g.hud.toast('"Just a screwdriver? Fine. Move along."', 'info'); }
        } else g.hud.toast('BEEP! (Nobody is watching the detector...)', 'info');
        setTimeout(() => { light.material = mat('bulb', { color: '#40ff70' }); }, 1800);
      } else { audio.play('ding', { vol: 0.4 }); }
    }
    inside = now;
  });
  return { md, confiscated };
}

// ---------------------------------------------------------------- hiding spots for bodies
export function hideSpot(g, obj, pos, label = 'Hide body', o = {}) {
  g.hud.marker(new THREE.Vector3(pos.x, pos.y + 1.1, pos.z), '🗑️', 'hide');
  return g.level.addInteract({
    pos, radius: 2.2, carry: true, priority: 3,
    visible: (p) => !!p.carrying,
    label: () => label,
    action: (p) => {
      const npc = p.dropBody();
      if (!npc) return;
      npc.hide(); audio.play(o.sound || 'thud'); g.particles.puff(pos.clone().setY(pos.y + 0.8), 10);
      if (obj && obj.userData.lid) { const lid = obj.userData.lid; lid.rotation.x = -1.2; setTimeout(() => { lid.rotation.x = 0; audio.play('door', { vol: 0.5 }); }, 600); }
      g.hud.toast('Body hidden', 'good'); g.bodiesHidden = (g.bodiesHidden || 0) + 1; g.challenge('hide');
      o.onHide && o.onHide(npc);
    },
  });
}

export function outfitSpot(g, pos, disguise, label, o = {}) {
  return g.level.addInteract({
    pos, radius: 1.8, time: o.time ?? 1.2, illegal: o.illegal ?? false, sound: 'pickup', outfit: disguise,
    visible: (p) => p.disguise !== disguise && !o.used,
    label: () => label || ('Put on ' + g.disguiseLabel(disguise) + ' outfit'),
    action: () => { g.onDisguise(disguise, null); if (o.once) o.used = true; },
  });
}

// ---------------------------------------------------------------- random funny events
export function randomEvents(g, list, o = {}) {
  const pool = list.slice();
  let next = o.first ?? 55 + Math.random() * 30;
  g.level.onUpdate((dt) => {
    if (g.targetDown || g.ending) return;
    next -= dt;
    if (next > 0) return;
    next = (o.every ?? 75) + Math.random() * 45;
    const avail = pool.filter(e => !e.cond || e.cond(g));
    if (!avail.length) return;
    const e = avail[Math.floor(Math.random() * avail.length)];
    if (!e.repeat) pool.splice(pool.indexOf(e), 1);
    g.hud.toast('🎲 ' + e.name, 'event', 3.2);
    audio.play('party', { vol: 0.5 });
    e.run(g);
    g.eventsSeen = (g.eventsSeen || 0) + 1;
    if (g.eventsSeen >= 3) g.challenge('events');
  });
}

// ---------------------------------------------------------------- misc helpers
export function ground(g, x0, z0, x1, z1, tex, tile = 4, y = 0, rough = 0.95, holes = null) {
  if (holes && holes.length) {
    const m = new THREE.Mesh(holedGround(x0, z0, x1, z1, tile, y, holes), mat('tex', { tex, rough }));
    m.receiveShadow = true; g.level.static.add(m); return m;
  }
  const m = P.M(uvPlane(x1 - x0, z1 - z0, tile), mat('tex', { tex, rough }), (x0 + x1) / 2, y, (z0 + z1) / 2, { rx: -Math.PI / 2, cast: false });
  g.level.static.add(m); return m;
}
// ground rectangle with rectangular cut-outs; world-space UVs so pieces line up
export function holedGround(x0, z0, x1, z1, tile, y, holes) {
  const xs = new Set([x0, x1]), zs = new Set([z0, z1]);
  for (const h of holes) { for (const x of [h.x0, h.x1]) if (x > x0 && x < x1) xs.add(x); for (const z of [h.z0, h.z1]) if (z > z0 && z < z1) zs.add(z); }
  const X = [...xs].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b);
  const pos = [], uv = [], nor = [];
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) {
    const a = X[i], b = X[i + 1], c = Z[j], d = Z[j + 1], mx = (a + b) / 2, mz = (c + d) / 2;
    if (holes.some(h => mx > h.x0 && mx < h.x1 && mz > h.z0 && mz < h.z1)) continue;
    for (const [x, z] of [[a, c], [a, d], [b, d], [a, c], [b, d], [b, c]]) { pos.push(x, y, z); uv.push(x / tile, -z / tile); nor.push(0, 1, 0); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}
export function hedgeLine(g, x0, z0, x1, z1, h = 1.5, d = 0.9) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const he = P.hedge(len, h, d);
  he.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  if (!along) he.rotation.y = Math.PI / 2;
  g.level.static.add(he);
  if (along) g.level.addBox(Math.min(x0, x1), 0, z0 - d / 2, Math.max(x0, x1), h, z0 + d / 2, { sight: true });
  else g.level.addBox(x0 - d / 2, 0, Math.min(z0, z1), x0 + d / 2, h, Math.max(z0, z1), { sight: true });
}
export function windowGlass(g, axis, c, at, w, sill = 0.9, top = 2.6) {
  const L = g.level;
  const wp = P.windowPane(w, top - sill, 'white');
  const glass = wp.children[wp.children.length - 1]; glass.material = mat('glass', { opacity: 0.16 }); glass.userData.noMerge = true;
  wp.position.set(axis === 'x' ? at : c, (sill + top) / 2, axis === 'x' ? c : at);
  if (axis === 'z') wp.rotation.y = Math.PI / 2;
  L.static.add(wp);
  // glass blocks movement but not sight
  if (axis === 'x') L.addBox(at - w / 2, sill, c - 0.1, at + w / 2, top, c + 0.1, { sight: false });
  else L.addBox(c - 0.1, sill, at - w / 2, c + 0.1, top, at + w / 2, { sight: false });
}
export function conversation(lines, o = {}) { return Object.assign({ lines, range: o.range || 9 }, o); }

// ---------------------------------------------------------------- railings along a polyline (chrome posts + handrails), with gaps
// pts: [[x,z],...]  o: { y, h, gaps: [[x0,z0,x1,z1]], mat, closed, collide }
export function railing(g, pts, o = {}) {
  const L = g.level, y = o.y || 0, h = o.h ?? 1.05, m = mat(o.mat || 'chrome');
  const segs = [];
  const N = o.closed ? pts.length : pts.length - 1;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.ceil(len / 0.6));
    for (let k = 0; k < n; k++) {
      const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
      const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      if ((o.gaps || []).some(r => mx > r[0] && mx < r[2] && mz > r[1] && mz < r[3])) { segs.push(null); continue; }
      segs.push([p, q]);
    }
  }
  // group consecutive segments into runs → tubes
  const runs = []; let cur = null;
  for (const s of segs) { if (!s) { cur = null; continue; } if (!cur) { cur = [s[0]]; runs.push(cur); } cur.push(s[1]); }
  const grp = new THREE.Group();
  for (const r of runs) {
    for (const hy of [h, h * 0.5]) {
      const curve = new THREE.CurvePath();
      for (let i = 0; i < r.length - 1; i++) curve.add(new THREE.LineCurve3(new THREE.Vector3(r[i][0], y + hy, r[i][1]), new THREE.Vector3(r[i + 1][0], y + hy, r[i + 1][1])));
      grp.add(P.M(new THREE.TubeGeometry(curve, Math.max(2, (r.length - 1) * 2), hy === h ? 0.035 : 0.014, 6, false), m, 0, 0, 0, { cast: hy === h }));
    }
    let acc = 0;
    for (let i = 0; i < r.length; i++) {
      if (i > 0) acc += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
      if (i === 0 || i === r.length - 1 || acc > 1.15) { acc = 0; grp.add(P.M(new THREE.CylinderGeometry(0.025, 0.03, h, 8), m, r[i][0], y + h / 2, r[i][1])); }
    }
  }
  L.static.add(grp);
  if (o.collide !== false) for (const s of segs) if (s) {
    const [p, q] = s;
    L.addBox(Math.min(p[0], q[0]) - 0.08, y, Math.min(p[1], q[1]) - 0.08, Math.max(p[0], q[0]) + 0.08, y + h + 0.05, Math.max(p[1], q[1]) + 0.08, { sight: false });
  }
  return grp;
}

// lit city skyline across the water (night) — one merged instanced block set
export function skyline(g, o = {}) {
  const z = o.z ?? -110, x0 = o.x0 ?? -160, x1 = o.x1 ?? 160, seed = o.seed || 7;
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const cx = c.getContext('2d');
  cx.fillStyle = o.wall || '#1b2440'; cx.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 124; y += 8) for (let x = 4; x < 60; x += 8) { const lit = r() < 0.42; cx.fillStyle = lit ? ['#ffe2a0', '#ffd27a', '#bfe6ff', '#fff4d8'][Math.floor(r() * 4)] : '#26304f'; cx.fillRect(x, y, 5, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: o.glow ?? 0.9, roughness: 0.9, fog: true });
  const grp = new THREE.Group();
  for (let x = x0; x < x1;) {
    const w = 8 + r() * 14, hgt = 12 + r() * (o.tall || 46), d = 8 + r() * 8;
    const geo = new THREE.BoxGeometry(w, hgt, d);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 8, uv.getY(i) * hgt / 16);
    const b = new THREE.Mesh(geo, m); b.position.set(x + w / 2, hgt / 2 - 2, z - r() * 30); grp.add(b);
    if (r() < 0.25) { const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 5), mat('emissive', { color: '#ff4040', i: 3 })); ant.position.set(x + w / 2, hgt + 1, b.position.z); grp.add(ant); }
    x += w + 1 + r() * 3;
  }
  grp.traverse(o2 => { o2.userData.noMerge = true; });
  g.level.root.add(grp);
  return grp;
}

// festoon string lights between points: emissive bulbs on a sagging wire
export function stringLights(g, a, b, o = {}) {
  const n = o.n || Math.max(4, Math.round(a.distanceTo(b) / 0.6)), sag = o.sag ?? 0.5;
  const cols = o.colors || ['#fff1c8', '#ffd27a', '#ff9a8a', '#a8e6ff'];
  const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
  const grp = new THREE.Group();
  grp.add(P.M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.008, 4, false), mat('black'), 0, 0, 0, { cast: false }));
  pts.forEach((p, i) => { if (i === 0 || i === n) return; grp.add(P.M(new THREE.SphereGeometry(0.045, 8, 6), mat('emissive', { color: cols[i % cols.length], i: 3.2 }), p.x, p.y - 0.05, p.z, { cast: false })); });
  g.level.static.add(grp);
  return grp;
}
