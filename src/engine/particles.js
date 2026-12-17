// Lightweight billboard particle system (one InstancedMesh per sprite atlas).
import * as THREE from 'three';

function atlas() {
  // 4x4 atlas of soft sprites: 0 puff, 1 spark, 2 star, 3 confetti, 4 bubble, 5 Z, 6 heart, 7 note, 8 drop, 9 ring, 10 question, 11 exclaim, 12 sweat, 13 coin, 14 snow, 15 smoke
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 4; const g = c.getContext('2d');
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); fn(); g.restore(); };
  const rg = (r0, r1, stops) => { const gr = g.createRadialGradient(0, 0, r0, 0, 0, r1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  cell(0, () => { g.fillStyle = rg(0, 60, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]); g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); });
  cell(1, () => { g.fillStyle = rg(0, 50, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]); g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); });
  cell(2, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 22 : 54; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); });
  cell(3, () => { g.fillStyle = '#fff'; g.fillRect(-26, -14, 52, 28); });
  cell(4, () => { g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(-16, -16, 10, 0, 7); g.fill(); });
  cell(5, () => { g.fillStyle = '#fff'; g.font = 'bold 96px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, 4); });
  cell(6, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(-60, -5, -30, -55, 0, -22); g.bezierCurveTo(30, -55, 60, -5, 0, 40); g.fill(); });
  cell(7, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-12, 28, 22, 16, -0.4, 0, 7); g.fill(); g.fillRect(4, -44, 9, 72); g.beginPath(); g.moveTo(13, -44); g.quadraticCurveTo(50, -30, 36, 0); g.quadraticCurveTo(40, -24, 13, -24); g.fill(); });
  cell(8, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -50); g.quadraticCurveTo(40, 10, 0, 44); g.quadraticCurveTo(-40, 10, 0, -50); g.fill(); });
  cell(9, () => { g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.stroke(); });
  cell(10, () => { g.fillStyle = '#fff'; g.font = 'bold 110px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 6); });
  cell(11, () => { g.fillStyle = '#fff'; g.font = 'bold 110px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, 6); });
  cell(12, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(30, 10, 0, 36); g.quadraticCurveTo(-30, 10, 0, -40); g.fill(); });
  cell(13, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.font = 'bold 64px Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 4); });
  cell(14, () => { g.fillStyle = rg(0, 40, [[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]); g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); });
  cell(15, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * 7, r = 26; g.fillStyle = rg(0, 34, [[0, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]); g.save(); g.translate(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); g.restore(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const MAX = 2000;
export class Particles {
  constructor(scene) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const tile = new Float32Array(MAX * 4), col = new Float32Array(MAX * 4);
    geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 4));
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 4));
    const mk = (blending) => new THREE.ShaderMaterial({
      uniforms: { map: { value: this.tex || (this.tex = atlas()) } },
      transparent: true, depthWrite: false, blending,
      vertexShader: `
        attribute vec4 aTile; attribute vec4 aCol; varying vec2 vUv; varying vec4 vCol;
        void main(){
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float sz = length(instanceMatrix[0].xyz); float rot = aTile.y;
          vec2 p = position.xy; p = vec2(p.x*cos(rot)-p.y*sin(rot), p.x*sin(rot)+p.y*cos(rot)) * sz;
          if (aTile.z > 0.5) { p *= vec2(1.0, 0.6); }
          vec4 mv = modelViewMatrix * vec4(ip, 1.0); mv.xy += p;
          gl_Position = projectionMatrix * mv;
          float t = aTile.x; vUv = (uv + vec2(mod(t, 4.0), 3.0 - floor(t / 4.0))) / 4.0; vCol = aCol;
        }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
        void main(){ vec4 c = texture2D(map, vUv); gl_FragColor = vec4(vCol.rgb * c.rgb, c.a * vCol.a); if (gl_FragColor.a < 0.01) discard; }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, mk(THREE.NormalBlending), MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 10;
    scene.add(this.mesh);
    this.p = [];
    this.tileA = tile; this.colA = col;
    this._m = new THREE.Matrix4();
  }
  setScene(scene) { scene.add(this.mesh); this.p.length = 0; }
  emit(o) {
    const n = o.n || 1;
    for (let i = 0; i < n; i++) {
      if (this.p.length >= MAX) this.p.shift();
      const sp = o.spread ?? 0.5;
      const dir = o.dir || [0, 1, 0];
      const v = new THREE.Vector3(dir[0] + (Math.random() - 0.5) * sp * 2, dir[1] + (Math.random() - 0.5) * sp * 2, dir[2] + (Math.random() - 0.5) * sp * 2).multiplyScalar((o.speed ?? 2) * (0.6 + Math.random() * 0.8));
      const pos = new THREE.Vector3(...(Array.isArray(o.pos) ? o.pos : [o.pos.x, o.pos.y, o.pos.z]));
      if (o.box) pos.add(new THREE.Vector3((Math.random() - 0.5) * o.box[0], (Math.random() - 0.5) * o.box[1], (Math.random() - 0.5) * o.box[2]));
      const cols = o.colors || [o.color || '#ffffff'];
      const c = new THREE.Color(cols[Math.floor(Math.random() * cols.length)]);
      this.p.push({
        pos, v, life: (o.life ?? 1) * (0.7 + Math.random() * 0.6), age: 0, tile: o.tile ?? 0,
        size: (o.size ?? 0.3) * (0.7 + Math.random() * 0.6), grow: o.grow ?? 1, g: o.gravity ?? 0, drag: o.drag ?? 1.5,
        rot: Math.random() * 6.28, vr: (o.spin ?? 0) * (Math.random() - 0.5) * 2, col: c, a: o.alpha ?? 1, flat: o.flat ? 1 : 0, floor: o.floor ?? -100, fade: o.fade ?? 0.3,
      });
    }
  }
  update(dt) {
    const m = this._m; let k = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const p = this.p[i];
      p.age += dt;
      if (p.age >= p.life) { this.p.splice(i, 1); continue; }
      p.v.y -= p.g * dt; p.v.multiplyScalar(Math.exp(-p.drag * dt));
      p.pos.addScaledVector(p.v, dt);
      if (p.pos.y < p.floor) { p.pos.y = p.floor; p.v.y *= -0.3; p.v.x *= 0.5; p.v.z *= 0.5; }
      p.rot += p.vr * dt;
    }
    for (const p of this.p) {
      const t = p.age / p.life;
      const s = p.size * (1 + (p.grow - 1) * t) * (t < 0.1 ? t / 0.1 : 1);
      m.makeScale(s, s, s); m.setPosition(p.pos);
      this.mesh.setMatrixAt(k, m);
      this.tileA[k * 4] = p.tile; this.tileA[k * 4 + 1] = p.rot; this.tileA[k * 4 + 2] = p.flat;
      const a = p.a * (t > 1 - p.fade ? (1 - t) / p.fade : 1);
      this.colA[k * 4] = p.col.r; this.colA[k * 4 + 1] = p.col.g; this.colA[k * 4 + 2] = p.col.b; this.colA[k * 4 + 3] = a;
      k++;
    }
    this.mesh.count = k;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.geometry.attributes.aTile.needsUpdate = true; this.mesh.geometry.attributes.aCol.needsUpdate = true;
  }
  // presets
  puff(pos, n = 10, color = '#ffffff', size = 0.5) { this.emit({ pos, n, tile: 0, color, size, speed: 1.6, spread: 1, life: 0.8, grow: 2, drag: 3 }); }
  smoke(pos, n = 6, color = '#7a7a80') { this.emit({ pos, n, tile: 15, color, size: 0.6, speed: 0.8, dir: [0, 1, 0], spread: 0.4, life: 1.8, grow: 2.5, drag: 1, alpha: 0.7 }); }
  sparks(pos, n = 20, colors = ['#fff6a0', '#ffd23f', '#7fe7ff']) { this.emit({ pos, n, tile: 1, colors, size: 0.12, speed: 5, spread: 1, life: 0.5, gravity: 9, drag: 1 }); }
  stars(pos, n = 8) { this.emit({ pos, n, tile: 2, colors: ['#ffd23f', '#fff4b0'], size: 0.22, speed: 2.5, spread: 1, life: 0.9, gravity: 2, spin: 6 }); }
  confetti(pos, n = 80) { this.emit({ pos, n, tile: 3, colors: ['#ff5a5f', '#ffd23f', '#3ecf8e', '#4aa8ff', '#c77dff', '#ffffff'], size: 0.12, speed: 7, dir: [0, 1.2, 0], spread: 0.8, life: 2.6, gravity: 6, drag: 1.6, spin: 12, floor: pos.y !== undefined ? -100 : -100 }); }
  splash(pos, n = 30) { this.emit({ pos, n, tile: 8, colors: ['#bfeaff', '#ffffff'], size: 0.14, speed: 5, dir: [0, 1.4, 0], spread: 0.7, life: 0.9, gravity: 12, drag: 0.5 }); this.emit({ pos, n: 3, tile: 9, color: '#ffffff', size: 0.4, speed: 0, life: 0.8, grow: 5, alpha: 0.6, flat: true }); }
  bubbles(pos, n = 4) { this.emit({ pos, n, tile: 4, colors: ['#bff0ff', '#ffffff'], size: 0.1, speed: 0.6, dir: [0, 1, 0], spread: 0.3, life: 1.6, gravity: -0.6, drag: 1 }); }
  zzz(pos) { this.emit({ pos, n: 1, tile: 5, color: '#cfe0ff', size: 0.18, speed: 0.5, dir: [0.4, 1, 0], spread: 0.1, life: 2.2, grow: 1.8, drag: 0.2 }); }
  hearts(pos, n = 5) { this.emit({ pos, n, tile: 6, colors: ['#ff5a7a', '#ff8fa8'], size: 0.2, speed: 1.2, dir: [0, 1, 0], spread: 0.5, life: 1.4, gravity: -0.5, drag: 1 }); }
  notes(pos, n = 1, colors = ['#ffd23f', '#7fe7ff', '#ff8fa8']) { this.emit({ pos, n, tile: 7, colors, size: 0.22, speed: 0.9, dir: [0.3, 1, 0], spread: 0.3, life: 1.8, gravity: -0.3, drag: 0.8, spin: 1 }); }
  coins(pos, n = 12) { this.emit({ pos, n, tile: 13, colors: ['#ffd23f', '#f6b93b'], size: 0.18, speed: 4, dir: [0, 1.5, 0], spread: 0.6, life: 1.2, gravity: 12, drag: 0.5, spin: 3 }); }
  sweat(pos) { this.emit({ pos, n: 1, tile: 12, color: '#9fdcff', size: 0.09, speed: 1.2, dir: [0, 0.6, 0], spread: 0.8, life: 0.6, gravity: 6 }); }
  snow(pos, area = 30, n = 6) { this.emit({ pos, n, tile: 14, color: '#ffffff', size: 0.07, speed: 0.4, dir: [0.2, -1, 0.1], spread: 0.3, life: 6, box: [area, 2, area], drag: 0, alpha: 0.9 }); }
  boom(pos) {
    this.emit({ pos, n: 24, tile: 0, colors: ['#ffd23f', '#ff8a2a', '#ff5a3a'], size: 0.9, speed: 6, spread: 1, life: 0.6, grow: 2, drag: 4 });
    this.emit({ pos, n: 14, tile: 15, colors: ['#5a5a60', '#8a8a90'], size: 1.2, speed: 2.5, spread: 1, dir: [0, 0.8, 0], life: 2.2, grow: 2.5, drag: 1.5, alpha: 0.8 });
    this.sparks(pos, 30);
  }
}
