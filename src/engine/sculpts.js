// Runtime loader for baked sculpts + palette-driven materials.
import * as THREE from 'three';
import { PALETTE_KEYS, DEFAULT_PALETTE, MAT_PBR } from '../sculpt/cast.js';

let manifest = null, bin = null;
export function getManifest() { return manifest; }

export async function loadSculpts(onProgress) {
  // single-file build: manifest + gzipped mesh bytes are embedded in index.html
  const embM = document.getElementById('sculpt-manifest'), embB = document.getElementById('sculpt-bin');
  if (embM && embB) {
    manifest = JSON.parse(embM.textContent);
    const str = atob(embB.textContent.trim());
    embM.remove(); embB.remove(); // free the text copies
    const gz = new Uint8Array(str.length); for (let i = 0; i < str.length; i++) gz[i] = str.charCodeAt(i);
    onProgress && onProgress(0.25);
    const reader = new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const bytes = new Uint8Array(manifest.binBytes); let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; bytes.set(value, got); got += value.length; onProgress && onProgress(0.25 + 0.75 * got / bytes.length); }
    bin = bytes.buffer;
    onProgress && onProgress(1);
    return;
  }
  const base = './assets/';
  const jr = await fetch(base + 'sculpts.json');
  manifest = await jr.json();
  // hosts that refuse .bin files get the same bytes as base64 text (manifest.binFile / binEncoding)
  const b64 = manifest.binEncoding === 'base64';
  const r = await fetch(base + (manifest.binFile || 'sculpts.bin'));
  const total = (b64 && manifest.binBytes ? Math.ceil(manifest.binBytes / 3) * 4 : 0) || +r.headers.get('content-length') || 0;
  let bytes;
  if (r.body && total && onProgress) {
    const reader = r.body.getReader(); const parts = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(1, got / total)); }
    bytes = new Uint8Array(got); let o = 0; for (const p of parts) { bytes.set(p, o); o += p.length; }
  } else {
    bytes = new Uint8Array(await r.arrayBuffer());
  }
  if (b64) {
    const str = atob(new TextDecoder().decode(bytes).trim());
    const out = new Uint8Array(str.length); for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i);
    bytes = out;
  }
  bin = bytes.buffer;
  onProgress && onProgress(1);
}

const baseCache = new Map();
export function hasMesh(name) { return !!manifest.meshes[name]; }
export function baseGeometry(name) {
  if (baseCache.has(name)) return baseCache.get(name);
  const e = manifest.meshes[name];
  if (!e) { console.warn('missing sculpt', name); return null; }
  const g = new THREE.BufferGeometry();
  const q = new Uint16Array(bin, e.pos, e.vc * 3);
  const pos = new Float32Array(e.vc * 3);
  const bb = e.bb;
  for (let v = 0; v < e.vc; v++) for (let k = 0; k < 3; k++) pos[v * 3 + k] = bb[k] + q[v * 3 + k] / 65535 * ((bb[k + 3] - bb[k]) || 1);
  const n8 = new Int8Array(bin, e.nrm, e.vc * 4);
  const nrm = new Float32Array(e.vc * 3);
  for (let v = 0; v < e.vc; v++) {
    const x = n8[v * 4] / 127, y = n8[v * 4 + 1] / 127, z = n8[v * 4 + 2] / 127; const l = Math.hypot(x, y, z) || 1;
    nrm[v * 3] = x / l; nrm[v * 3 + 1] = y / l; nrm[v * 3 + 2] = z / l;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (e.skinned) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bin, e.ji, e.vc * 4).slice(), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bin, e.jw, e.vc * 4).slice(), 4, true));
  }
  const idx = e.i32 ? new Uint32Array(bin, e.idx, e.ic).slice() : new Uint16Array(bin, e.idx, e.ic).slice();
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.userData.mats = new Uint8Array(bin, e.mat, e.vc * 4).slice();
  g.computeBoundingSphere(); g.computeBoundingBox();
  baseCache.set(name, g);
  return g;
}

const _c = new THREE.Color();
const colCache = new Map();
function palKey(p) { return PALETTE_KEYS.map(k => p[k]).join(','); }
export function fullPalette(...over) { return Object.assign({}, DEFAULT_PALETTE, ...over.filter(Boolean)); }

// Clone sharing vertex data, with per-vertex color + roughness/metalness from a palette
export function paintedGeometry(name, palette) {
  const pal = fullPalette(palette);
  const key = name + '|' + palKey(pal);
  if (colCache.has(key)) return colCache.get(key);
  const b = baseGeometry(name); if (!b) return null;
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(b.attributes)) g.setAttribute(k, b.attributes[k]);
  g.setIndex(b.index);
  g.boundingSphere = b.boundingSphere; g.boundingBox = b.boundingBox;
  const mats = b.userData.mats;
  const n = mats.length / 4;
  const lut = PALETTE_KEYS.map(k => { _c.set(pal[k]); return [_c.r, _c.g, _c.b]; }); // three converts sRGB hex -> linear working space
  const rm = PALETTE_KEYS.map(k => MAT_PBR[k]);
  if (pal.rough) for (const [k, v] of Object.entries(pal.rough)) rm[PALETTE_KEYS.indexOf(k)] = v;
  const col = new Float32Array(n * 3), arm = new Float32Array(n * 2);
  for (let v = 0; v < n; v++) {
    const m = mats[v * 4] < lut.length ? mats[v * 4] : 0, m2 = mats[v * 4 + 1] < lut.length ? mats[v * 4 + 1] : 0;
    const t = mats[v * 4 + 2] / 255, u = 1 - t;
    const c = lut[m], c2 = lut[m2];
    col[v * 3] = c[0] * u + c2[0] * t; col[v * 3 + 1] = c[1] * u + c2[1] * t; col[v * 3 + 2] = c[2] * u + c2[2] * t;
    arm[v * 2] = rm[m][0] * u + rm[m2][0] * t; arm[v * 2 + 1] = rm[m][1] * u + rm[m2][1] * t;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aRM', new THREE.BufferAttribute(arm, 2));
  colCache.set(key, g);
  return g;
}

// --- shared "sculpt" material: vertex colours + per-vertex roughness/metalness + soft rim
function patch(mat, rim = 0.22) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: rim };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aRM;\nvarying vec2 vRM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = aRM;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRM;\nuniform float uRim;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vRM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vRM.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimF = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * rimF * uRim;`);
  };
  mat.customProgramCacheKey = () => 'sculpt' + rim;
  return mat;
}
let _sculptMat = null, _statueMat = null, _ghostMat = null;
export function sculptMaterial() {
  if (!_sculptMat) _sculptMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 0.9 }));
  return _sculptMat;
}
export function statueMaterial() {
  if (!_statueMat) _statueMat = new THREE.MeshStandardMaterial({ color: 0xf0b844, roughness: 0.22, metalness: 1, envMapIntensity: 1.3 });
  return _statueMat;
}

export function sculptMesh(name, palette, opts = {}) {
  const g = paintedGeometry(name, palette);
  if (!g) return new THREE.Group();
  const m = new THREE.Mesh(g, opts.material || sculptMaterial());
  m.castShadow = opts.castShadow ?? true; m.receiveShadow = opts.receiveShadow ?? false;
  return m;
}
