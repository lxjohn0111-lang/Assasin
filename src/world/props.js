// Procedural prop library: everything built from rounded / lathed / extruded
// shapes with bevels so nothing looks like a raw cube.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat } from './materials.js';
import { sculptMesh } from '../engine/sculpts.js';
import { PROP_PALETTES, ITEM_PALETTES } from '../sculpt/propbuilder.js';
import { textTexture, landscapeTexture } from '../engine/textures.js';

const geoCache = new Map();
export function rbox(w, h, d, r = 0.02, seg = 2) {
  const k = `rb${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r},${seg}`;
  if (!geoCache.has(k)) geoCache.set(k, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
  return geoCache.get(k);
}
function cyl(rt, rb, h, seg = 24) { const k = `cy${rt},${rb},${h},${seg}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.CylinderGeometry(rt, rb, h, seg)); return geoCache.get(k); }
function sph(r, ws = 20, hs = 14) { const k = `sp${r},${ws},${hs}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, ws, hs)); return geoCache.get(k); }
function tor(R, r, rs = 10, ts = 32, arc = Math.PI * 2) { const k = `to${R},${r},${rs},${ts},${arc}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.TorusGeometry(R, r, rs, ts, arc)); return geoCache.get(k); }
function lathe(pts, seg = 28) { const k = 'la' + JSON.stringify(pts) + seg; if (!geoCache.has(k)) geoCache.set(k, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg)); return geoCache.get(k); }

export function M(g, m, x = 0, y = 0, z = 0, o = {}) {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  if (o.rx) mesh.rotation.x = o.rx; if (o.ry) mesh.rotation.y = o.ry; if (o.rz) mesh.rotation.z = o.rz;
  if (o.s) mesh.scale.set(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
  mesh.castShadow = o.cast ?? true; mesh.receiveShadow = o.receive ?? true;
  return mesh;
}
const G = () => new THREE.Group();

// ------------------------------------------------------------------ furniture
export function sculptProp(name, pal) {
  const m = sculptMesh('prop_' + name, pal || PROP_PALETTES[name]);
  m.receiveShadow = true; return m;
}
export function itemMesh(kind, pal) { return sculptMesh('item_' + kind, pal || ITEM_PALETTES[kind]); }

export function table(w = 1.6, d = 0.9, h = 0.76, top = 'darkwood', o = {}) {
  const g = G();
  g.add(M(rbox(w, 0.06, d, 0.025), mat(top), 0, h - 0.03, 0));
  if (o.cloth) {
    g.add(M(rbox(w + 0.06, 0.02, d + 0.06, 0.01), mat('white'), 0, h + 0.005, 0));
    g.add(M(rbox(w + 0.06, 0.28, 0.02, 0.01), mat('white'), 0, h - 0.13, d / 2 + 0.03));
    g.add(M(rbox(w + 0.06, 0.28, 0.02, 0.01), mat('white'), 0, h - 0.13, -d / 2 - 0.03));
  }
  const legM = mat(o.legs || top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = M(lathe([[0.0, 0], [0.035, 0], [0.03, 0.08], [0.022, 0.35], [0.032, h - 0.14], [0.03, h - 0.06], [0, h - 0.06]], 12), legM, sx * (w / 2 - 0.09), 0, sz * (d / 2 - 0.09));
    g.add(leg);
  }
  g.add(M(rbox(w - 0.14, 0.08, d - 0.14, 0.02), legM, 0, h - 0.1, 0));
  return g;
}
export function roundTable(r = 0.45, h = 0.75, top = 'darkwood', o = {}) {
  const g = G();
  g.add(M(cyl(r, r, 0.05, 32), mat(top), 0, h - 0.025, 0));
  if (o.cloth) g.add(M(cyl(r + 0.04, r + 0.12, 0.35, 32), mat('white'), 0, h - 0.17, 0));
  g.add(M(lathe([[0, 0], [0.22, 0], [0.2, 0.04], [0.05, 0.1], [0.04, h - 0.1], [0.08, h - 0.04], [0, h - 0.04]], 20), mat(o.legs || 'gold'), 0, 0, 0));
  return g;
}
export function chair(color = '#7a1f33', o = {}) {
  const g = G();
  const wood = mat(o.wood || 'darkwood');
  g.add(M(rbox(0.46, 0.08, 0.46, 0.03), mat('velvet', { color }), 0, 0.46, 0));
  g.add(M(rbox(0.44, 0.5, 0.06, 0.03), mat('velvet', { color }), 0, 0.78, -0.2, { rx: -0.08 }));
  g.add(M(rbox(0.5, 0.05, 0.08, 0.02), mat(o.trim || 'gold'), 0, 1.05, -0.22));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(M(cyl(0.022, 0.016, 0.44, 10), wood, sx * 0.19, 0.22, sz * 0.19));
  return g;
}
export function stool(color = '#b8322a') {
  const g = G();
  g.add(M(cyl(0.19, 0.17, 0.08, 20), mat('velvet', { color }), 0, 0.76, 0));
  g.add(M(cyl(0.03, 0.03, 0.75, 10), mat('chrome'), 0, 0.38, 0));
  g.add(M(cyl(0.18, 0.2, 0.03, 20), mat('chrome'), 0, 0.015, 0));
  g.add(M(tor(0.14, 0.012, 6, 20), mat('chrome'), 0, 0.3, 0, { rx: Math.PI / 2 }));
  return g;
}
export function counter(w = 2, d = 0.65, h = 0.92, body = 'white', top = 'steel', o = {}) {
  const g = G();
  g.add(M(rbox(w, h - 0.05, d, 0.03), mat(body), 0, (h - 0.05) / 2, 0));
  g.add(M(rbox(w + 0.04, 0.05, d + 0.04, 0.015), mat(top), 0, h - 0.025, 0));
  const nd = Math.max(1, Math.round(w / 0.6));
  for (let i = 0; i < nd; i++) {
    const x = -w / 2 + (i + 0.5) * (w / nd);
    g.add(M(rbox(w / nd - 0.04, h - 0.2, 0.02, 0.01), mat(o.door || body), x, (h - 0.05) / 2, d / 2 + 0.005));
    g.add(M(rbox(0.12, 0.02, 0.02, 0.008), mat('chrome'), x, h - 0.2, d / 2 + 0.03));
  }
  return g;
}
export function stove(w = 1.2) {
  const g = counter(w, 0.7, 0.92, 'steel', 'darksteel', { door: 'darksteel' });
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 - 0.5) * w * 0.45, z = (Math.floor(i / 2) - 0.5) * 0.3;
    g.add(M(tor(0.08, 0.012, 6, 16), mat('black'), x, 0.955, z, { rx: Math.PI / 2 }));
  }
  for (let i = 0; i < 4; i++) g.add(M(cyl(0.025, 0.025, 0.03, 10), mat('black'), -w * 0.3 + i * w * 0.2, 0.78, 0.37, { rx: Math.PI / 2 }));
  return g;
}
export function pot(r = 0.17, h = 0.22, color = '#b9bec6', soup = '#e0a040') {
  const g = G();
  g.add(M(lathe([[0, 0], [r, 0], [r + 0.005, 0.01], [r, h], [r + 0.012, h + 0.01], [r - 0.005, h + 0.012], [r - 0.012, 0.02], [0, 0.02]], 24), mat('paint', { color, metal: 0.8, rough: 0.3 }), 0, 0, 0));
  const s = M(cyl(r - 0.014, r - 0.014, 0.01, 24), mat('paint', { color: soup, rough: 0.2 }), 0, h - 0.03, 0); s.name = 'soup';
  g.add(s);
  for (const sx of [-1, 1]) g.add(M(tor(0.03, 0.008, 6, 12, Math.PI), mat('black'), sx * (r + 0.02), h - 0.04, 0, { rz: sx * Math.PI / 2 }));
  g.userData.soup = s;
  return g;
}
export function fridge() {
  const g = G();
  g.add(M(rbox(0.85, 2.0, 0.7, 0.05), mat('steel'), 0, 1.0, 0));
  g.add(M(rbox(0.83, 0.01, 0.02, 0.005), mat('darksteel'), 0, 1.3, 0.355));
  g.add(M(rbox(0.03, 0.4, 0.03, 0.01), mat('chrome'), -0.32, 1.55, 0.38));
  g.add(M(rbox(0.03, 0.3, 0.03, 0.01), mat('chrome'), -0.32, 0.95, 0.38));
  return g;
}
export function shelf(w = 1.4, h = 1.9, d = 0.4, wood = 'darkwood', o = {}) {
  const g = G();
  const wm = mat(wood);
  for (const sx of [-1, 1]) g.add(M(rbox(0.04, h, d, 0.01), wm, sx * (w / 2 - 0.02), h / 2, 0));
  g.add(M(rbox(w, 0.04, d, 0.01), wm, 0, h - 0.02, 0));
  g.add(M(rbox(w, 0.02, d, 0.01), wm, 0, 0.04, 0));
  const n = o.shelves || 4;
  const r = mulberry(o.seed || 1);
  for (let i = 1; i < n; i++) {
    const y = i * h / n;
    g.add(M(rbox(w - 0.06, 0.03, d - 0.02, 0.008), wm, 0, y, 0));
    if (o.fill !== false) {
      let x = -w / 2 + 0.08;
      while (x < w / 2 - 0.15) {
        const kind = o.kind || 'books';
        if (kind === 'books') { const bw = 0.03 + r() * 0.04, bh = 0.2 + r() * 0.12; g.add(M(rbox(bw, bh, 0.22, 0.006), mat('paint', { color: ['#7a1f33', '#1f4f7a', '#2f6b3a', '#d6a13f', '#3a2a50'][Math.floor(r() * 5)] }), x + bw / 2, y + 0.015 + bh / 2, 0, { cast: false })); x += bw + 0.004; }
        else if (kind === 'jars') { const jr = 0.05 + r() * 0.03, jh = 0.12 + r() * 0.1; g.add(M(cyl(jr, jr, jh, 12), mat('paint', { color: ['#e8b54a', '#d94a3d', '#7fb24a', '#c9a274', '#f4f1ea'][Math.floor(r() * 5)], rough: 0.3 }), x + jr, y + 0.015 + jh / 2, 0, { cast: false })); x += jr * 2 + 0.03; }
        else if (kind === 'bottles') { const br = 0.035, bh = 0.25 + r() * 0.06; g.add(M(lathe([[0, 0], [br, 0], [br, bh * 0.65], [0.012, bh * 0.85], [0.012, bh], [0, bh]], 10), mat('glass', { color: ['#3a7a3a', '#7a3a1a', '#d8c070', '#a03040'][Math.floor(r() * 4)], opacity: 0.85 }), x + br, y + 0.015, 0, { cast: false })); x += br * 2 + 0.02; }
        else break;
      }
    }
  }
  return g;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function lamp(o = {}) {
  const g = G();
  g.add(M(lathe([[0, 0], [0.12, 0], [0.1, 0.03], [0.03, 0.06], [0.025, 0.45], [0.05, 0.5], [0, 0.5]], 16), mat(o.base || 'gold'), 0, 0, 0));
  g.add(M(cyl(0.12, 0.2, 0.25, 20), mat('paint', { color: o.shade || '#f3e3c2', rough: 0.9 }), 0, 0.6, 0));
  g.add(M(sph(0.05, 10, 8), mat('bulb'), 0, 0.55, 0, { cast: false }));
  return g;
}
export function sconce() {
  const g = G();
  g.add(M(rbox(0.1, 0.18, 0.04, 0.015), mat('gold'), 0, 0, 0));
  g.add(M(tor(0.06, 0.012, 6, 12, Math.PI), mat('gold'), 0, 0.02, 0.06, { rx: Math.PI / 2, rz: Math.PI }));
  g.add(M(cyl(0.06, 0.1, 0.14, 16), mat('paint', { color: '#f6e7c8', rough: 0.9 }), 0, 0.12, 0.1, { cast: false }));
  g.add(M(sph(0.03, 8, 6), mat('bulb'), 0, 0.1, 0.1, { cast: false }));
  return g;
}
export function chandelier(scale = 1) {
  const g = G();
  const gm = mat('gold');
  g.add(M(cyl(0.012, 0.012, 1.2, 8), gm, 0, 0.6, 0));
  g.add(M(lathe([[0, -0.3], [0.08, -0.28], [0.12, -0.15], [0.06, 0], [0.1, 0.1], [0, 0.14]], 16), gm, 0, 0, 0));
  for (const [R, y, n] of [[0.75, -0.1, 12], [0.48, 0.12, 8]]) {
    g.add(M(tor(R, 0.022, 8, 40), gm, 0, y, 0, { rx: Math.PI / 2 }));
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      g.add(M(cyl(0.02, 0.03, 0.08, 8), gm, Math.cos(a) * R, y + 0.04, Math.sin(a) * R));
      g.add(M(sph(0.035, 8, 6), mat('bulb'), Math.cos(a) * R, y + 0.1, Math.sin(a) * R, { cast: false }));
      const cr = M(new THREE.OctahedronGeometry(0.04, 0), mat('crystal'), Math.cos(a + 0.2) * R, y - 0.12, Math.sin(a + 0.2) * R, { s: [1, 1.8, 1], cast: false });
      g.add(cr);
    }
    // arms
    for (let i = 0; i < n; i += 2) { const a = i / n * Math.PI * 2; g.add(M(cyl(0.01, 0.01, R, 6), gm, Math.cos(a) * R / 2, y, Math.sin(a) * R / 2, { rz: Math.PI / 2, ry: -a })); }
  }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.add(M(new THREE.OctahedronGeometry(0.03, 0), mat('crystal'), Math.cos(a) * 0.3, -0.35 - (i % 3) * 0.06, Math.sin(a) * 0.3, { s: [1, 2, 1], cast: false })); }
  g.scale.setScalar(scale);
  return g;
}
export function pendantLamp(color = '#2a2a30') {
  const g = G();
  g.add(M(cyl(0.008, 0.008, 1.0, 6), mat('black'), 0, 0.5, 0));
  g.add(M(lathe([[0.02, 0.1], [0.06, 0.08], [0.2, -0.08], [0.21, -0.1], [0.0, -0.1]], 20), mat('paint', { color, metal: 0.4, rough: 0.3 }), 0, 0, 0));
  g.add(M(sph(0.05, 10, 8), mat('bulb'), 0, -0.08, 0, { cast: false }));
  return g;
}
export function painting(w = 0.9, h = 1.1, texture = null, frame = 'gold') {
  const g = G();
  const fm = mat(frame);
  const t = 0.07;
  g.add(M(rbox(w + t * 2, t, 0.06, 0.02), fm, 0, h / 2 + t / 2, 0));
  g.add(M(rbox(w + t * 2, t, 0.06, 0.02), fm, 0, -h / 2 - t / 2, 0));
  g.add(M(rbox(t, h, 0.06, 0.02), fm, -w / 2 - t / 2, 0, 0));
  g.add(M(rbox(t, h, 0.06, 0.02), fm, w / 2 + t / 2, 0, 0));
  const cm = new THREE.MeshStandardMaterial({ map: texture || landscapeTexture(Math.random() * 1000 | 0), roughness: 0.7 });
  const canvasMesh = M(new THREE.PlaneGeometry(w, h), cm, 0, 0, 0.005, { cast: false });
  canvasMesh.name = 'canvas';
  g.add(canvasMesh);
  return g;
}
export function plant(scale = 1) { const p = sculptProp('plant'); p.scale.setScalar(scale); return p; }
export function column(h = 3.2, r = 0.22, body = 'white', cap = 'gold') {
  const g = G();
  g.add(M(lathe([[0, 0], [r * 1.5, 0], [r * 1.5, 0.12], [r * 1.25, 0.18], [r, 0.26], [r * 0.92, h - 0.3], [r * 1.2, h - 0.2], [r * 1.5, h - 0.1], [r * 1.5, h], [0, h]], 28), mat(body), 0, 0, 0));
  g.add(M(tor(r * 1.22, 0.035, 8, 28), mat(cap), 0, 0.2, 0, { rx: Math.PI / 2 }));
  g.add(M(tor(r * 1.1, 0.04, 8, 28), mat(cap), 0, h - 0.22, 0, { rx: Math.PI / 2 }));
  return g;
}
export function rope(len = 2) {
  const g = G();
  for (const x of [-len / 2, len / 2]) g.add(M(lathe([[0, 0], [0.14, 0], [0.12, 0.03], [0.03, 0.06], [0.025, 0.85], [0.05, 0.9], [0.04, 0.98], [0, 1.0]], 14), mat('gold'), x, 0, 0));
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-len / 2, 0.92, 0), new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(len / 2, 0.92, 0));
  g.add(M(new THREE.TubeGeometry(curve, 16, 0.025, 8), mat('velvet', { color: '#a81e2e' }), 0, 0, 0));
  return g;
}
export function rug(w, d, texName = 'rug') {
  const m = M(new THREE.PlaneGeometry(w, d), mat('tex', { tex: texName, rough: 0.95 }), 0, 0.012, 0, { rx: -Math.PI / 2, cast: false });
  return m;
}
export function piano() {
  const g = G();
  const shape = new THREE.Shape();
  shape.moveTo(-0.75, -0.75); shape.lineTo(0.75, -0.75); shape.lineTo(0.75, 0.2);
  shape.bezierCurveTo(0.75, 0.9, 0.2, 0.7, 0.0, 1.1); shape.bezierCurveTo(-0.3, 1.5, -0.75, 1.2, -0.75, 0.8); shape.lineTo(-0.75, -0.75);
  const body = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 24 });
  g.add(M(body, mat('gloss'), 0, 0.92, 0, { rx: Math.PI / 2 }));
  const lid = M(body, mat('gloss'), 0, 1.28, 0, { rx: Math.PI / 2 - 0.0 }); lid.scale.set(1, 1, 0.08); lid.position.y = 1.3; g.add(lid);
  g.add(M(rbox(1.5, 0.08, 0.22, 0.01), mat('white'), 0, 0.86, -0.85));
  for (let i = 0; i < 18; i++) g.add(M(rbox(0.035, 0.04, 0.12, 0.004), mat('black'), -0.68 + i * 0.08 + (i % 7 === 2 || i % 7 === 6 ? 99 : 0), 0.9, -0.82));
  for (const [x, z] of [[-0.65, -0.65], [0.65, -0.65], [-0.2, 0.9]]) g.add(M(lathe([[0, 0], [0.06, 0], [0.05, 0.05], [0.04, 0.6], [0.06, 0.62], [0, 0.62]], 10), mat('gloss'), x, 0, z));
  g.add(M(rbox(0.7, 0.45, 0.35, 0.04), mat('gloss'), 0, 0.25, -1.3));
  return g;
}
export function bar(w = 3) {
  const g = G();
  g.add(M(rbox(w, 1.05, 0.6, 0.06), mat('darkwood'), 0, 0.525, 0));
  g.add(M(rbox(w + 0.1, 0.06, 0.75, 0.02), mat('tex', { tex: 'marble' }), 0, 1.08, 0));
  g.add(M(rbox(w, 0.04, 0.04, 0.02), mat('gold'), 0, 0.2, 0.32));
  g.add(M(rbox(w - 0.1, 0.12, 0.05, 0.02), mat('gold'), 0, 0.95, 0.31));
  return g;
}
export function champagneTower(levels = 4) {
  const g = G();
  const glassG = lathe([[0, 0], [0.04, 0], [0.04, 0.005], [0.006, 0.01], [0.006, 0.08], [0.05, 0.1], [0.055, 0.14], [0.05, 0.14], [0.0, 0.11]], 12);
  const gm = mat('glass', { color: '#f6e7b0', opacity: 0.55 });
  for (let l = 0; l < levels; l++) {
    const n = levels - l; const y = l * 0.14;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.add(M(glassG, gm, (i - (n - 1) / 2) * 0.11, y, (j - (n - 1) / 2) * 0.11, { cast: false }));
  }
  return g;
}
export function bottle(color = '#2b6b3a') {
  const g = G();
  g.add(M(lathe([[0, 0], [0.04, 0], [0.042, 0.02], [0.04, 0.2], [0.016, 0.27], [0.015, 0.32], [0.018, 0.33], [0, 0.33]], 14), mat('glass', { color, opacity: 0.9 }), 0, 0, 0));
  g.add(M(cyl(0.019, 0.019, 0.04, 10), mat('gold'), 0, 0.31, 0));
  return g;
}
export function bed(w = 1.8, d = 2.1, color = '#7a1f33') {
  const g = G();
  g.add(M(rbox(w, 0.35, d, 0.05), mat('darkwood'), 0, 0.2, 0));
  g.add(M(rbox(w - 0.06, 0.22, d - 0.1, 0.1), mat('white'), 0, 0.48, 0.02));
  g.add(M(rbox(w - 0.02, 0.12, d * 0.62, 0.06), mat('velvet', { color }), 0, 0.58, d * 0.17));
  g.add(M(rbox(w, 1.1, 0.12, 0.05), mat('velvet', { color }), 0, 0.75, -d / 2));
  for (const sx of [-0.4, 0.4]) g.add(M(rbox(0.6, 0.16, 0.35, 0.08), mat('white'), sx * w / 1.6, 0.66, -d / 2 + 0.3));
  return g;
}
export function fireplace() {
  const g = G();
  g.add(M(rbox(2.0, 1.3, 0.5, 0.04), mat('tex', { tex: 'marble', rep: [1, 1] }), 0, 0.65, 0));
  g.add(M(rbox(1.0, 0.8, 0.3, 0.02), mat('black'), 0, 0.45, 0.12));
  g.add(M(rbox(2.3, 0.1, 0.6, 0.03), mat('tex', { tex: 'marble' }), 0, 1.34, 0.02));
  const fire = M(new THREE.ConeGeometry(0.22, 0.45, 10), mat('emissive', { color: '#ff8a2a', i: 3 }), 0, 0.3, 0.15, { cast: false });
  fire.name = 'fire'; g.add(fire);
  for (let i = 0; i < 3; i++) g.add(M(cyl(0.05, 0.05, 0.6, 8), mat('bark'), (i - 1) * 0.15, 0.1, 0.18, { rz: Math.PI / 2, ry: i * 0.4 }));
  const light = new THREE.PointLight('#ff9a4a', 2.5, 6, 2); light.position.set(0, 0.6, 0.7); g.add(light);
  g.userData.fire = fire; g.userData.light = light;
  return g;
}
export function tv(w = 1.3) {
  const g = G();
  g.add(M(rbox(w, w * 0.58, 0.06, 0.02), mat('black'), 0, 0, 0));
  g.add(M(new THREE.PlaneGeometry(w - 0.06, w * 0.58 - 0.06), mat('screen', { color: '#3a8fd0' }), 0, 0, 0.032, { cast: false }));
  return g;
}
export function monitorBank(n = 3) {
  const g = G();
  for (let i = 0; i < n; i++) {
    const s = G(); s.position.set((i - (n - 1) / 2) * 0.62, 1.25, 0);
    s.add(M(rbox(0.6, 0.42, 0.08, 0.02), mat('black'), 0, 0, 0));
    const scr = M(new THREE.PlaneGeometry(0.54, 0.36), mat('screen', { color: ['#55d07a', '#5fb0ff', '#ffb35f'][i % 3] }), 0, 0, 0.042, { cast: false });
    scr.name = 'screen'; s.add(scr); s.userData.screen = scr;
    g.add(s);
  }
  return g;
}
export function securityCam() {
  const g = G();
  g.add(M(rbox(0.12, 0.05, 0.12, 0.02), mat('white'), 0, 0, 0));
  g.add(M(cyl(0.02, 0.02, 0.12, 8), mat('white'), 0, -0.06, 0));
  const head = G(); head.position.y = -0.13; g.add(head);
  head.add(M(rbox(0.14, 0.12, 0.28, 0.04), mat('white'), 0, 0, 0.06));
  head.add(M(cyl(0.045, 0.045, 0.04, 14), mat('black'), 0, 0, 0.21, { rx: Math.PI / 2 }));
  const led = M(sph(0.014, 8, 6), mat('bulb', { color: '#ff3030' }), 0.05, 0.045, 0.16, { cast: false }); head.add(led);
  g.userData.head = head; g.userData.led = led;
  return g;
}
export function fuseBox() {
  const g = G();
  g.add(M(rbox(0.6, 0.8, 0.18, 0.03), mat('paint', { color: '#7d8796', metal: 0.5, rough: 0.4 }), 0, 0, 0));
  g.add(M(rbox(0.54, 0.74, 0.02, 0.01), mat('paint', { color: '#8d97a6', metal: 0.5, rough: 0.4 }), 0, 0, 0.1));
  g.add(M(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: textTexture('⚡', { w: 128, h: 128, size: 90, color: '#ffd23f', bg: '#222' }) }), 0, 0.18, 0.112, { cast: false }));
  const lever = G(); lever.position.set(0.18, -0.1, 0.12); g.add(lever);
  lever.add(M(rbox(0.04, 0.2, 0.04, 0.015), mat('red'), 0, 0.08, 0));
  g.userData.lever = lever;
  return g;
}
export function metalDetector() {
  const g = G();
  for (const x of [-0.55, 0.55]) g.add(M(rbox(0.18, 2.2, 0.5, 0.05), mat('paint', { color: '#c9ced6', metal: 0.3, rough: 0.35 }), x, 1.1, 0));
  g.add(M(rbox(1.3, 0.2, 0.5, 0.05), mat('paint', { color: '#c9ced6', metal: 0.3, rough: 0.35 }), 0, 2.2, 0));
  const light = M(sph(0.05, 10, 8), mat('bulb', { color: '#40ff70' }), 0, 2.33, 0.1, { cast: false }); g.add(light);
  g.userData.light = light;
  g.add(M(rbox(1.3, 0.03, 0.5, 0.01), mat('rubber'), 0, 0.015, 0));
  return g;
}
export function xrayScreen() {
  const g = G();
  g.add(M(rbox(0.9, 1.4, 0.12, 0.04), mat('darksteel'), 0, 1.0, 0));
  const scr = M(new THREE.PlaneGeometry(0.78, 1.25), mat('screen', { color: '#1a2a6a' }), 0, 1.0, 0.065, { cast: false });
  g.add(scr); g.userData.screen = scr;
  g.add(M(cyl(0.05, 0.08, 0.35, 10), mat('darksteel'), 0, 0.17, 0));
  g.add(M(rbox(0.5, 0.04, 0.4, 0.02), mat('darksteel'), 0, 0.02, 0));
  return g;
}
export function locker(color = '#5a6b7d') {
  const g = G();
  g.add(M(rbox(0.6, 1.9, 0.5, 0.03), mat('paint', { color, metal: 0.4, rough: 0.5 }), 0, 0.95, 0));
  for (let i = 0; i < 4; i++) g.add(M(rbox(0.3, 0.015, 0.01, 0.004), mat('darksteel'), 0, 1.6 - i * 0.04, 0.255));
  g.add(M(rbox(0.03, 0.12, 0.03, 0.01), mat('chrome'), 0.2, 1.0, 0.27));
  return g;
}
export function laundryBin() {
  const g = G();
  g.add(M(rbox(0.9, 0.9, 0.6, 0.06), mat('paint', { color: '#4f7cac', rough: 0.6 }), 0, 0.5, 0));
  g.add(M(rbox(0.96, 0.08, 0.66, 0.03), mat('paint', { color: '#3a5f88', rough: 0.6 }), 0, 0.96, 0));
  for (const x of [-0.35, 0.35]) for (const z of [-0.22, 0.22]) g.add(M(cyl(0.04, 0.04, 0.05, 10), mat('rubber'), x, 0.04, z, { rz: Math.PI / 2 }));
  g.add(M(rbox(0.85, 0.15, 0.55, 0.05), mat('white'), 0, 0.88, 0, { cast: false }));
  return g;
}
export function dumpster(color = '#3f7d4f') {
  const g = G();
  g.add(M(rbox(1.8, 1.1, 1.0, 0.05), mat('paint', { color, metal: 0.3, rough: 0.6 }), 0, 0.65, 0));
  const lid = G(); lid.position.set(0, 1.22, -0.5); g.add(lid);
  lid.add(M(rbox(1.84, 0.06, 1.04, 0.02), mat('paint', { color: '#2f5f3a', rough: 0.6 }), 0, 0, 0.52));
  for (const x of [-0.75, 0.75]) for (const z of [-0.4, 0.4]) g.add(M(cyl(0.07, 0.07, 0.06, 12), mat('rubber'), x, 0.07, z, { rz: Math.PI / 2 }));
  g.userData.lid = lid;
  return g;
}
export function crate(s = 0.8, color = '#b88a55') {
  const g = G();
  g.add(M(rbox(s, s, s, 0.03), mat('paint', { color, rough: 0.8 }), 0, s / 2, 0));
  for (const y of [0.08, s - 0.08]) for (const z of [-1, 1]) g.add(M(rbox(s + 0.02, 0.1, 0.03, 0.01), mat('paint', { color: '#8a6038', rough: 0.8 }), 0, y, z * (s / 2 + 0.005)));
  return g;
}
export function hedge(w, h = 1.4, d = 0.9) {
  const g = G();
  g.add(M(rbox(w, h, d, Math.min(0.35, d / 2 - 0.01), 3), mat('hedge'), 0, h / 2, 0));
  return g;
}
export function tree(h = 4, color = '#4f9a45') {
  const g = G();
  g.add(M(lathe([[0, 0], [0.28, 0], [0.2, 0.3], [0.16, h * 0.6], [0.0, h * 0.62]], 12), mat('bark'), 0, 0, 0));
  const lm = mat('leaf', { color });
  for (const [x, y, z, r] of [[0, h * 0.75, 0, 1.3], [0.7, h * 0.65, 0.2, 0.9], [-0.6, h * 0.68, -0.3, 0.95], [0.1, h * 0.95, -0.2, 0.9], [-0.2, h * 0.7, 0.7, 0.8]]) g.add(M(new THREE.IcosahedronGeometry(r, 2), lm, x, y, z));
  return g;
}
export function topiary() {
  const g = G();
  g.add(M(lathe([[0, 0], [0.28, 0], [0.32, 0.3], [0.3, 0.42], [0, 0.42]], 16), mat('paint', { color: '#d9774a', rough: 0.8 }), 0, 0, 0));
  g.add(M(cyl(0.04, 0.05, 0.8, 8), mat('bark'), 0, 0.8, 0));
  g.add(M(sph(0.4, 18, 14), mat('hedge'), 0, 1.35, 0));
  g.add(M(sph(0.25, 16, 12), mat('hedge'), 0, 1.9, 0));
  return g;
}
export function fountain() {
  const g = G();
  g.add(M(lathe([[0, 0], [2.0, 0], [2.05, 0.05], [2.05, 0.5], [1.9, 0.55], [1.85, 0.3], [0, 0.3]], 40), mat('tex', { tex: 'marble' }), 0, 0, 0));
  const water = M(cyl(1.86, 1.86, 0.02, 40), mat('water'), 0, 0.45, 0, { cast: false }); g.add(water);
  g.add(M(lathe([[0, 0], [0.3, 0], [0.18, 0.4], [0.12, 1.2], [0.7, 1.35], [0.72, 1.45], [0.1, 1.42], [0.08, 1.8], [0.3, 1.9], [0.32, 1.95], [0, 1.95]], 28), mat('tex', { tex: 'marble' }), 0, 0.3, 0));
  const jet = M(cyl(0.02, 0.06, 0.6, 8), mat('glass', { color: '#bfe8ff', opacity: 0.5 }), 0, 2.5, 0, { cast: false }); g.add(jet);
  g.userData.water = water;
  return g;
}
export function lounger(color = '#f4f1ea') {
  const g = G();
  g.add(M(rbox(0.7, 0.1, 1.5, 0.04), mat('lightwood'), 0, 0.3, 0.1));
  g.add(M(rbox(0.66, 0.08, 1.4, 0.04), mat('fabric', { color }), 0, 0.38, 0.12));
  g.add(M(rbox(0.66, 0.08, 0.6, 0.04), mat('fabric', { color }), 0, 0.6, -0.75, { rx: 0.7 }));
  for (const x of [-0.3, 0.3]) for (const z of [-0.5, 0.7]) g.add(M(cyl(0.025, 0.025, 0.3, 8), mat('lightwood'), x, 0.15, z));
  return g;
}
export function umbrella(color = '#e8574a') {
  const g = G();
  g.add(M(cyl(0.025, 0.025, 2.4, 8), mat('white'), 0, 1.2, 0));
  g.add(M(new THREE.ConeGeometry(1.3, 0.4, 12, 1, true), mat('paint', { color, rough: 0.8 }), 0, 2.3, 0));
  g.add(M(cyl(0.3, 0.32, 0.08, 16), mat('white'), 0, 0.04, 0));
  return g;
}
export function van(color = '#2f6f74') {
  const g = G();
  g.add(M(rbox(2.0, 1.6, 4.6, 0.25, 3), mat('paint', { color, metal: 0.4, rough: 0.35 }), 0, 1.25, 0));
  g.add(M(rbox(1.96, 0.7, 1.3, 0.2, 3), mat('glass', { color: '#223', opacity: 0.85 }), 0, 1.6, 1.45));
  g.add(M(rbox(2.06, 0.25, 4.7, 0.1), mat('darksteel'), 0, 0.5, 0));
  for (const x of [-0.95, 0.95]) for (const z of [-1.5, 1.5]) g.add(M(cyl(0.38, 0.38, 0.3, 20), mat('rubber'), x, 0.38, z, { rz: Math.PI / 2 }));
  g.add(M(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshStandardMaterial({ map: textTexture('PLUMBING & PIES', { w: 512, h: 128, size: 48, color: '#ffd23f' }), transparent: true }), 1.01, 1.4, -0.3, { ry: Math.PI / 2, cast: false }));
  g.add(M(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshStandardMaterial({ map: textTexture('PLUMBING & PIES', { w: 512, h: 128, size: 48, color: '#ffd23f' }), transparent: true }), -1.01, 1.4, -0.3, { ry: -Math.PI / 2, cast: false }));
  for (const x of [-0.7, 0.7]) g.add(M(sph(0.12, 10, 8), mat('bulb', { color: '#fff4c0' }), x, 0.9, 2.3, { s: [1, 0.7, 0.4], cast: false }));
  return g;
}
export function statueBase(h = 0.6, r = 0.6) {
  return M(lathe([[0, 0], [r * 1.2, 0], [r * 1.2, 0.1], [r, 0.16], [r, h - 0.1], [r * 1.15, h - 0.04], [r * 1.15, h], [0, h]], 32), mat('tex', { tex: 'marble' }), 0, 0, 0);
}
export function podium() {
  const g = G();
  g.add(M(lathe([[0, 0], [0.3, 0], [0.26, 0.1], [0.18, 1.05], [0.3, 1.1], [0.3, 1.15], [0, 1.15]], 20), mat('darkwood'), 0, 0, 0));
  g.add(M(rbox(0.6, 0.05, 0.4, 0.02), mat('darkwood'), 0, 1.16, 0, { rx: 0.25 }));
  g.add(M(cyl(0.008, 0.008, 0.3, 6), mat('black'), 0.15, 1.3, 0.1, { rx: 0.4 }));
  g.add(M(sph(0.03, 8, 6), mat('black'), 0.15, 1.44, 0.16));
  return g;
}
export function stage(w = 4, d = 2.5, h = 0.4) {
  const g = G();
  g.add(M(rbox(w, h, d, 0.04), mat('darkwood'), 0, h / 2, 0));
  g.add(M(rbox(w + 0.04, 0.06, 0.06, 0.02), mat('gold'), 0, h - 0.03, d / 2));
  return g;
}
export function rail(len, h = 1.0, o = {}) {
  const g = G();
  const m = mat(o.mat || 'gold');
  g.add(M(cyl(0.035, 0.035, len, 10), m, 0, h, 0, { rz: Math.PI / 2 }));
  const n = Math.max(2, Math.round(len / (o.spacing || 0.2)));
  for (let i = 0; i <= n; i++) g.add(M(lathe([[0, 0], [0.03, 0], [0.02, 0.1], [0.035, h * 0.4], [0.015, h * 0.7], [0.02, h], [0, h]], 8), o.balMat ? mat(o.balMat) : m, -len / 2 + i * len / n, 0, 0));
  return g;
}
export function sign(text, w = 1.6, h = 0.4, bg = '#1d1d22', color = '#ffd23f') {
  const g = G();
  g.add(M(rbox(w + 0.06, h + 0.06, 0.05, 0.02), mat('gold'), 0, 0, 0));
  g.add(M(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: textTexture(text, { w: 512, h: Math.round(512 * h / w), size: Math.round(512 * h / w * 0.55), color, bg }), roughness: 0.5 }), 0, 0, 0.03, { cast: false }));
  return g;
}
export function bbq() {
  const g = G();
  g.add(M(sph(0.32, 20, 12, 0), mat('black'), 0, 0.85, 0, { s: [1, 0.6, 1] }));
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(M(cyl(0.02, 0.02, 0.8, 8), mat('black'), Math.cos(a) * 0.2, 0.4, Math.sin(a) * 0.2, { rx: Math.sin(a) * 0.2, rz: -Math.cos(a) * 0.2 })); }
  return g;
}
export function toolbox() {
  const g = G();
  g.add(M(rbox(0.5, 0.25, 0.25, 0.03), mat('red'), 0, 0.125, 0));
  g.add(M(tor(0.08, 0.015, 6, 12, Math.PI), mat('darksteel'), 0, 0.26, 0));
  return g;
}
export function cloth(w, d, color = '#f4f1ea') { return M(rbox(w, 0.02, d, 0.008), mat('fabric', { color }), 0, 0, 0); }
export function cake() { return sculptMesh('item_cake', ITEM_PALETTES.cake); }
export function curtain(w, h, color = '#8a1e2e') {
  const g = G();
  const n = Math.max(3, Math.round(w / 0.18));
  for (let i = 0; i < n; i++) g.add(M(cyl(0.09, 0.1, h, 10), mat('velvet', { color }), -w / 2 + (i + 0.5) * w / n, h / 2, 0, { s: [1, 1, 0.5] }));
  g.add(M(cyl(0.03, 0.03, w + 0.3, 8), mat('gold'), 0, h + 0.05, 0.02, { rz: Math.PI / 2 }));
  return g;
}
export function windowPane(w = 1.6, h = 2.0, frame = 'white', sky = '#bfe3f5') {
  const g = G();
  const fm = mat(frame);
  g.add(M(rbox(w + 0.12, 0.1, 0.16, 0.02), fm, 0, h / 2 + 0.05, 0));
  g.add(M(rbox(w + 0.12, 0.1, 0.22, 0.02), fm, 0, -h / 2 - 0.05, 0.02));
  g.add(M(rbox(0.08, h, 0.14, 0.02), fm, -w / 2, 0, 0)); g.add(M(rbox(0.08, h, 0.14, 0.02), fm, w / 2, 0, 0));
  g.add(M(rbox(0.05, h, 0.08, 0.01), fm, 0, 0, 0)); g.add(M(rbox(w, 0.05, 0.08, 0.01), fm, 0, h * 0.15, 0));
  const glass = M(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: sky }), 0, 0, -0.03, { cast: false, receive: false });
  g.add(glass);
  return g;
}
export function helicopter(color = '#e8b54a') {
  const g = G();
  g.add(M(sph(1.2, 24, 16), mat('paint', { color, metal: 0.6, rough: 0.3 }), 0, 1.4, 0, { s: [1, 0.85, 1.6] }));
  g.add(M(sph(0.9, 20, 14), mat('glass', { color: '#335', opacity: 0.8 }), 0, 1.6, 0.9, { s: [1, 0.7, 0.8] }));
  g.add(M(cyl(0.15, 0.3, 3.5, 12), mat('paint', { color, metal: 0.6, rough: 0.3 }), 0, 1.6, -2.6, { rx: Math.PI / 2 - 0.1 }));
  g.add(M(rbox(0.1, 0.8, 0.5, 0.04), mat('paint', { color, metal: 0.6, rough: 0.3 }), 0, 2.0, -4.2));
  for (const x of [-0.8, 0.8]) g.add(M(cyl(0.05, 0.05, 2.6, 8), mat('darksteel'), x, 0.15, 0, { rx: Math.PI / 2 }));
  for (const x of [-0.8, 0.8]) for (const z of [-0.7, 0.7]) g.add(M(cyl(0.035, 0.035, 0.75, 8), mat('darksteel'), x * 0.82, 0.5, z, { rz: x > 0 ? 0.25 : -0.25 }));
  g.add(M(tor(1.21, 0.05, 8, 32), mat('paint', { color: '#1b1b20', rough: 0.4 }), 0, 1.25, 0, { rx: Math.PI / 2, s: [1, 1.6, 1] }));
  const tail = G(); tail.position.set(0.12, 2.0, -4.3); g.add(tail);
  tail.add(M(rbox(0.04, 0.9, 0.12, 0.02), mat('darksteel'), 0, 0, 0)); tail.add(M(rbox(0.04, 0.12, 0.9, 0.02), mat('darksteel'), 0, 0, 0));
  g.userData.tail = tail;
  const rotor = G(); rotor.position.y = 2.65; g.add(rotor);
  rotor.add(M(rbox(6.5, 0.04, 0.25, 0.02), mat('darksteel'), 0, 0, 0));
  rotor.add(M(rbox(0.25, 0.04, 6.5, 0.02), mat('darksteel'), 0, 0, 0));
  g.add(M(cyl(0.1, 0.12, 0.4, 10), mat('darksteel'), 0, 2.45, 0));
  g.userData.rotor = rotor;
  return g;
}
export function trophyCase() { return shelf(1.6, 2.0, 0.45, 'darkwood', { fill: false, shelves: 4 }); }
export function speaker(h = 1.4) {
  const g = G();
  g.add(M(rbox(0.6, h, 0.5, 0.04), mat('black'), 0, h / 2, 0));
  for (const [y, r] of [[h * 0.3, 0.2], [h * 0.72, 0.1]]) { g.add(M(cyl(r, r, 0.04, 20), mat('darksteel'), 0, y, 0.26, { rx: Math.PI / 2 })); g.add(M(sph(r * 0.35, 10, 8), mat('chrome'), 0, y, 0.27, { s: [1, 1, 0.4] })); }
  return g;
}
export function djBooth() {
  const g = G();
  g.add(M(rbox(2.2, 1.0, 0.8, 0.05), mat('black'), 0, 0.5, 0));
  g.add(M(new THREE.PlaneGeometry(2.0, 0.5), mat('screen', { color: '#ff4f9a' }), 0, 0.55, 0.41, { cast: false }));
  for (const x of [-0.55, 0.55]) { g.add(M(cyl(0.22, 0.22, 0.04, 24), mat('darksteel'), x, 1.03, -0.05)); g.add(M(cyl(0.05, 0.05, 0.05, 10), mat('chrome'), x, 1.05, -0.05)); }
  g.add(M(rbox(0.4, 0.06, 0.4, 0.02), mat('darksteel'), 0, 1.03, -0.05));
  return g;
}
export function hotTub() {
  const g = G();
  g.add(M(lathe([[0, 0], [1.6, 0], [1.65, 0.05], [1.65, 0.75], [1.5, 0.8], [1.45, 0.4], [0, 0.4]], 32), mat('lightwood'), 0, 0, 0));
  const water = M(cyl(1.46, 1.46, 0.02, 32), mat('water', { color: '#5fd4e8' }), 0, 0.68, 0, { cast: false }); g.add(water);
  const light = new THREE.PointLight('#5fe0ff', 1.5, 4, 2); light.position.set(0, 0.6, 0); g.add(light);
  g.userData.water = water;
  return g;
}
export function rocket(h = 14, o = {}) {
  const g = G();
  g.add(M(lathe([[0, 0], [1.2, 0], [1.25, 0.3], [1.25, h * 0.7], [1.0, h * 0.85], [0.4, h * 0.97], [0, h]], 32), mat('paint', { color: '#f4f1ea', metal: 0.2, rough: 0.35 }), 0, 0, 0));
  g.add(M(tor(1.26, 0.06, 8, 32), mat('gold'), 0, h * 0.55, 0, { rx: Math.PI / 2 }));
  g.add(M(tor(1.26, 0.06, 8, 32), mat('gold'), 0, h * 0.25, 0, { rx: Math.PI / 2 }));
  if (!geoCache.has('rocketFin')) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0.6); sh.lineTo(0, 3.4); sh.quadraticCurveTo(0.5, 2.2, 1.15, 1.0); sh.lineTo(1.2, -0.05); sh.quadraticCurveTo(0.6, 0.1, 0, 0.6);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 }); fg.translate(0, 0, -0.06); geoCache.set('rocketFin', fg);
  }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + (o.finRot || 0); g.add(M(geoCache.get('rocketFin'), mat('paint', { color: '#e8574a', rough: 0.4 }), Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15, { ry: -a })); }
  g.add(M(cyl(0.6, 0.6, 0.06, 24), mat('glass', { color: '#335', opacity: 0.9 }), 0, h * 0.78, 1.0, { rx: Math.PI / 2 - 0.2 }));
  g.add(M(new THREE.PlaneGeometry(2.0, 0.6), new THREE.MeshStandardMaterial({ map: textTexture('GAZILLION ONE', { w: 512, h: 128, size: 52, color: '#e8b54a' }), transparent: true }), 0, h * 0.45, 1.27, { cast: false }));
  return g;
}
export function snowmanProp() { return sculptProp('snowman'); }
export function skis() {
  const g = G();
  for (const x of [-0.06, 0.06]) g.add(M(rbox(0.08, 1.7, 0.03, 0.02), mat('paint', { color: '#e8574a', rough: 0.4 }), x, 0.85, 0, { rz: x * 0.3 }));
  return g;
}
export function telescope() {
  const g = G();
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(M(cyl(0.02, 0.02, 1.2, 8), mat('brass'), Math.cos(a) * 0.2, 0.55, Math.sin(a) * 0.2, { rx: Math.sin(a) * 0.35, rz: -Math.cos(a) * 0.35 })); }
  g.add(M(cyl(0.07, 0.1, 1.1, 14), mat('brass'), 0, 1.25, 0.1, { rx: -1.0 }));
  return g;
}
