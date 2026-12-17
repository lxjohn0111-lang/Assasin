// Bakes every sculpted SDF asset into public/assets/sculpts.bin + sculpts.json
// Run: node tools/bake.mjs
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import { polygonize, surfacePoint, compileSDF } from '../src/sculpt/sdf.js';
import * as C from '../src/sculpt/charbuilder.js';
import { BODIES, HEADS, CAST, CATS, EYE } from '../src/sculpt/cast.js';
import { buildItem, buildProp } from '../src/sculpt/propbuilder.js';
import { capsule, bezierTube, union, chain } from '../src/sculpt/sdf.js';

await MeshoptSimplifier.ready;
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const OUT = path.resolve('public/assets');
fs.mkdirSync(OUT, { recursive: true });

const chunks = []; let offset = 0;
const manifest = { meshes: {}, bodies: {}, heads: {}, cats: {} };
function pushArr(arr) {
  const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const o = offset; chunks.push(buf); offset += buf.length; return o;
}

let totalTris = 0;
function bake(name, tree, o = {}) {
  if (only && !only.test(name)) return;
  const t0 = performance.now();
  const m = polygonize(tree.tree ? tree.tree : tree, { h: o.h ?? 0.006, paints: tree.paints || o.paints, bone: o.bone, falloff: o.falloff ?? 0.03, smoothIters: o.smooth ?? 1 });
  let idx = m.indices instanceof Uint32Array ? m.indices : new Uint32Array(m.indices);
  const nv = m.vertexCount;
  const targetTris = Math.min(o.maxTris ?? 6000, Math.max(o.minTris ?? 200, Math.round(m.triCount * (o.ratio ?? 0.25))));
  if (targetTris < m.triCount) {
    const lock = new Uint8Array(nv);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (m.mats[a] !== m.mats[b] || m.mats[a] !== m.mats[c] || m.blend[a] || m.blend[b] || m.blend[c]) { lock[a] = 1; lock[b] = 1; lock[c] = 1; }
    }
    const attrs = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) attrs[i] = m.normals[i];
    // locking every boundary vertex can block reduction on busy meshes -> relax if needed
    let [res] = MeshoptSimplifier.simplifyWithAttributes(idx, m.positions, 3, attrs, 3, [0.25, 0.25, 0.25], lock, targetTris * 3, 0.02, []);
    if (res.length / 3 > targetTris * 1.6) {
      [res] = MeshoptSimplifier.simplifyWithAttributes(idx, m.positions, 3, attrs, 3, [0.25, 0.25, 0.25], null, targetTris * 3, 0.02, []);
    }
    idx = res;
  }
  // compact
  const remap = new Int32Array(nv).fill(-1); let cnt = 0;
  for (let i = 0; i < idx.length; i++) if (remap[idx[i]] < 0) remap[idx[i]] = cnt++;
  const pos = new Float32Array(cnt * 3), nrm = new Int8Array(cnt * 4), mats = new Uint8Array(cnt * 4);
  const skinned = o.bone === undefined;
  const ji = skinned ? new Uint8Array(cnt * 4) : null, jw = skinned ? new Uint8Array(cnt * 4) : null;
  for (let v = 0; v < nv; v++) {
    const r = remap[v]; if (r < 0) continue;
    pos[r * 3] = m.positions[v * 3]; pos[r * 3 + 1] = m.positions[v * 3 + 1]; pos[r * 3 + 2] = m.positions[v * 3 + 2];
    nrm[r * 4] = Math.round(m.normals[v * 3] * 127); nrm[r * 4 + 1] = Math.round(m.normals[v * 3 + 1] * 127); nrm[r * 4 + 2] = Math.round(m.normals[v * 3 + 2] * 127);
    mats[r * 4] = m.mats[v]; mats[r * 4 + 1] = m.mats2[v]; mats[r * 4 + 2] = m.blend[v];
    if (skinned) {
      let s = 0; const w = [];
      for (let q = 0; q < 4; q++) { w.push(m.skinWeight[v * 4 + q]); }
      const wi = w.map(x => Math.round(x * 255)); s = wi.reduce((a, b) => a + b, 0);
      wi[0] += 255 - s;
      for (let q = 0; q < 4; q++) { ji[r * 4 + q] = m.skinIndex[v * 4 + q]; jw[r * 4 + q] = Math.max(0, wi[q]); }
    }
  }
  const finalIdx = cnt < 65535 ? new Uint16Array(idx.length) : new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) finalIdx[i] = remap[idx[i]];
  // quantize positions
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let v = 0; v < cnt; v++) for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], pos[v * 3 + k]); bb[k + 3] = Math.max(bb[k + 3], pos[v * 3 + k]); }
  const q = new Uint16Array(cnt * 3);
  for (let v = 0; v < cnt; v++) for (let k = 0; k < 3; k++) { const span = (bb[k + 3] - bb[k]) || 1; q[v * 3 + k] = Math.round((pos[v * 3 + k] - bb[k]) / span * 65535); }
  const e = { vc: cnt, ic: finalIdx.length, bb, skinned, i32: finalIdx instanceof Uint32Array, bone: o.bone ?? -1 };
  e.pos = pushArr(q); e.nrm = pushArr(nrm); e.mat = pushArr(mats);
  if (skinned) { e.ji = pushArr(ji); e.jw = pushArr(jw); }
  e.idx = pushArr(finalIdx);
  manifest.meshes[name] = e;
  totalTris += finalIdx.length / 3;
  console.log(name.padEnd(26), 'tris', String(m.triCount).padStart(6), '->', String(finalIdx.length / 3).padStart(5), (performance.now() - t0).toFixed(0) + 'ms');
}

// ---------------------------------------------------------- bodies
for (const [key, spec] of Object.entries(BODIES)) {
  const P = C.proportions(spec.prop);
  const b = C.buildBody(P, spec.outfit);
  bake('body_' + key, b, { h: 0.0085, maxTris: 9000, ratio: 0.3 });
  bake('body_' + key + '_lod', b, { h: 0.016, maxTris: 2200, ratio: 0.4 });
  manifest.bodies[key] = { joints: P.joints, ankleY: P.ankleY, armDir: P.armDir, armAngle: P.armAngle, hipY: P.hipY, neckY: P.neckY, female: !!P.female };
}

// ---------------------------------------------------------- heads
for (const [key, spec] of Object.entries(HEADS)) {
  const hd = C.buildHead(spec);
  const S = hd.S;
  bake('head_' + key, hd, { h: 0.0055, maxTris: 6000, ratio: 0.22, bone: 5 });
  bake('head_' + key + '_lod', hd, { h: 0.012, maxTris: 1400, ratio: 0.4, bone: 5 });
  const f = compileSDF(hd.tree);
  const r = EYE.r * S, ex = EYE.x * S, ey = EYE.y * S;
  const ep = surfacePoint(f, [ex, ey, 0.5], [0, 0, -1]) || [ex, ey, 0.15];
  const mp = surfacePoint(f, [0, EYE.mouthY * S, 0.5], [0, 0, -1]) || [0, EYE.mouthY * S, 0.16];
  const bp = surfacePoint(f, [ex, ey + r + 0.022 * S, 0.5], [0, 0, -1]) || [ex, ey + r, 0.15];
  // mouth surface normal (gradient)
  const eps = 0.002, gx = f(mp[0] + eps, mp[1], mp[2]) - f(mp[0] - eps, mp[1], mp[2]), gy = f(mp[0], mp[1] + eps, mp[2]) - f(mp[0], mp[1] - eps, mp[2]), gz = f(mp[0], mp[1], mp[2] + eps) - f(mp[0], mp[1], mp[2] - eps);
  const gl = Math.hypot(gx, gy, gz);
  manifest.heads[key] = { S, eye: [ex, ey, ep[2] - r * 0.42], eyeR: r, mouth: mp, mouthN: [gx / gl, gy / gl, gz / gl], brow: [ex, bp[1], bp[2] + 0.004] };
}

// ---------------------------------------------------------- head attachments
const hairStyles = ['slick', 'side', 'pompadour', 'bun', 'bob', 'curly', 'spiky', 'ponytail', 'long', 'fringe', 'wisps'];
for (const s of hairStyles) { const t = C.buildHair(s); if (t) bake('hair_' + s, t, { h: 0.005, maxTris: 3500, ratio: 0.25, bone: 5 }); }
for (const s of ['handlebar', 'chevron', 'pencil', 'walrus', 'beard', 'goatee']) { const t = C.buildFacialHair(s); if (t) bake('facial_' + s, t, { h: 0.0035, maxTris: 1800, ratio: 0.3, bone: 5 }); }
for (const s of ['fedora', 'tophat', 'cap', 'guardcap', 'chef', 'straw', 'beanie', 'captain', 'furhat', 'cowboy', 'helmet', 'crown', 'headphones']) {
  const t = C.buildHat(s); if (t) bake('hat_' + s, t.tree, { h: 0.0055, maxTris: 3500, ratio: 0.2, bone: 5 });
}
{
  const ey = EYE.y, ex = EYE.x, r = EYE.r;
  const ez = 0.155; // generic (runtime aligns to the head's eye anchor)
  for (const s of ['monocle', 'shades', 'round', 'goggles']) {
    const t = C.buildGlasses(s, ey, ex, ez, r); if (t) bake('glasses_' + s, t, { h: 0.003, maxTris: 2000, ratio: 0.3, bone: 5 });
  }
}
// brows (local, centered on brow anchor, for the LEFT eye; mirrored at runtime by rotation)
bake('brow_thick', bezierTube([-0.04, -0.004, 0], [0, 0.01, 0.006], [0.04, -0.002, 0], 0.011, 0.008, 8, { mat: C.M.HAIR }), { h: 0.0025, maxTris: 400, ratio: 0.3, bone: 5 });
bake('brow_thin', bezierTube([-0.038, -0.003, 0], [0, 0.01, 0.004], [0.038, -0.003, 0], 0.006, 0.005, 8, { mat: C.M.HAIR }), { h: 0.002, maxTris: 400, ratio: 0.3, bone: 5 });
bake('brow_bushy', union([bezierTube([-0.045, -0.004, 0], [0, 0.014, 0.008], [0.045, -0.004, 0], 0.016, 0.011, 8, { mat: C.M.HAIR })], 0), { h: 0.0028, maxTris: 500, ratio: 0.3, bone: 5 });
bake('lashes', union([0, 1, 2].map(i => capsule([-0.015 + i * 0.015, 0, 0], [-0.022 + i * 0.022, 0.018, 0.004], 0.0028, { mat: C.M.DARK })), 0.002), { h: 0.0015, maxTris: 300, ratio: 0.4, bone: 5 });
// mouths
for (const k of ['smile', 'frown', 'line', 'smirk', 'grin', 'o', 'shock', 'teeth']) bake('mouth_' + k, C.buildMouth(k), { h: 0.0022, maxTris: 700, ratio: 0.3, bone: 5 });

// ---------------------------------------------------------- hands & shoes
for (const pose of ['relaxed', 'grip', 'open', 'point', 'hold', 'fist']) {
  bake('hand_' + pose + '_L', C.buildHand(pose, 1), { h: 0.0042, maxTris: 1300, ratio: 0.25, bone: 0 });
  bake('hand_' + pose + '_R', C.buildHand(pose, -1), { h: 0.0042, maxTris: 1300, ratio: 0.25, bone: 0 });
}
// first-person arms (high detail, with sleeve)
const fpSleeve = { len: 0.34, r0: 0.05, r1: 0.062 };
for (const [pose, sides] of [['relaxed', [1, -1]], ['grip', [1, -1]], ['open', [1, -1]], ['point', [-1]], ['hold', [1, -1]], ['fist', [-1]]]) {
  for (const side of sides) bake('fp_' + pose + '_' + (side > 0 ? 'L' : 'R'), C.buildHand(pose, side, { sleeve: fpSleeve }), { h: 0.003, maxTris: 5000, ratio: 0.22, bone: 0 });
}
for (const s of ['oxford', 'boot', 'sneaker', 'heel']) bake('shoe_' + s, C.buildShoe(s, 0.085), { h: 0.004, maxTris: 1500, ratio: 0.25, bone: 0 });

// ---------------------------------------------------------- cats
for (const [variant, o] of [['stripes', { stripes: true, fat: 1.15 }], ['plain', { fat: 1.0 }], ['fluffy', { fat: 1.05, fluffy: true }]]) {
  const cb = C.buildCatBody(o);
  bake('catbody_' + variant, cb, { h: 0.006, maxTris: 4000, ratio: 0.3, falloff: 0.025 });
  const ch = C.buildCatHead(o);
  bake('cathead_' + variant, ch, { h: 0.004, maxTris: 2500, ratio: 0.3, bone: 4 });
  manifest.cats[variant] = { joints: cb.joints };
}

// ---------------------------------------------------------- items & props
for (const k of ['banana', 'peel', 'fish', 'poison', 'taser', 'pan', 'wrench', 'coin', 'rocketfizz', 'screwdriver', 'cloche', 'rifle', 'keycard', 'duck', 'camera', 'fuel', 'magnet', 'cake']) {
  const t = buildItem(k); if (t) bake('item_' + k, t, { h: k === 'rifle' ? 0.005 : 0.003, maxTris: 2500, ratio: 0.25, bone: 0 });
}
for (const k of ['sofa', 'armchair', 'massage', 'toilet', 'tub', 'plant', 'lifebuoy', 'snowman', 'trophy']) {
  const t = buildProp(k); if (t) bake('prop_' + k, t, { h: k === 'trophy' ? 0.004 : 0.012, maxTris: 3500, ratio: 0.25, bone: 0 });
}

const bin = Buffer.concat(chunks);
fs.writeFileSync(path.join(OUT, 'sculpts.bin'), bin);
fs.writeFileSync(path.join(OUT, 'sculpts.json'), JSON.stringify(manifest));
console.log('TOTAL meshes', Object.keys(manifest.meshes).length, 'tris', totalTris, 'bytes', bin.length);
