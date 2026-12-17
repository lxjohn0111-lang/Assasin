import * as THREE from 'three';
import { getTex } from '../engine/textures.js';

const cache = new Map();
export function mat(name, o = {}) {
  const key = name + JSON.stringify(o);
  if (cache.has(key)) return cache.get(key);
  let m;
  const S = (p) => new THREE.MeshStandardMaterial(p);
  const rep = o.rep || [1, 1];
  switch (name) {
    case 'gold': m = S({ color: '#e7b448', roughness: 0.28, metalness: 1, envMapIntensity: 1.3 }); break;
    case 'brass': m = S({ color: '#c99a4a', roughness: 0.35, metalness: 1 }); break;
    case 'chrome': m = S({ color: '#e6e9ee', roughness: 0.12, metalness: 1 }); break;
    case 'steel': m = S({ color: '#aeb4bc', roughness: 0.35, metalness: 0.9 }); break;
    case 'darksteel': m = S({ color: '#4a4f58', roughness: 0.45, metalness: 0.8 }); break;
    case 'white': m = S({ color: '#f4f1ea', roughness: 0.55 }); break;
    case 'offwhite': m = S({ color: '#ebe4d6', roughness: 0.65 }); break;
    case 'cream': m = S({ color: '#efe2c8', roughness: 0.7 }); break;
    case 'black': m = S({ color: '#1c1c22', roughness: 0.5 }); break;
    case 'gloss': m = S({ color: o.color || '#16161a', roughness: 0.12, metalness: 0.1 }); break;
    case 'wood': m = S({ color: '#9a6a43', roughness: 0.55 }); break;
    case 'darkwood': m = S({ color: '#5a3622', roughness: 0.45 }); break;
    case 'lightwood': m = S({ color: '#c9a274', roughness: 0.6 }); break;
    case 'velvet': m = S({ color: o.color || '#7a1f33', roughness: 0.9 }); break;
    case 'fabric': m = S({ color: o.color || '#c9a227', roughness: 0.9 }); break;
    case 'plastic': m = S({ color: o.color || '#e8574a', roughness: 0.4 }); break;
    case 'paint': m = S({ color: o.color || '#ffffff', roughness: o.rough ?? 0.7, metalness: o.metal ?? 0 }); break;
    case 'glass': m = new THREE.MeshPhysicalMaterial({ color: o.color || '#cfe8f2', roughness: 0.05, metalness: 0, transparent: true, opacity: o.opacity ?? 0.28, envMapIntensity: 1.5, depthWrite: false }); break;
    case 'crystal': m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.0, metalness: 0, transparent: true, opacity: 0.55, emissive: '#fff4d8', emissiveIntensity: 0.6, envMapIntensity: 2 }); break;
    case 'bulb': m = new THREE.MeshBasicMaterial({ color: o.color || '#fff3d0' }); break;
    case 'emissive': m = S({ color: '#000', emissive: o.color || '#ffe9b0', emissiveIntensity: o.i ?? 2.5 }); break;
    case 'screen': m = S({ color: '#000', emissive: o.color || '#5fd0ff', emissiveIntensity: 1.2, roughness: 0.2 }); break;
    case 'hedge': m = S({ color: '#3f7d3a', roughness: 0.95 }); break;
    case 'leaf': m = S({ color: o.color || '#4f9a45', roughness: 0.85 }); break;
    case 'bark': m = S({ color: '#6b4a32', roughness: 0.95 }); break;
    case 'water': m = new THREE.MeshPhysicalMaterial({ color: o.color || '#3fb7d6', roughness: 0.05, metalness: 0, transmission: 0, transparent: true, opacity: 0.82, envMapIntensity: 1.6 }); break;
    case 'tex': {
      m = S({ map: getTex(o.tex, rep), roughness: o.rough ?? 0.6, metalness: o.metal ?? 0, color: o.color || '#ffffff' });
      break;
    }
    case 'ceramic': m = S({ color: o.color || '#f6f4ef', roughness: 0.25 }); break;
    case 'rubber': m = S({ color: o.color || '#222', roughness: 0.9 }); break;
    case 'red': m = S({ color: '#c0392b', roughness: 0.5 }); break;
    case 'shadow': m = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }); break;
    default: m = S({ color: o.color || '#ccc', roughness: 0.6 });
  }
  cache.set(key, m);
  return m;
}

let blobTex = null;
export function blobShadowMat() {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
  }
  return new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.8 });
}
