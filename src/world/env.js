// Sky dome, sun / fill lights, fog, distant scenery and water surfaces.
import * as THREE from 'three';
import { waterNormal } from '../engine/textures.js';

export const ENVS = {
  day: { top: '#5fa8e6', mid: '#a9d4f0', bottom: '#f6e3c4', sun: '#fff1d6', sunI: 2.6, sunDir: [-0.45, 0.78, 0.4], hemiSky: '#cfe6ff', hemiGround: '#b59a74', hemiI: 0.9, amb: 0.15, fog: '#d7e6ee', fogD: [60, 190], exposure: 1.0, clouds: true, tint: [1.03, 1.0, 0.95], sat: 1.12 },
  night: { top: '#0b1630', mid: '#1b2c58', bottom: '#4a3a6a', sun: '#9fb8ff', sunI: 0.9, sunDir: [0.3, 0.8, -0.4], hemiSky: '#5a6ea8', hemiGround: '#2a2238', hemiI: 0.55, amb: 0.22, fog: '#1a2340', fogD: [40, 160], exposure: 1.15, stars: true, moon: true, tint: [0.95, 0.98, 1.08], sat: 1.15 },
  snow: { top: '#7fa9d8', mid: '#c9dcef', bottom: '#f4f6fa', sun: '#fff6ea', sunI: 2.2, sunDir: [0.5, 0.65, 0.35], hemiSky: '#e6f0ff', hemiGround: '#c8d0dc', hemiI: 1.0, amb: 0.2, fog: '#dfe8f2', fogD: [45, 170], exposure: 1.0, clouds: true, snow: true, tint: [0.98, 1.0, 1.04], sat: 1.05 },
  sunset: { top: '#3d4f9a', mid: '#e98a6a', bottom: '#ffd08a', sun: '#ffb070', sunI: 2.4, sunDir: [0.7, 0.35, -0.5], hemiSky: '#ffc8a8', hemiGround: '#6a4a5a', hemiI: 0.8, amb: 0.18, fog: '#e8a888', fogD: [70, 220], exposure: 1.05, clouds: true, tint: [1.06, 0.98, 0.92], sat: 1.15 },
  hq: { top: '#2a3a5a', mid: '#3a4a6a', bottom: '#5a5a6a', sun: '#ffe2b8', sunI: 1.6, sunDir: [0.3, 0.9, 0.5], hemiSky: '#ffe9c8', hemiGround: '#5a4a3a', hemiI: 0.8, amb: 0.3, fog: '#2a2a35', fogD: [30, 80], exposure: 1.05, tint: [1.04, 1.0, 0.96], sat: 1.1 },
};

export function buildSky(env) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const sd = new THREE.Vector3(...env.sunDir).normalize();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(env.top) }, mid: { value: new THREE.Color(env.mid) }, bottom: { value: new THREE.Color(env.bottom) }, sunDir: { value: sd }, sunCol: { value: new THREE.Color(env.sun) }, stars: { value: env.stars ? 1 : 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top, mid, bottom, sunCol, sunDir; uniform float stars; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        float y = vP.y;
        vec3 c = y > 0.0 ? mix(mid, top, pow(smoothstep(0.0, 0.7, y), 0.8)) : mix(mid, bottom, smoothstep(0.0, -0.25, y));
        c = mix(c, bottom, (1.0 - smoothstep(0.0, 0.18, abs(y))) * 0.55);
        float s = max(dot(vP, normalize(sunDir)), 0.0);
        c += sunCol * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.25);
        if (stars > 0.5 && y > 0.05) { vec3 q = floor(vP * 240.0); float st = step(0.9965, h(q)); c += vec3(st) * smoothstep(0.05, 0.4, y) * 0.9; }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(geo, m); sky.renderOrder = -10; sky.frustumCulled = false;
  g.add(sky);
  if (env.clouds) {
    const tex = cloudTex();
    const cm = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: env.snow ? 0.7 : 0.9, color: env.snow ? '#f4f6fa' : '#ffffff' });
    const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2, d = 160 + R() * 150, y = 45 + R() * 50;
      const sp = new THREE.Sprite(cm); sp.position.set(Math.cos(a) * d, y, Math.sin(a) * d);
      const s = 40 + R() * 50; sp.scale.set(s * 1.8, s * 0.7, 1); g.add(sp);
    }
  }
  if (env.moon) {
    const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#f4f0dc', fog: false }));
    moon.position.copy(sd).multiplyScalar(330); moon.lookAt(0, 0, 0); g.add(moon);
  }
  return g;
}
function cloudTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = 40 + Math.random() * 176, y = 50 + Math.random() * 40, r = 22 + Math.random() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildLights(scene, env) {
  const hemi = new THREE.HemisphereLight(env.hemiSky, env.hemiGround, env.hemiI); scene.add(hemi);
  const amb = new THREE.AmbientLight('#ffffff', env.amb); scene.add(amb);
  const sun = new THREE.DirectionalLight(env.sun, env.sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const S = 26; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 140 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  sun.shadow.camera.layers.enable(1);
  scene.add(sun); scene.add(sun.target);
  const dir = new THREE.Vector3(...env.sunDir).normalize();
  return {
    hemi, amb, sun,
    follow(p) { // keep the shadow frustum around the player, snapped to texels to avoid shimmer
      const tx = 2 * S / 2048;
      const cx = Math.round(p.x / tx) * tx, cz = Math.round(p.z / tx) * tx;
      sun.target.position.set(cx, 0, cz);
      sun.position.set(cx + dir.x * 60, dir.y * 60, cz + dir.z * 60);
    },
  };
}

export function waterMaterial(color = '#3fb7d6', o = {}) {
  const n = waterNormal().clone(); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.repeat.set(o.rep || 4, o.rep || 4); n.needsUpdate = true;
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, metalness: 0.0, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: o.opacity ?? 0.85, envMapIntensity: 1.4, clearcoat: 0.6 });
  m.userData.tick = (t) => { n.offset.set(t * 0.02, t * 0.013); };
  return m;
}

export function hills(color = '#7fa66a', far = 230, seed = 3, height = 30) {
  const pts = []; const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(seed);
  const N = 64; const geo = new THREE.BufferGeometry(); const pos = []; const idx = [];
  const hs = []; for (let i = 0; i <= N; i++) hs.push(8 + R() * height);
  for (let i = 0; i < N; i++) hs[i] = (hs[(i - 1 + N) % N] + hs[i] * 2 + hs[(i + 1) % N]) / 4; hs[N] = hs[0];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; pos.push(Math.cos(a) * far, -2, Math.sin(a) * far, Math.cos(a) * far * 0.98, hs[i], Math.sin(a) * far * 0.98); }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  void pts;
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }));
  return m;
}
