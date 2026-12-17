import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uVig: { value: 0.55 }, uSat: { value: 1.1 }, uTint: { value: new THREE.Vector3(1.02, 1.0, 0.96) },
    uFlash: { value: 0 }, uFlashCol: { value: new THREE.Vector3(1, 1, 1) }, uSnoop: { value: 0 }, uTime: { value: 0 }, uRed: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uVig, uSat, uFlash, uSnoop, uTime, uRed; uniform vec3 uTint, uFlashCol; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299,0.587,0.114));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb *= uTint;
      // gentle s-curve
      c.rgb = mix(c.rgb, c.rgb*c.rgb*(3.0-2.0*c.rgb), 0.18);
      vec2 d = vUv - 0.5;
      float v = smoothstep(0.95, 0.25, length(d * vec2(1.15, 1.0)) * 1.1);
      c.rgb *= mix(1.0, v, uVig);
      // snoop (agent sense): cool desaturated world
      vec3 sn = vec3(l) * vec3(0.55, 0.68, 0.85);
      c.rgb = mix(c.rgb, sn, uSnoop * 0.75);
      // alarm pulse at the edges
      float edge = smoothstep(0.25, 0.75, length(d) * 1.3);
      c.rgb = mix(c.rgb, vec3(1.0, 0.15, 0.1), uRed * edge * (0.35 + 0.25 * sin(uTime * 8.0)));
      c.rgb = mix(c.rgb, uFlashCol, uFlash);
      gl_FragColor = c;
    }`,
};

export class Renderer {
  constructor(container) {
    this.container = container;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(r.domElement);
    r.domElement.id = 'game-canvas';
    const pm = new THREE.PMREMGenerator(r);
    this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.quality = 'high';
    this.dprMax = Math.min(window.devicePixelRatio || 1, 1.5);
    this.composer = null; this.passes = {};
    this.scene = null; this.camera = null; this.vmScene = null; this.vmCamera = null;
    this.size = new THREE.Vector2();
    window.addEventListener('resize', () => this.resize());
  }

  setup(scene, camera, vmScene, vmCamera) {
    this.scene = scene; this.camera = camera; this.vmScene = vmScene; this.vmCamera = vmCamera;
    const c = this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 }));
    const rp = new RenderPass(scene, camera);
    c.addPass(rp);
    const vp = new RenderPass(vmScene, vmCamera); vp.clear = false; vp.clearDepth = true;
    c.addPass(vp);
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.25, 0.35, 2.2);
    c.addPass(bloom);
    c.addPass(new OutputPass());
    const grade = new ShaderPass(GradeShader);
    c.addPass(grade);
    const fxaa = new ShaderPass(FXAAShader);
    c.addPass(fxaa);
    this.passes = { rp, vp, bloom, grade, fxaa };
    this.setQuality(this.quality);
    this.resize();
  }

  setScene(scene, camera) { this.scene = scene; this.camera = camera; this.passes.rp.scene = scene; this.passes.rp.camera = camera; }

  setQuality(q) {
    this.quality = q;
    const r = this.renderer;
    r.shadowMap.enabled = q !== 'low';
    if (this.passes.bloom) this.passes.bloom.enabled = q !== 'low';
    this.pixelRatio = q === 'high' ? Math.min(this.dprMax, 1.25) : (q === 'medium' ? 1 : 0.75);
    this.resize();
    if (this.scene) this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio || 1);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.pixelRatio || 1);
      this.composer.setSize(w, h);
      const pr = this.renderer.getPixelRatio();
      this.passes.fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
      this.passes.bloom.resolution.set(w * pr * 0.5, h * pr * 0.5);
    }
    for (const cam of [this.camera, this.vmCamera]) if (cam) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
    this.size.set(w, h);
  }

  get grade() { return this.passes.grade.material.uniforms; }

  render(dt) {
    this.grade.uTime.value += dt;
    this.composer.render(dt);
  }
}
