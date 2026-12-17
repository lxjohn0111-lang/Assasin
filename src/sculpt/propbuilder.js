// Sculpted items & organic props (baked with the same SDF pipeline).
// Local origin = grip point for held items; +Y up; items point along +Z (forward) when held.
import { sphere, ellipsoid, roundCone, capsule, rbox, torus, cyl, chain, bezierTube, union, subtract, intersect } from './sdf.js';
import { M } from './charbuilder.js';

const R90 = Math.PI / 2;

export const ITEM_PALETTES = {
  banana: { x1: '#f6d33c', dark: '#5a3b1c', x2: '#9bbf3a' },
  fish: { x1: '#7fb2d6', x2: '#d7ecf7', dark: '#111' },
  poison: { x1: '#57d65a', x2: '#2b7a2e', white: '#f4f1e8', dark: '#222', gold: '#8a6b3a' },
  taser: { x1: '#f6c42a', dark: '#22242a', x2: '#6fd8ff', gold: '#d0d4da' },
  pan: { dark: '#2a2a2e', x1: '#6b3e26', gold: '#b9bcc2' },
  wrench: { gold: '#c9ced6', x1: '#d94a3d' },
  coin: { gold: '#f2c14e' },
  rocketfizz: { x1: '#2b6b3a', gold: '#f2c14e', accent: '#e8574a', white: '#f6f2ea', dark: '#222' },
  screwdriver: { gold: '#c9ced6', x1: '#e8574a', dark: '#222' },
  cloche: { gold: '#d7dade', white: '#f6f4ef' },
  rifle: { dark: '#2a2c33', x1: '#7a4a2a', gold: '#9aa0aa', x2: '#3a3d46', accent: '#e8574a' },
  keycard: { white: '#f6f4ef', x1: '#e8574a', gold: '#f2c14e' },
  duck: { x1: '#ffd23f', accent: '#ff8a2a', dark: '#111' },
  camera: { dark: '#2a2a30', x1: '#e8574a', white: '#f4f4f4', gold: '#c9ced6' },
  fuel: { x1: '#e8574a', dark: '#222', gold: '#f2c14e' },
  magnet: { x1: '#e8574a', gold: '#c9ced6' },
  cake: { white: '#fff6ec', x1: '#f5a3c0', accent: '#e8574a', x2: '#7a4a2a' },
};

export function buildItem(kind) {
  switch (kind) {
    case 'banana': {
      const t = bezierTube([0, 0.0, -0.09], [0, 0.07, 0.0], [0, 0.0, 0.09], 0.012, (t) => 0.012 + Math.sin(t * Math.PI) * 0.022, 14, { mat: M.X1, k: 0.01 });
      return union([t, capsule([0, 0.0, -0.095], [0, -0.012, -0.11], 0.006, { mat: M.DARK }), sphere([0, 0.0, 0.093], 0.008, { mat: M.DARK })], 0.006);
    }
    case 'peel': {
      const parts = [];
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * Math.PI * 2 + 0.4;
        parts.push(bezierTube([0, 0.03, 0], [Math.cos(a) * 0.05, 0.03, Math.sin(a) * 0.05], [Math.cos(a) * 0.1, 0.005, Math.sin(a) * 0.1], 0.016, 0.01, 8, { mat: M.X1 }));
      }
      parts.push(sphere([0, 0.03, 0], 0.024, { mat: M.X1 }));
      parts.push(capsule([0, 0.04, 0], [0, 0.07, 0.01], 0.007, { mat: M.DARK }));
      return union(parts, 0.012);
    }
    case 'fish': {
      return union([
        ellipsoid([0, 0, 0.02], [0.035, 0.06, 0.12], { mat: M.X1 }),
        subtract(rbox([0, 0, -0.12], [0.008, 0.07, 0.04], 0.006, { mat: M.X1, rot: [0, 0, 0] }), [sphere([0, 0, -0.19], 0.07)], 0.01),
        ellipsoid([0, -0.02, 0.04], [0.03, 0.035, 0.09], { mat: M.X2 }),
        rbox([0, 0.055, 0.02], [0.006, 0.02, 0.05], 0.005, { mat: M.X1 }),
        sphere([0.03, 0.015, 0.1], 0.01, { mat: M.DARK }), sphere([-0.03, 0.015, 0.1], 0.01, { mat: M.DARK }),
      ], 0.015);
    }
    case 'poison': {
      const body = union([
        cyl([0, 0.06, 0], 0.045, 0.06, 0.02, { mat: M.X1 }),
        roundCone([0, 0.11, 0], [0, 0.155, 0], 0.035, 0.016, { mat: M.X1 }),
        cyl([0, 0.175, 0], 0.019, 0.02, 0.006, { mat: M.GOLD }),
      ], 0.02);
      const label = rbox([0, 0.06, 0.04], [0.032, 0.03, 0.008], 0.006, { mat: M.WHITE });
      const skull = union([sphere([0, 0.066, 0.049], 0.013, { mat: M.DARK }), rbox([0, 0.05, 0.048], [0.008, 0.006, 0.004], 0.002, { mat: M.DARK })], 0.003);
      return union([body, label, skull], 0.002);
    }
    case 'taser': {
      return union([
        rbox([0, 0.0, 0.0], [0.022, 0.05, 0.03], 0.012, { rot: [0.25, 0, 0], mat: M.DARK }), // grip
        rbox([0, 0.05, 0.06], [0.028, 0.032, 0.09], 0.016, { mat: M.X1 }), // body
        rbox([0, 0.055, 0.155], [0.024, 0.024, 0.012], 0.008, { mat: M.DARK }),
        capsule([0.012, 0.06, 0.16], [0.012, 0.06, 0.18], 0.004, { mat: M.GOLD }),
        capsule([-0.012, 0.06, 0.16], [-0.012, 0.06, 0.18], 0.004, { mat: M.GOLD }),
        rbox([0, 0.085, 0.04], [0.012, 0.006, 0.03], 0.004, { mat: M.X2 }),
        torus([0, 0.012, 0.035], 0.016, 0.005, { rot: [0, 0, R90], mat: M.DARK }),
      ], 0.008);
    }
    case 'pan': {
      const dish = subtract(cyl([0, 0.0, 0.2], 0.13, 0.022, 0.018, { mat: M.DARK }), [cyl([0, 0.02, 0.2], 0.115, 0.022, 0.012, { mat: M.GOLD })], 0.006);
      return union([dish, capsule([0, 0, -0.05], [0, 0.01, 0.08], 0.014, { mat: M.X1 }), capsule([0, 0.008, 0.06], [0, 0.0, 0.1], 0.01, { mat: M.GOLD })], 0.01);
    }
    case 'wrench': {
      return union([
        rbox([0, 0, 0.05], [0.012, 0.006, 0.1], 0.005, { mat: M.GOLD }),
        subtract(cyl([0, 0, 0.17], 0.035, 0.008, 0.004, { rot: [0, 0, 0], mat: M.GOLD }), [rbox([0, 0, 0.2], [0.016, 0.02, 0.03], 0.004)], 0.004),
        cyl([0, 0, -0.06], 0.026, 0.008, 0.004, { mat: M.GOLD }),
        rbox([0, 0, -0.02], [0.016, 0.01, 0.05], 0.008, { mat: M.X1 }),
      ], 0.008);
    }
    case 'coin': return union([cyl([0, 0, 0], 0.022, 0.004, 0.002, { rot: [R90, 0, 0], mat: M.GOLD }), torus([0, 0, 0.0], 0.019, 0.0025, { rot: [R90, 0, 0], mat: M.GOLD })], 0.001);
    case 'rocketfizz': {
      const bottle = union([
        cyl([0, 0.09, 0], 0.04, 0.09, 0.02, { mat: M.X1 }),
        roundCone([0, 0.17, 0], [0, 0.26, 0], 0.036, 0.014, { mat: M.X1 }),
        cyl([0, 0.27, 0], 0.017, 0.022, 0.008, { mat: M.GOLD }),
      ], 0.03);
      const label = cyl([0, 0.1, 0], 0.0415, 0.035, 0.004, { mat: M.WHITE });
      const fins = [];
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; fins.push(rbox([Math.cos(a) * 0.05, 0.03, Math.sin(a) * 0.05], [0.025, 0.035, 0.004], 0.004, { rot: [0, -a, 0], mat: M.ACCENT })); }
      return union([bottle, label, ...fins, sphere([0, 0.1, 0.042], 0.012, { mat: M.ACCENT })], 0.004);
    }
    case 'screwdriver': return union([roundCone([0, 0, -0.05], [0, 0, 0.04], 0.018, 0.016, { mat: M.X1 }), capsule([0, 0, 0.04], [0, 0, 0.13], 0.005, { mat: M.GOLD }), rbox([0, 0, 0.135], [0.006, 0.002, 0.008], 0.001, { mat: M.GOLD })], 0.006);
    case 'cloche': {
      return union([
        cyl([0, 0, 0], 0.2, 0.008, 0.006, { mat: M.GOLD }),
        subtract(intersect(sphere([0, 0.0, 0], 0.16, { mat: M.GOLD }), rbox([0, 0.12, 0], [0.2, 0.12, 0.2], 0), 0.004), [], 0),
        sphere([0, 0.17, 0], 0.02, { mat: M.GOLD }),
        torus([0, 0.006, 0], 0.16, 0.006, { mat: M.GOLD }),
      ], 0.008);
    }
    case 'rifle': {
      return union([
        capsule([0, 0, 0.1], [0, 0, 0.75], 0.016, { mat: M.DARK }),
        rbox([0, -0.01, 0.0], [0.03, 0.04, 0.16], 0.02, { mat: M.X2 }),
        rbox([0, -0.04, -0.28], [0.03, 0.06, 0.16], 0.03, { rot: [0.12, 0, 0], mat: M.X1 }),
        rbox([0, -0.07, -0.02], [0.016, 0.06, 0.025], 0.012, { rot: [0.35, 0, 0], mat: M.X1 }),
        cyl([0, 0.075, 0.05], 0.03, 0.16, 0.012, { rot: [R90, 0, 0], mat: M.DARK }),
        cyl([0, 0.075, 0.22], 0.04, 0.02, 0.008, { rot: [R90, 0, 0], mat: M.DARK }),
        cyl([0, 0.075, -0.11], 0.035, 0.016, 0.008, { rot: [R90, 0, 0], mat: M.DARK }),
        rbox([0, 0.035, 0.05], [0.012, 0.02, 0.02], 0.006, { mat: M.GOLD }),
        cyl([0, 0, 0.77], 0.022, 0.04, 0.008, { rot: [R90, 0, 0], mat: M.ACCENT }),
        torus([0, -0.045, 0.02], 0.022, 0.005, { rot: [0, 0, R90], mat: M.GOLD }),
      ], 0.01);
    }
    case 'keycard': return union([rbox([0, 0, 0], [0.04, 0.026, 0.003], 0.004, { mat: M.WHITE }), rbox([0, 0.0, 0.0025], [0.04, 0.008, 0.001], 0.001, { mat: M.X1 }), rbox([-0.022, 0.012, 0.003], [0.009, 0.007, 0.001], 0.002, { mat: M.GOLD })], 0.001);
    case 'duck': return union([
      ellipsoid([0, 0.04, 0], [0.06, 0.045, 0.075], { mat: M.X1 }), sphere([0, 0.1, 0.04], 0.04, { mat: M.X1 }),
      ellipsoid([0, 0.095, 0.085], [0.025, 0.01, 0.02], { mat: M.ACCENT }), roundCone([0, 0.06, -0.06], [0, 0.09, -0.09], 0.02, 0.008, { mat: M.X1 }),
      sphere([0.02, 0.115, 0.07], 0.006, { mat: M.DARK }), sphere([-0.02, 0.115, 0.07], 0.006, { mat: M.DARK })], 0.02);
    case 'camera': return union([
      rbox([0, 0, 0], [0.06, 0.04, 0.025], 0.012, { mat: M.DARK }),
      cyl([0, 0, 0.03], 0.024, 0.016, 0.006, { rot: [R90, 0, 0], mat: M.GOLD }),
      cyl([0, 0, 0.045], 0.018, 0.005, 0.002, { rot: [R90, 0, 0], mat: M.DARK }),
      rbox([0.035, 0.045, 0], [0.012, 0.006, 0.01], 0.004, { mat: M.X1 }),
      rbox([-0.035, 0.02, 0.026], [0.012, 0.01, 0.002], 0.003, { mat: M.WHITE })], 0.006);
    case 'fuel': return union([
      rbox([0, 0.09, 0], [0.06, 0.09, 0.03], 0.02, { mat: M.X1 }),
      capsule([0, 0.19, -0.02], [0, 0.19, 0.02], 0.008, { mat: M.X1 }),
      cyl([0.035, 0.19, 0], 0.012, 0.015, 0.003, { mat: M.GOLD }),
      rbox([0, 0.08, 0.031], [0.04, 0.04, 0.002], 0.004, { mat: M.DARK })], 0.01);
    case 'magnet': return union([
      subtract(torus([0, 0.05, 0], 0.05, 0.02, { rot: [R90, 0, 0], mat: M.X1 }), [rbox([0, -0.0, 0], [0.08, 0.05, 0.05], 0)], 0.002),
      capsule([0.05, 0.05, 0], [0.05, 0.0, 0], 0.02, { mat: M.X1 }), capsule([-0.05, 0.05, 0], [-0.05, 0.0, 0], 0.02, { mat: M.X1 }),
      cyl([0.05, -0.01, 0], 0.02, 0.012, 0.004, { mat: M.GOLD }), cyl([-0.05, -0.01, 0], 0.02, 0.012, 0.004, { mat: M.GOLD })], 0.005);
    case 'cake': return union([
      cyl([0, 0.04, 0], 0.11, 0.04, 0.012, { mat: M.WHITE }), cyl([0, 0.11, 0], 0.08, 0.035, 0.012, { mat: M.X1 }),
      torus([0, 0.08, 0], 0.105, 0.012, { mat: M.WHITE }), sphere([0, 0.16, 0], 0.02, { mat: M.ACCENT })], 0.012);
    default: return null;
  }
}

// Organic furniture: sculpted for soft cushions & curves
export const PROP_PALETTES = {
  sofa: { cloth1: '#c9a227', cloth2: '#e9d9a8', gold: '#e8b54a', dark: '#5a3a24' },
  armchair: { cloth1: '#7a1f33', cloth2: '#a33a52', gold: '#e8b54a' },
  massage: { cloth1: '#2b2b33', cloth2: '#e8574a', gold: '#c9ced6', dark: '#18181c' },
  toilet: { white: '#f6f4ef', gold: '#e8b54a' },
  tub: { white: '#f6f4ef', gold: '#e8b54a' },
  plant: { x1: '#3f8f4a', x2: '#2c6b37', cloth1: '#d9774a', dark: '#5a3a24' },
  bust: { gold: '#e8b54a' },
  lifebuoy: { x1: '#e8574a', white: '#f6f4ef' },
  snowman: { white: '#f7fbff', dark: '#222', accent: '#ff8a2a', x1: '#c0392b' },
  trophy: { gold: '#f2c14e', dark: '#3a2a20' },
};

export function buildProp(kind) {
  switch (kind) {
    case 'sofa': {
      const parts = [
        rbox([0, 0.22, 0], [0.95, 0.12, 0.4], 0.08, { mat: M.CLOTH1 }),
        rbox([0, 0.55, -0.32], [0.95, 0.28, 0.1], 0.09, { mat: M.CLOTH1 }),
        rbox([0.9, 0.42, 0], [0.12, 0.18, 0.42], 0.1, { mat: M.CLOTH1 }),
        rbox([-0.9, 0.42, 0], [0.12, 0.18, 0.42], 0.1, { mat: M.CLOTH1 }),
      ];
      for (let i = 0; i < 3; i++) parts.push(rbox([-0.53 + i * 0.53, 0.39, 0.03], [0.25, 0.07, 0.33], 0.07, { mat: M.CLOTH2 }));
      for (let i = 0; i < 3; i++) parts.push(rbox([-0.53 + i * 0.53, 0.62, -0.2], [0.24, 0.17, 0.07], 0.07, { rot: [-0.15, 0, 0], mat: M.CLOTH2 }));
      for (const x of [-0.85, 0.85]) for (const z of [-0.32, 0.32]) parts.push(roundCone([x, 0.1, z], [x, 0.0, z], 0.035, 0.022, { mat: M.GOLD }));
      return union(parts, 0.03);
    }
    case 'armchair': {
      return union([
        rbox([0, 0.24, 0], [0.38, 0.12, 0.36], 0.08, { mat: M.CLOTH1 }),
        rbox([0, 0.6, -0.3], [0.38, 0.34, 0.08], 0.08, { mat: M.CLOTH1 }),
        rbox([0.36, 0.42, 0], [0.08, 0.16, 0.36], 0.07, { mat: M.CLOTH1 }),
        rbox([-0.36, 0.42, 0], [0.08, 0.16, 0.36], 0.07, { mat: M.CLOTH1 }),
        rbox([0, 0.39, 0.03], [0.28, 0.07, 0.3], 0.06, { mat: M.CLOTH2 }),
        ...[[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]].map(([x, z]) => roundCone([x, 0.12, z], [x, 0, z], 0.03, 0.02, { mat: M.GOLD })),
      ], 0.03);
    }
    case 'massage': {
      return union([
        rbox([0, 0.3, 0.05], [0.32, 0.12, 0.38], 0.1, { mat: M.CLOTH1 }),
        rbox([0, 0.75, -0.32], [0.3, 0.42, 0.12], 0.1, { rot: [-0.25, 0, 0], mat: M.CLOTH1 }),
        rbox([0, 1.12, -0.45], [0.2, 0.1, 0.1], 0.08, { rot: [-0.25, 0, 0], mat: M.CLOTH2 }),
        rbox([0.33, 0.52, 0.02], [0.07, 0.07, 0.34], 0.06, { mat: M.CLOTH1 }),
        rbox([-0.33, 0.52, 0.02], [0.07, 0.07, 0.34], 0.06, { mat: M.CLOTH1 }),
        rbox([0, 0.12, 0.45], [0.2, 0.1, 0.18], 0.08, { rot: [0.5, 0, 0], mat: M.CLOTH1 }),
        cyl([0, 0.08, 0], 0.32, 0.08, 0.04, { mat: M.DARK }),
        rbox([0.33, 0.6, 0.25], [0.04, 0.025, 0.06], 0.02, { mat: M.CLOTH2 }),
        ...[0, 1, 2, 3].map(i => sphere([0, 0.55 + i * 0.14, -0.26 + i * 0.036], 0.05, { mat: M.CLOTH2 })),
      ], 0.03);
    }
    case 'toilet': return union([
      roundCone([0, 0.05, 0.02], [0, 0.32, 0.05], 0.13, 0.18, { mat: M.WHITE }),
      torus([0, 0.4, 0.06], 0.16, 0.035, { sz: 1.2, mat: M.WHITE }),
      rbox([0, 0.62, -0.18], [0.2, 0.2, 0.08], 0.04, { mat: M.WHITE }),
      rbox([0.12, 0.84, -0.18], [0.03, 0.01, 0.02], 0.008, { mat: M.GOLD })], 0.04);
    case 'tub': return union([
      subtract(rbox([0, 0.3, 0], [0.45, 0.3, 0.9], 0.25, { mat: M.WHITE }), [rbox([0, 0.55, 0], [0.38, 0.4, 0.82], 0.22, { mat: M.WHITE })], 0.02),
      ...[[-0.35, -0.75], [0.35, -0.75], [-0.35, 0.75], [0.35, 0.75]].map(([x, z]) => sphere([x, 0.04, z], 0.06, { mat: M.GOLD })),
      capsule([0, 0.62, -0.88], [0, 0.75, -0.8], 0.02, { mat: M.GOLD })], 0.02);
    case 'plant': {
      const p = [roundCone([0, 0.0, 0], [0, 0.42, 0], 0.17, 0.22, { mat: M.CLOTH1 }), torus([0, 0.42, 0], 0.21, 0.03, { mat: M.CLOTH1 }), cyl([0, 0.42, 0], 0.2, 0.02, 0.01, { mat: M.DARK })];
      for (let i = 0; i < 11; i++) {
        const a = i * 2.39996, r = 0.12 + (i % 3) * 0.06, h = 0.85 + (i % 4) * 0.12;
        p.push(bezierTube([0, 0.42, 0], [Math.cos(a) * r * 0.4, h, Math.sin(a) * r * 0.4], [Math.cos(a) * r * 2.2, h - 0.15, Math.sin(a) * r * 2.2], 0.012, (t) => 0.012 + Math.sin(t * Math.PI) * 0.05, 8, { mat: i % 2 ? M.X1 : M.X2 }));
      }
      return union(p, 0.02);
    }
    case 'lifebuoy': {
      const p = [torus([0, 0, 0], 0.22, 0.07, { rot: [R90, 0, 0], mat: M.WHITE })];
      return { tree: union(p, 0), paints: [0, 1, 2, 3].map(i => ({ leaf: rbox([0, 0, 0], [0.06, 0.4, 0.2], 0, { rot: [0, 0, i * R90 / 1 + Math.PI / 4] }), mat: M.X1 })) };
    }
    case 'snowman': return union([
      sphere([0, 0.32, 0], 0.32, { mat: M.WHITE }), sphere([0, 0.8, 0], 0.24, { mat: M.WHITE }), sphere([0, 1.16, 0], 0.17, { mat: M.WHITE }),
      roundCone([0, 1.16, 0.15], [0, 1.15, 0.32], 0.03, 0.005, { mat: M.ACCENT }),
      sphere([0.06, 1.22, 0.15], 0.02, { mat: M.DARK }), sphere([-0.06, 1.22, 0.15], 0.02, { mat: M.DARK }),
      torus([0, 1.0, 0], 0.16, 0.045, { mat: M.X1 }), rbox([0.1, 0.88, 0.14], [0.04, 0.1, 0.02], 0.02, { rot: [0.3, 0, 0], mat: M.X1 }),
      ...[0, 1, 2].map(i => sphere([0, 0.9 - i * 0.12, 0.23 - i * 0.01], 0.02, { mat: M.DARK }))], 0.05);
    case 'trophy': return union([
      subtract(roundCone([0, 0.12, 0], [0, 0.24, 0], 0.03, 0.09, { mat: M.GOLD }), [roundCone([0, 0.16, 0], [0, 0.27, 0], 0.02, 0.08)], 0.01),
      cyl([0, 0.07, 0], 0.016, 0.05, 0.005, { mat: M.GOLD }),
      rbox([0, 0.02, 0], [0.07, 0.02, 0.07], 0.01, { mat: M.DARK }),
      torus([0.095, 0.19, 0], 0.035, 0.008, { rot: [R90, 0, 0], mat: M.GOLD }), torus([-0.095, 0.19, 0], 0.035, 0.008, { rot: [R90, 0, 0], mat: M.GOLD })], 0.01);
    default: return null;
  }
}
