import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadSculpts, sculptMesh } from './engine/sculpts.js';
import { Character } from './game/character.js';
import { CATS } from './sculpt/cast.js';
import { Cat } from './game/cat.js';

const params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d8c9b0');
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100);
const sun = new THREE.DirectionalLight('#fff2dd', 2.2); sun.position.set(3, 6, 5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -6; sun.shadow.camera.right = 6; sun.shadow.camera.top = 6; sun.shadow.camera.bottom = -6; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
scene.add(sun, new THREE.HemisphereLight('#fff6e8', '#7a6650', 0.6));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#c9b89b', roughness: 0.8 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

await loadSculpts();
const list = (params.get('cast') || 'agent,guard,waiter,chef,goldbottom,guestA,ladyA').split(',');
const chars = [];
const spacing = 0.95;
list.forEach((k, i) => {
  const c = new Character(k);
  c.root.position.x = (i - (list.length - 1) / 2) * spacing;
  if (params.get('turn')) c.root.rotation.y = +params.get('turn');
  scene.add(c.root); chars.push(c);
  const act = params.get('act'); if (act) c.play(act);
  const sp = +params.get('speed') || 0; c.setMove(sp, params.get('style') || 'walk');
  if (params.get('expr')) c.setExpression(params.get('expr'), 100);
});
if (params.get('cats')) {
  ['muffins', 'duchess', 'noodle'].forEach((k, i) => { const c = new Cat(k); c.root.position.set(-1 + i, 0, 1); scene.add(c.root); chars.push(c); if (params.get('catact')) c.play(params.get('catact')); });
}
const zoom = +params.get('zoom') || 1;
const fy = +params.get('fy') || 0.9;
const dist = (list.length * spacing * 1.25 + 1.5) / zoom;
cam.position.set(+params.get('cx') || 0, fy + 0.3 / zoom, dist);
cam.lookAt(+params.get('cx') || 0, fy, 0);
if (params.get('rag')) {
  chars.forEach((c, i) => c.startRagdoll(new THREE.Vector3((Math.random() - 0.5) * 3, 3, -2)));
}
let last = performance.now(); let frames = 0;
const tSim = +params.get('t') || 1.0;
// simulate fixed time for deterministic screenshot
for (let i = 0; i < tSim * 60; i++) chars.forEach(c => c.update(1 / 60, cam.position));
function loop() {
  const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!params.get('still')) chars.forEach(c => c.update(dt, cam.position));
  renderer.render(scene, cam); frames++;
  requestAnimationFrame(loop);
}
loop();
window.__ready = true;
