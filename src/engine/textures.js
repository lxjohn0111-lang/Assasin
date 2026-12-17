// Procedural canvas textures (generated at load: tiny download, crisp look).
import * as THREE from 'three';

const cache = new Map();
let maxAniso = 4;
export function setAniso(a) { maxAniso = a; }

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
// value noise
function makeNoise(seed) {
  const r = rng(seed); const N = 256; const p = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) p[i] = r();
  const at = (x, y) => p[((y & 255) << 8) | (x & 255)];
  const sm = (t) => t * t * (3 - 2 * t);
  const n = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi); const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1); return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  return (x, y, oct = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { v += n(x * f, y * f) * a; a *= 0.5; f *= 2; } return v; };
}

export function getTex(name, rep = [1, 1]) {
  const key = name;
  let base = cache.get(key);
  if (!base) { base = GEN[name] ? GEN[name]() : GEN.plaster(); cache.set(key, base); }
  const t = base.clone(); t.repeat.set(rep[0], rep[1]); t.needsUpdate = true;
  return t;
}

const GEN = {
  marble() {
    const [c, g] = canvas(512, 512); const N = makeNoise(7); const img = g.createImageData(512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const u = x / 512, v = y / 512;
      const n = N(u * 6, v * 6, 5);
      const vein = Math.abs(Math.sin((u * 3 + v * 2 + n * 3.2) * Math.PI));
      const vv = Math.pow(1 - vein, 14);
      const base = 238 - n * 18;
      const i = (y * 512 + x) * 4;
      img.data[i] = base - vv * 70 + vv * 10; img.data[i + 1] = base - vv * 72; img.data[i + 2] = base - vv * 78 - 6;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // tile grout
    g.strokeStyle = 'rgba(170,150,120,0.55)'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);
    return tex(c);
  },
  marbleGold() {
    const [c, g] = canvas(512, 512); const N = makeNoise(11); const img = g.createImageData(512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const u = x / 512, v = y / 512; const n = N(u * 5, v * 5, 5);
      const vein = Math.pow(1 - Math.abs(Math.sin((u * 2 - v * 3 + n * 3) * Math.PI)), 18);
      const base = 242 - n * 14; const i = (y * 512 + x) * 4;
      img.data[i] = base - vein * 20; img.data[i + 1] = base - vein * 50; img.data[i + 2] = base - vein * 130; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(200,160,80,0.5)'; g.fillRect(0, 0, 512, 3); g.fillRect(0, 0, 3, 512);
    return tex(c);
  },
  checker() { // black & white marble checker (kitchen/lobby)
    const [c, g] = canvas(512, 512); const N = makeNoise(3);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const dark = (tx + ty) % 2 === 1;
      g.fillStyle = dark ? '#2b2f38' : '#efe9df'; g.fillRect(tx * 256, ty * 256, 256, 256);
    }
    const img = g.getImageData(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4; const n = (N(x / 60, y / 60, 3) - 0.5) * 22; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(120,110,100,0.5)'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); g.strokeRect(256, 256, 256, 256); g.strokeRect(256, 0, 256, 256); g.strokeRect(0, 256, 256, 256);
    return tex(c);
  },
  tiles() { // kitchen white tiles
    const [c, g] = canvas(256, 256); g.fillStyle = '#d9dcde'; g.fillRect(0, 0, 256, 256);
    const r = rng(5);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const s = 230 + r() * 18; g.fillStyle = `rgb(${s},${s},${s + 2})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
    return tex(c);
  },
  parquet() {
    const [c, g] = canvas(512, 512); const r = rng(9); const N = makeNoise(4);
    const pw = 64, ph = 16;
    for (let y = 0; y < 512 / ph; y++) for (let x = -1; x < 512 / pw + 1; x++) {
      const off = (y % 2) * pw / 2;
      const hue = 26 + r() * 8, l = 30 + r() * 12;
      g.fillStyle = `hsl(${hue},48%,${l}%)`; g.fillRect(x * pw + off, y * ph, pw - 1, ph - 1);
    }
    const img = g.getImageData(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4; const n = (Math.sin(x * 0.15 + N(x / 40, y / 8, 3) * 8) * 0.5 + 0.5) * 14; img.data[i] -= n; img.data[i + 1] -= n * 0.8; img.data[i + 2] -= n * 0.6; }
    g.putImageData(img, 0, 0);
    return tex(c);
  },
  planks() { // deck boards
    const [c, g] = canvas(512, 512); const r = rng(13); const N = makeNoise(8);
    for (let x = 0; x < 8; x++) { const l = 52 + r() * 10; g.fillStyle = `hsl(28,45%,${l}%)`; g.fillRect(x * 64, 0, 62, 512); }
    const img = g.getImageData(0, 0, 512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4; const n = (N(x / 6, y / 90, 4) - 0.5) * 40; img.data[i] += n; img.data[i + 1] += n * 0.8; img.data[i + 2] += n * 0.6; }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(60,40,20,0.6)'; for (let x = 0; x < 8; x++) g.fillRect(x * 64 + 62, 0, 2, 512);
    for (let x = 0; x < 8; x++) { const y = (r() * 512) | 0; g.fillRect(x * 64, y, 62, 2); }
    return tex(c);
  },
  wallpaper() { // cream damask
    const [c, g] = canvas(256, 256); g.fillStyle = '#efe2c8'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(190,160,110,0.35)';
    const motif = (cx, cy, s) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.ellipse(cx + Math.cos(a) * 10 * s, cy + Math.sin(a) * 16 * s, 6 * s, 12 * s, a, 0, Math.PI * 2); } g.fill(); g.beginPath(); g.arc(cx, cy, 6 * s, 0, Math.PI * 2); g.fill(); };
    motif(64, 64, 1.2); motif(192, 192, 1.2); motif(192, 64, 0.6); motif(64, 192, 0.6);
    g.fillStyle = 'rgba(190,160,110,0.18)'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 2, 256);
    return tex(c);
  },
  wallpaperGreen() {
    const [c, g] = canvas(256, 256); g.fillStyle = '#7f9b78'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(240,230,190,0.18)'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 10, 256);
    g.fillStyle = 'rgba(60,80,55,0.25)'; for (let x = 16; x < 256; x += 32) g.fillRect(x, 0, 3, 256);
    return tex(c);
  },
  plaster() {
    const [c, g] = canvas(256, 256); const N = makeNoise(2); const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; const v = 238 + (N(x / 30, y / 30, 4) - 0.5) * 16; img.data[i] = v; img.data[i + 1] = v - 3; img.data[i + 2] = v - 9; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); return tex(c);
  },
  carpet() {
    const [c, g] = canvas(256, 256); const N = makeNoise(21); const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; const n = N(x / 3, y / 3, 2) * 30 + N(x / 40, y / 40, 3) * 20; img.data[i] = 150 + n; img.data[i + 1] = 28 + n * 0.4; img.data[i + 2] = 40 + n * 0.4; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(230,180,80,0.8)'; g.lineWidth = 6; g.strokeRect(10, 10, 236, 236); g.lineWidth = 2; g.strokeRect(22, 22, 212, 212);
    return tex(c);
  },
  rug() {
    const [c, g] = canvas(512, 512);
    g.fillStyle = '#7a1f2c'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#e2b65a'; g.lineWidth = 14; g.strokeRect(20, 20, 472, 472);
    g.lineWidth = 4; g.strokeRect(46, 46, 420, 420);
    g.fillStyle = '#e2b65a';
    g.beginPath(); g.ellipse(256, 256, 120, 80, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#123a4a'; g.beginPath(); g.ellipse(256, 256, 100, 62, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e2b65a'; g.font = 'bold 70px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('G', 256, 260);
    for (const [x, y] of [[90, 90], [422, 90], [90, 422], [422, 422]]) { g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.fill(); }
    return tex(c);
  },
  grass() {
    const [c, g] = canvas(512, 512); const N = makeNoise(31); const img = g.createImageData(512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4; const n = N(x / 16, y / 16, 4); const s = (Math.sin(y * 0.05) > 0 ? 8 : 0); img.data[i] = 70 + n * 40 + s; img.data[i + 1] = 135 + n * 50 + s; img.data[i + 2] = 50 + n * 20; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); return tex(c);
  },
  gravel() {
    const [c, g] = canvas(256, 256); g.fillStyle = '#cbbd9f'; g.fillRect(0, 0, 256, 256); const r = rng(17);
    for (let i = 0; i < 1600; i++) { const s = 170 + r() * 70; g.fillStyle = `rgb(${s},${s - 10},${s - 30})`; g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 2.5, 0, Math.PI * 2); g.fill(); }
    return tex(c);
  },
  concrete() {
    const [c, g] = canvas(256, 256); const N = makeNoise(41); const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; const v = 150 + (N(x / 20, y / 20, 5) - 0.5) * 40; img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v + 4; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); g.strokeStyle = 'rgba(80,80,90,0.4)'; g.strokeRect(0, 0, 256, 256); return tex(c);
  },
  brick() {
    const [c, g] = canvas(256, 256); g.fillStyle = '#d8d0c4'; g.fillRect(0, 0, 256, 256); const r = rng(23);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { const off = (y % 2) * 32; const l = 40 + r() * 10; g.fillStyle = `hsl(10,45%,${l}%)`; g.fillRect(x * 64 + off + 2, y * 32 + 2, 60, 28); }
    return tex(c);
  },
  stone() { // rounded fieldstones in mortar
    const [c, g] = canvas(256, 256); g.fillStyle = '#8d8a84'; g.fillRect(0, 0, 256, 256); const r = rng(41);
    for (let row = 0; row < 7; row++) {
      let x = -r() * 30; const y = row * 37 + 4;
      while (x < 256) {
        const w = 30 + r() * 34, h = 28 + r() * 8, l = 52 + r() * 22, hue = 25 + r() * 25;
        for (const dx of [0, 256, -256]) {
          const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, `hsl(${hue},8%,${l + 10}%)`); gr.addColorStop(1, `hsl(${hue},8%,${l - 12}%)`);
          g.fillStyle = gr; g.beginPath(); g.roundRect(x + dx + 2, y, w - 4, h, 11); g.fill();
        }
        x += w;
      }
    }
    return tex(c);
  },
  snow() {
    const [c, g] = canvas(256, 256); const N = makeNoise(51); const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; const v = 240 + (N(x / 25, y / 25, 4) - 0.5) * 22; img.data[i] = v - 6; img.data[i + 1] = v - 2; img.data[i + 2] = 255; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); return tex(c);
  },
  logs() {
    const [c, g] = canvas(256, 256); const r = rng(61);
    for (let y = 0; y < 8; y++) { const l = 30 + r() * 10; const grd = g.createLinearGradient(0, y * 32, 0, y * 32 + 32); grd.addColorStop(0, `hsl(25,45%,${l - 10}%)`); grd.addColorStop(0.5, `hsl(25,50%,${l + 8}%)`); grd.addColorStop(1, `hsl(25,45%,${l - 12}%)`); g.fillStyle = grd; g.fillRect(0, y * 32, 256, 32); }
    return tex(c);
  },
  metal() {
    const [c, g] = canvas(256, 256); const N = makeNoise(71); const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; const v = 180 + (N(x / 2, y / 60, 3) - 0.5) * 30; img.data[i] = v; img.data[i + 1] = v + 2; img.data[i + 2] = v + 8; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); return tex(c);
  },
  hexfloor() {
    const [c, g] = canvas(256, 256); g.fillStyle = '#20242c'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(120,200,255,0.25)'; g.lineWidth = 2;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const cx = x * 48 + (y % 2) * 24, cy = y * 42; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); } g.closePath(); g.stroke(); }
    return tex(c);
  },
};

// text/sign texture
export function textTexture(text, o = {}) {
  const w = o.w || 512, h = o.h || 128;
  const [c, g] = canvas(w, h);
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = o.color || '#fff'; g.font = `${o.weight || 'bold'} ${o.size || 64}px ${o.font || "'Lilita One', 'Arial Black', sans-serif"}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.strokeW || 6; g.strokeText(text, w / 2, h / 2); }
  g.fillText(text, w / 2, h / 2);
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

// paint a framed "oil portrait" from a render (dataURL/canvas) or simple generated landscape
export function landscapeTexture(seed = 1, kind = 'land') {
  const [c, g] = canvas(256, 320); const r = rng(seed);
  const sky = g.createLinearGradient(0, 0, 0, 200);
  if (kind === 'sunset') { sky.addColorStop(0, '#f6a36b'); sky.addColorStop(1, '#f7d9a6'); } else if (kind === 'sea') { sky.addColorStop(0, '#7fb6d9'); sky.addColorStop(1, '#d8ecf2'); } else { sky.addColorStop(0, '#9cc3d8'); sky.addColorStop(1, '#efe6cc'); }
  g.fillStyle = sky; g.fillRect(0, 0, 256, 320);
  if (kind === 'sea') { g.fillStyle = '#3e7fa8'; g.fillRect(0, 200, 256, 120); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(90, 200); g.lineTo(130, 120); g.lineTo(130, 200); g.fill(); g.fillStyle = '#5a3a24'; g.fillRect(80, 200, 70, 14); }
  else {
    for (let i = 0; i < 3; i++) { g.fillStyle = ['#7c9a6a', '#5e7f52', '#465f3e'][i]; g.beginPath(); g.moveTo(0, 200 + i * 30); for (let x = 0; x <= 256; x += 16) g.lineTo(x, 180 + i * 35 - Math.sin(x * 0.03 + i + r() * 0.5) * 30); g.lineTo(256, 320); g.lineTo(0, 320); g.fill(); }
    g.fillStyle = '#f3e7c0'; g.beginPath(); g.arc(190, 70, 22, 0, Math.PI * 2); g.fill();
  }
  // brush texture
  g.globalAlpha = 0.08; for (let i = 0; i < 400; i++) { g.fillStyle = r() > 0.5 ? '#fff' : '#000'; g.fillRect(r() * 256, r() * 320, 6, 2); } g.globalAlpha = 1;
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

export function waterNormal() {
  if (cache.has('waternormal')) return cache.get('waternormal');
  const [c, g] = canvas(256, 256); const N = makeNoise(91); const img = g.createImageData(256, 256);
  const hgt = (x, y) => N(x / 20, y / 20, 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4;
    const dx = (hgt(x + 1, y) - hgt(x - 1, y)) * 4, dy = (hgt(x, y + 1) - hgt(x, y - 1)) * 4;
    const l = Math.hypot(dx, dy, 1);
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = tex(c, [1, 1], false); cache.set('waternormal', t); return t;
}

// leaf-cluster height/brightness map (R) for triplanar foliage shading
export function leafTex() {
  if (cache.has('leafh')) return cache.get('leafh');
  const S = 256; const [c, g] = canvas(S, S); const r = rng(77);
  g.fillStyle = 'rgb(70,70,70)'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) {
    const x = r() * S, y = r() * S, a = r() * Math.PI, l = 9 + r() * 10, w = l * (0.45 + r() * 0.2);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const cx = x + ox, cy = y + oy; if (cx < -l || cx > S + l || cy < -l || cy > S + l) continue;
      g.save(); g.translate(cx, cy); g.rotate(a);
      const gr = g.createRadialGradient(-l * 0.25, -w * 0.25, 1, 0, 0, l);
      const b = 150 + r() * 105; gr.addColorStop(0, `rgb(${b},${b},${b})`); gr.addColorStop(1, 'rgb(40,40,40)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, l, w, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  const t = tex(c, [1, 1], false); cache.set('leafh', t); return t;
}
