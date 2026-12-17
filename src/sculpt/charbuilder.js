// Character sculpting recipes. Each character is sculpted as smooth blended
// volumes: one seamless skinned body (torso+arms+legs+clothes), plus a head,
// hands and shoes whose joins hide under collars, cuffs and trouser hems --
// exactly how real game characters are built. No floating "lego" parts.
import { sphere, ellipsoid, roundCone, capsule, rbox, torus, cyl, chain, bezierTube, union, subtract, intersect } from './sdf.js';

export const M = {
  SKIN: 0, CLOTH1: 1, CLOTH2: 2, ACCENT: 3, PANTS: 4, SHOE: 5, DARK: 6, GOLD: 7,
  WHITE: 8, HAIR: 9, LIP: 10, BELT: 11, X1: 12, X2: 13, SOLE: 14, BLUSH: 15,
};

export const BONES = ['root', 'hips', 'spine', 'chest', 'neck', 'head',
  'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR',
  'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR'];
export const BONE_PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 3, 9, 10, 1, 12, 13, 1, 15, 16];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
export { B as BI };

const DEG = Math.PI / 180;

export function proportions(p = {}) {
  const P = {
    legLen: 0.62, ankleY: 0.085, torsoLen: 0.43, chestW: 0.19, hipW: 0.175, belly: 1.0,
    shoulderW: 0.205, armUp: 0.25, armLow: 0.225, armAngle: 56, stance: 0.108,
    thighR: 0.092, shinR: 0.07, armR: 0.069, female: false, headScale: 1.0, bulk: 1.0, ...p,
  };
  P.hipY = P.ankleY + P.legLen;
  P.neckY = P.hipY + P.torsoLen;
  P.shoulderY = P.neckY - 0.055;
  const a = P.armAngle * DEG;
  const dir = [Math.cos(a), -Math.sin(a), 0];
  P.armDir = dir;
  P.joints = {};
  const J = P.joints;
  J.root = [0, 0, 0];
  J.hips = [0, P.hipY, 0];
  J.spine = [0, P.hipY + 0.15, 0];
  J.chest = [0, P.hipY + 0.3, 0];
  J.neck = [0, P.neckY, 0];
  J.head = [0, P.neckY + 0.045, 0];
  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    const sh = [s * P.shoulderW, P.shoulderY, 0];
    const el = [sh[0] + s * dir[0] * P.armUp, sh[1] + dir[1] * P.armUp, 0];
    const wr = [el[0] + s * dir[0] * P.armLow, el[1] + dir[1] * P.armLow, 0];
    J['shoulder' + side] = sh; J['elbow' + side] = el; J['hand' + side] = wr;
    const hip = [s * P.stance, P.hipY - 0.03, 0];
    const knee = [s * P.stance, P.ankleY + (P.hipY - 0.03 - P.ankleY) * 0.5, 0.005];
    const ankle = [s * P.stance, P.ankleY, 0];
    J['thigh' + side] = hip; J['knee' + side] = knee; J['foot' + side] = ankle;
  }
  return P;
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------------------------------------------------------------- BODY
// outfit: { top:'trench'|'blazer'|'suit'|'chef'|'waiter'|'overalls'|'dress'|'smoking'|'hoodie'|'sailor'|'parka'|'fur'|'jumpsuit'|'tux',
//           sleeves:'long'|'short', legs:'pants'|'shorts'|'dress', details... }
export function buildBody(P, outfit) {
  const J = P.joints;
  const hy = P.hipY;
  const top = outfit.top;
  const bulk = P.bulk;
  const paints = [];
  const belly = P.belly;
  const fem = P.female;

  // ---- torso volumes
  const tors = [];
  tors.push(ellipsoid([0, hy + 0.03, -0.005], [P.hipW * (fem ? 1.12 : 1), 0.13, P.hipW * 0.82], { bone: B.hips, mat: M.PANTS }));
  tors.push(ellipsoid([0, hy + 0.15, 0.012 * belly], [P.hipW * 1.04 * (0.85 + 0.15 * belly) * (fem ? 0.9 : 1), 0.17, 0.142 * (0.8 + 0.2 * belly)], { bone: B.spine, mat: M.CLOTH1 }));
  tors.push(ellipsoid([0, hy + 0.29, -0.005], [P.chestW * bulk, 0.15, 0.128], { bone: B.chest, mat: M.CLOTH1 }));
  // shoulder yoke
  tors.push(roundCone([-P.shoulderW * 0.82, P.shoulderY - 0.01, -0.01], [P.shoulderW * 0.82, P.shoulderY - 0.01, -0.01], 0.07 * bulk, 0.07 * bulk, { bone: B.chest, mat: M.CLOTH1 }));
  // neck column (collar / turtleneck) -- head mesh's neck tucks into this
  const neckMat = (top === 'trench' || top === 'parka' || top === 'jumpsuit' || top === 'hoodie') ? M.CLOTH2 : M.CLOTH2;
  tors.push(roundCone([0, P.neckY - 0.08, -0.008], [0, P.neckY + 0.012, -0.004], 0.078, 0.066, { bone: B.chest, bones: [[B.chest, 1], [B.neck, 0.6]], mat: neckMat, bias: 0.01 }));
  if (fem) {
    // bust (modest, dress-shaped)
    tors.push(ellipsoid([0, hy + 0.27, 0.05], [0.15, 0.08, 0.08], { bone: B.chest, mat: M.CLOTH1 }));
  }
  const torso = union(tors, 0.07);

  // ---- arms
  const arms = [];
  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    const sh = J['shoulder' + side], el = J['elbow' + side], wr = J['hand' + side];
    const short = outfit.sleeves === 'short';
    const ar = P.armR * bulk;
    const upMat = M.CLOTH1;
    const parts = [];
    parts.push(roundCone(add(sh, [-s * 0.01, 0, 0]), el, ar * 1.05, ar * 0.9, { bone: B['shoulder' + side], mat: upMat }));
    // sleeve end slightly bell-shaped, cuff
    const wrIn = lerp3(el, wr, 1.04);
    if (short) {
      // short sleeve ends mid upper-arm; rest is skin arm
      const mid = lerp3(sh, el, 0.62);
      parts.length = 0;
      parts.push(roundCone(add(sh, [-s * 0.01, 0, 0]), mid, ar * 1.12, ar * 1.08, { bone: B['shoulder' + side], mat: upMat }));
      parts.push(roundCone(mid, el, ar * 0.82, ar * 0.76, { bone: B['shoulder' + side], mat: M.SKIN }));
      parts.push(roundCone(el, wrIn, ar * 0.76, ar * 0.6, { bone: B['elbow' + side], mat: M.SKIN }));
    } else {
      parts.push(roundCone(el, wrIn, ar * 0.9, ar * 0.84, { bone: B['elbow' + side], mat: upMat }));
    }
    let arm = union(parts, 0.03);
    if (!short) {
      // cuff band + hollow sleeve end (dark inside) so the hand reads as entering the sleeve
      const ad = P.armDir;
      const cuffC = lerp3(el, wr, 0.9);
      const rotZ = s * (90 - P.armAngle) * DEG; // align torus axis with arm
      const cuffMat = outfit.cuff ?? M.CLOTH1;
      arm = union([arm, torus(cuffC, ar * 0.84, 0.011, { rot: [0, 0, rotZ], bone: B['elbow' + side], mat: cuffMat, blend: 0.006 })], 0.006);
      const endC = [wrIn[0] + s * ad[0] * 0.03, wrIn[1] + ad[1] * 0.03, 0];
      arm = subtract(arm, [sphere(endC, ar * 0.62, { mat: M.DARK, bias: 0.004 })], 0.008);
      if (outfit.shirtCuff) {
        // white shirt cuff peeking out
        arm = union([arm, torus(lerp3(el, wr, 1.0), ar * 0.6, 0.009, { rot: [0, 0, rotZ], bone: B['elbow' + side], mat: M.CLOTH2 })], 0.0);
      }
    }
    arm.blend = 0.045;
    arms.push(arm);
  }

  // ---- legs
  const legs = [];
  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    const hp = J['thigh' + side], kn = J['knee' + side], an = J['foot' + side];
    const shorts = outfit.legs === 'shorts';
    const tr = P.thighR * bulk, sr = P.shinR * (0.9 + 0.1 * bulk);
    const parts = [];
    parts.push(roundCone(add(hp, [0, 0.04, 0]), kn, tr, sr * 1.02, { bone: B['thigh' + side], mat: M.PANTS }));
    if (shorts) {
      parts.push(roundCone(kn, add(an, [0, 0.03, 0]), sr * 0.82, sr * 0.62, { bone: B['knee' + side], mat: M.SKIN }));
      // shorts hem
      parts.push(torus(lerp3(hp, kn, 0.82), tr * 0.86, 0.012, { bone: B['thigh' + side], mat: M.PANTS }));
    } else {
      // trouser leg, slightly flared hem at the shoe
      parts.push(roundCone(kn, add(an, [0, 0.025, 0]), sr * 0.98, sr * 0.96, { bone: B['knee' + side], mat: M.PANTS }));
    }
    const leg = union(parts, 0.035);
    if (outfit.stripe) paints.push({ leaf: capsule(add(hp, [s * tr * 0.95, 0.02, 0]), add(an, [s * sr * 0.95, 0.03, 0]), 0.014), mat: outfit.stripeMat ?? M.ACCENT });
    legs.push(leg);
  }
  let legsU = union(legs, 0);
  legsU.blend = 0.05;

  const parts = [torso, ...arms, legsU];

  // ---- garments & details
  const det = [];
  const chestZ = 0.118;
  const frontZ = (y) => { // approximate torso front surface z at height y
    const t = (y - hy) / (P.torsoLen);
    return 0.128 + 0.03 * Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * belly;
  };

  if (top === 'trench' || top === 'parka' || top === 'fur') {
    // coat skirt to upper thigh, flaring
    const skL = top === 'fur' ? 0.38 : (top === 'parka' ? 0.2 : 0.22);
    const skirt = [];
    for (const s of [1, -1]) {
      skirt.push(roundCone([s * 0.05, hy + 0.08, 0.005], [s * 0.085, hy - skL, 0.0], P.hipW * 0.92 + 0.015, P.hipW * 0.72 + 0.03, {
        bones: [[B.hips, 1], [B['thigh' + (s > 0 ? 'L' : 'R')], 0.75]], mat: M.CLOTH1,
      }));
    }
    const sk = union(skirt, 0.04); sk.blend = 0.03;
    det.push(sk);
    if (top === 'trench') {
      // belt
      det.push(torus([0, hy + 0.1, 0.012], P.hipW * 1.06 * (0.85 + 0.15 * belly) * 0.99, 0.016, { sz: 0.86, bone: B.spine, mat: M.BELT, blend: 0.006 }));
      det.push(rbox([0, hy + 0.1, frontZ(hy + 0.1) + 0.02], [0.03, 0.026, 0.008], 0.005, { bone: B.spine, mat: M.GOLD, blend: 0.004 }));
      // lapels (relief) + popped collar
      for (const s of [1, -1]) {
        det.push(rbox([s * 0.055, hy + 0.32, chestZ + 0.006], [0.042, 0.075, 0.008], 0.006, { rot: [-0.18, 0, s * 0.32], bone: B.chest, mat: M.CLOTH1, blend: 0.006 }));
        // buttons double-breasted
        for (let r = 0; r < 2; r++) det.push(sphere([s * 0.06, hy + 0.2 - r * 0.075, frontZ(hy + 0.2 - r * 0.075) + 0.008], 0.012, { bone: B.spine, mat: M.BELT, blend: 0.003 }));
        // pocket flaps
        det.push(rbox([s * 0.13, hy - 0.04, 0.12], [0.05, 0.012, 0.012], 0.006, { rot: [0.1, s * 0.5, 0], bones: [[B.hips, 1]], mat: M.CLOTH1, blend: 0.004 }));
        // shoulder epaulette
        det.push(rbox([s * (P.shoulderW - 0.02), P.shoulderY + 0.055, 0], [0.05, 0.008, 0.022], 0.006, { rot: [0, 0, -s * 0.25], bone: B.chest, mat: M.CLOTH1, blend: 0.006 }));
      }
      det.push(torus([0, P.neckY - 0.03, -0.012], 0.09, 0.02, { squash: 2.0, rot: [0.15, 0, 0], bone: B.chest, mat: M.CLOTH1, blend: 0.01 }));
      paints.push({ leaf: ellipsoid([0, hy + 0.34, 0.12], [0.035, 0.1, 0.06]), mat: M.CLOTH2 });
    }
    if (top === 'parka') {
      det.push(torus([0, P.neckY - 0.01, -0.02], 0.095, 0.035, { squash: 1.2, bone: B.chest, mat: M.WHITE, blend: 0.01 })); // fur hood trim
      det.push(capsule([0, hy + 0.36, chestZ + 0.01], [0, hy - 0.1, frontZ(hy) + 0.01], 0.008, { bone: B.spine, mat: M.GOLD, blend: 0.004 })); // zipper
      for (let i = 0; i < 3; i++) det.push(torus([0, hy + 0.02 + i * 0.13, 0], P.hipW * 1.1 + (i === 1 ? 0.02 : 0), 0.012, { bone: i === 0 ? B.hips : (i === 1 ? B.spine : B.chest), mat: M.CLOTH1, blend: 0.01 }));
    }
    if (top === 'fur') {
      det.push(torus([0, P.neckY - 0.04, -0.01], 0.11, 0.05, { squash: 1.0, bone: B.chest, mat: M.WHITE, blend: 0.03 }));
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2;
        det.push(sphere([Math.cos(a) * 0.23, hy - 0.2 + (i % 2) * 0.03, Math.sin(a) * 0.2], 0.045, { bone: B.hips, mat: M.WHITE, blend: 0.04 }));
      }
    }
  }

  if (top === 'blazer' || top === 'suit' || top === 'smoking' || top === 'tux' || top === 'sailor') {
    // jacket hem flare over the hips
    det.push(roundCone([0, hy + 0.08, 0], [0, hy - 0.08, -0.005], P.hipW * 1.0 + 0.012, P.hipW * 1.02 + 0.02, { bones: [[B.hips, 1], [B.spine, 0.5]], mat: M.CLOTH1, blend: 0.04 }));
    if (top !== 'sailor') {
      // shirt V + tie/bowtie
      paints.push({ leaf: ellipsoid([0, hy + 0.33, 0.12], [0.045, 0.12, 0.08]), mat: M.CLOTH2 });
      for (const s of [1, -1]) {
        const lapMat = top === 'smoking' || top === 'tux' ? M.ACCENT : M.CLOTH1;
        det.push(rbox([s * 0.05, hy + 0.3, chestZ + 0.006], [0.036, 0.085, 0.008], 0.006, { rot: [-0.15, 0, s * 0.3], bone: B.chest, mat: lapMat, blend: 0.005 }));
      }
      const btnMat = top === 'blazer' ? M.GOLD : M.DARK;
      const nb = top === 'blazer' ? 3 : 2;
      for (let r = 0; r < nb; r++) det.push(sphere([0.0, hy + 0.2 - r * 0.07, frontZ(hy + 0.2 - r * 0.07) + 0.012], 0.011, { bone: B.spine, mat: btnMat, blend: 0.003 }));
      if (outfit.tie === 'tie') {
        det.push(rbox([0, hy + 0.3, chestZ + 0.012], [0.017, 0.075, 0.006], 0.005, { rot: [-0.2, 0, 0], bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
        det.push(sphere([0, P.neckY - 0.045, 0.072], 0.017, { bone: B.chest, mat: M.ACCENT, blend: 0.004 }));
      } else if (outfit.tie === 'bow') {
        det.push(ellipsoid([0.025, P.neckY - 0.05, 0.075], [0.026, 0.018, 0.012], { rot: [0, 0, -0.15], bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
        det.push(ellipsoid([-0.025, P.neckY - 0.05, 0.075], [0.026, 0.018, 0.012], { rot: [0, 0, 0.15], bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
        det.push(sphere([0, P.neckY - 0.05, 0.082], 0.011, { bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
      }
      // pocket square / breast pocket
      det.push(rbox([0.1, hy + 0.27, chestZ - 0.004], [0.028, 0.006, 0.01], 0.003, { bone: B.chest, mat: M.CLOTH1, blend: 0.003 }));
      if (outfit.pocketSquare) paints.push({ leaf: ellipsoid([0.1, hy + 0.285, chestZ], [0.02, 0.014, 0.03]), mat: M.WHITE });
    } else {
      // sailor collar & neckerchief
      det.push(rbox([0, P.neckY - 0.05, -0.1], [0.12, 0.08, 0.01], 0.01, { rot: [0.25, 0, 0], bone: B.chest, mat: M.ACCENT, blend: 0.01 }));
      paints.push({ leaf: ellipsoid([0, hy + 0.33, 0.12], [0.05, 0.09, 0.08]), mat: M.ACCENT });
      det.push(ellipsoid([0, hy + 0.27, chestZ + 0.008], [0.03, 0.03, 0.012], { bone: B.chest, mat: M.X1, blend: 0.004 }));
    }
    if (top === 'smoking') {
      // sash belt (gold) + chunky velvet cuffs
      det.push(torus([0, hy + 0.1, 0.012], P.hipW * 1.06 * (0.85 + 0.15 * belly), 0.02, { sz: 0.88, bone: B.spine, mat: M.ACCENT, blend: 0.008 }));
      det.push(ellipsoid([0.06, hy + 0.06, frontZ(hy + 0.06) + 0.02], [0.025, 0.04, 0.012], { rot: [0, 0, 0.3], bone: B.spine, mat: M.ACCENT, blend: 0.004 }));
    }
    if (top === 'blazer' && outfit.badge) det.push(rbox([-0.1, hy + 0.28, chestZ - 0.002], [0.022, 0.026, 0.006], 0.006, { bone: B.chest, mat: M.GOLD, blend: 0.003 }));
  }

  if (top === 'chef') {
    det.push(roundCone([0, hy + 0.08, 0], [0, hy - 0.1, -0.005], P.hipW * 1.0 + 0.015, P.hipW * 1.0 + 0.03, { bones: [[B.hips, 1], [B.spine, 0.4]], mat: M.CLOTH1, blend: 0.04 }));
    for (const s of [1, -1]) for (let r = 0; r < 3; r++) {
      det.push(sphere([s * 0.055 + 0.012, hy + 0.3 - r * 0.08, frontZ(hy + 0.3 - r * 0.08) + 0.012 - (r === 0 ? 0.008 : 0)], 0.011, { bone: r === 0 ? B.chest : B.spine, mat: M.DARK, blend: 0.003 }));
    }
    // neckerchief
    det.push(torus([0, P.neckY - 0.035, -0.005], 0.075, 0.018, { bone: B.chest, mat: M.ACCENT, blend: 0.01 }));
    det.push(ellipsoid([0.0, P.neckY - 0.07, 0.085], [0.035, 0.04, 0.015], { rot: [0.3, 0, 0], bone: B.chest, mat: M.ACCENT, blend: 0.004 }));
    // double-breast flap line (relief)
    det.push(rbox([0.03, hy + 0.2, frontZ(hy + 0.2) + 0.002], [0.004, 0.14, 0.006], 0.003, { bone: B.spine, mat: M.CLOTH1, blend: 0.003 }));
  }

  if (top === 'waiter') {
    // vest over shirt: torso CLOTH1 (vest) with sleeves white (CLOTH2 via outfit.armMat)
    for (let r = 0; r < 3; r++) det.push(sphere([0, hy + 0.24 - r * 0.06, frontZ(hy + 0.24 - r * 0.06) + 0.006], 0.009, { bone: B.spine, mat: M.GOLD, blend: 0.003 }));
    paints.push({ leaf: ellipsoid([0, hy + 0.36, 0.12], [0.05, 0.12, 0.09]), mat: M.CLOTH2 });
    det.push(ellipsoid([0.025, P.neckY - 0.05, 0.075], [0.026, 0.016, 0.011], { rot: [0, 0, -0.15], bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
    det.push(ellipsoid([-0.025, P.neckY - 0.05, 0.075], [0.026, 0.016, 0.011], { rot: [0, 0, 0.15], bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
    det.push(sphere([0, P.neckY - 0.05, 0.082], 0.01, { bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
    // long apron
    det.push(rbox([0, hy - 0.1, 0.15], [0.15, 0.17, 0.012], 0.01, { rot: [0.12, 0, 0], bones: [[B.hips, 1], [B.thighL, 0.2], [B.thighR, 0.2]], mat: M.WHITE, blend: 0.01 }));
    det.push(torus([0, hy + 0.08, 0.005], P.hipW * 1.02 * (0.85 + 0.15 * belly), 0.008, { sz: 0.86, bone: B.spine, mat: M.WHITE, blend: 0.004 }));
  }

  if (top === 'overalls') {
    paints.push({ leaf: rbox([0, hy + 0.17, 0.1], [0.11, 0.16, 0.1], 0.03), mat: M.PANTS });
    for (const s of [1, -1]) {
      det.push(capsule([s * 0.07, hy + 0.3, frontZ(hy + 0.3) + 0.004], [s * 0.1, P.shoulderY + 0.06, -0.02], 0.012, { bone: B.chest, mat: M.PANTS, blend: 0.004 }));
      det.push(capsule([s * 0.1, P.shoulderY + 0.06, -0.02], [s * 0.07, hy + 0.15, -0.13], 0.012, { bone: B.chest, mat: M.PANTS, blend: 0.004 }));
      det.push(sphere([s * 0.07, hy + 0.3, frontZ(hy + 0.3) + 0.012], 0.012, { bone: B.chest, mat: M.GOLD, blend: 0.003 }));
    }
    det.push(rbox([0, hy + 0.2, frontZ(hy + 0.2) + 0.008], [0.06, 0.05, 0.008], 0.006, { bone: B.spine, mat: M.PANTS, blend: 0.004 }));
    // plaid checks on the shirt
    for (let i = -3; i <= 3; i++) paints.push({ leaf: rbox([i * 0.06, hy + 0.3, 0], [0.008, 0.3, 0.3], 0.001), mat: M.X1 });
  }

  if (top === 'hoodie') {
    det.push(torus([0, P.neckY - 0.03, -0.04], 0.1, 0.04, { squash: 1.0, rot: [0.4, 0, 0], bone: B.chest, mat: M.CLOTH1, blend: 0.02 }));
    det.push(rbox([0, hy + 0.12, frontZ(hy + 0.12) + 0.006], [0.1, 0.05, 0.01], 0.01, { bone: B.spine, mat: M.CLOTH1, blend: 0.006 }));
    det.push(torus([0, hy + 0.02, 0], P.hipW * 1.06, 0.016, { bone: B.hips, mat: M.CLOTH1, blend: 0.01 }));
    for (const s of [1, -1]) det.push(capsule([s * 0.03, P.neckY - 0.05, 0.09], [s * 0.035, hy + 0.26, chestZ + 0.01], 0.005, { bone: B.chest, mat: M.WHITE, blend: 0.002 }));
    // gold chain
    det.push(torus([0, P.neckY - 0.06, 0.03], 0.085, 0.008, { rot: [0.5, 0, 0], bone: B.chest, mat: M.GOLD, blend: 0.0 }));
    det.push(rbox([0, hy + 0.27, chestZ + 0.022], [0.022, 0.03, 0.006], 0.004, { bone: B.chest, mat: M.GOLD, blend: 0.002 }));
  }

  if (top === 'jumpsuit') {
    det.push(capsule([0, P.neckY - 0.04, chestZ], [0, hy - 0.02, frontZ(hy) + 0.01], 0.007, { bone: B.spine, mat: M.ACCENT, blend: 0.003 }));
    det.push(torus([0, hy + 0.06, 0.01], P.hipW * 1.06, 0.018, { sz: 0.86, bone: B.spine, mat: M.BELT, blend: 0.006 }));
    det.push(rbox([0.1, hy + 0.28, chestZ - 0.003], [0.035, 0.022, 0.006], 0.006, { bone: B.chest, mat: M.ACCENT, blend: 0.003 }));
    det.push(torus([0, P.neckY - 0.03, -0.012], 0.086, 0.017, { squash: 1.6, bone: B.chest, mat: M.CLOTH1, blend: 0.01 }));
  }

  if (outfit.legs === 'dress' || top === 'dress') {
    // A-line gown down to the shoes; legs hidden inside
    const gl = P.hipY - P.ankleY + 0.02;
    det.push(roundCone([0, hy + 0.1, 0], [0, hy - gl + 0.06, 0.0], P.hipW * 0.98, P.hipW * 1.55, {
      bones: [[B.hips, 1], [B.thighL, 0.5], [B.thighR, 0.5]], mat: M.CLOTH1, blend: 0.05,
    }));
    det.push(torus([0, hy - gl + 0.07, 0], P.hipW * 1.5, 0.018, { bones: [[B.hips, 1], [B.thighL, 0.5], [B.thighR, 0.5]], mat: M.ACCENT, blend: 0.01 }));
    det.push(torus([0, hy + 0.12, 0.01], P.hipW * 0.98, 0.014, { sz: 0.84, bone: B.spine, mat: M.ACCENT, blend: 0.006 }));
    if (outfit.pearls) for (let i = 0; i < 13; i++) {
      const a = (i / 12 - 0.5) * 2.2;
      det.push(sphere([Math.sin(a) * 0.088, P.neckY - 0.05 - Math.cos(a) * 0.02, 0.05 + Math.cos(a) * 0.035], 0.011, { bone: B.chest, mat: M.WHITE, blend: 0 }));
    }
    paints.push({ leaf: ellipsoid([0, P.neckY - 0.02, 0.08], [0.12, 0.07, 0.1]), mat: M.SKIN });
  }

  if (outfit.backpack) {
    det.push(rbox([0, hy + 0.25, -0.17], [0.12, 0.15, 0.06], 0.04, { bone: B.chest, mat: M.X2, blend: 0.01 }));
  }

  const all = union([...parts, ...det], 0.05);
  return { tree: all, paints };
}

// ---------------------------------------------------------------- HEAD
// Local space: origin at neck joint (top of neck), +Z faces forward.
export function buildHead(h = {}) {
  const shape = h.shape || 'egg';
  const S = h.scale || 1;
  const parts = [];
  const paints = [];
  const crY = 0.25 * S;
  let cran, jaw;
  if (shape === 'round') {
    cran = ellipsoid([0, crY, 0], [0.185 * S, 0.19 * S, 0.18 * S], { mat: M.SKIN });
    jaw = ellipsoid([0, 0.135 * S, 0.02], [0.185 * S, 0.135 * S, 0.165 * S], { mat: M.SKIN });
  } else if (shape === 'square') {
    cran = ellipsoid([0, crY, 0], [0.165 * S, 0.19 * S, 0.17 * S], { mat: M.SKIN });
    jaw = rbox([0, 0.13 * S, 0.025], [0.165 * S, 0.1 * S, 0.14 * S], 0.08 * S, { mat: M.SKIN });
  } else if (shape === 'long') {
    cran = ellipsoid([0, crY + 0.02, 0], [0.155 * S, 0.21 * S, 0.165 * S], { mat: M.SKIN });
    jaw = ellipsoid([0, 0.13 * S, 0.025], [0.14 * S, 0.13 * S, 0.14 * S], { mat: M.SKIN });
  } else if (shape === 'pear') {
    cran = ellipsoid([0, crY + 0.01, -0.005], [0.15 * S, 0.18 * S, 0.16 * S], { mat: M.SKIN });
    jaw = ellipsoid([0, 0.13 * S, 0.02], [0.19 * S, 0.14 * S, 0.17 * S], { mat: M.SKIN });
  } else { // egg (default) - slightly wider cheeks, potato-ish
    cran = ellipsoid([0, crY, 0], [0.17 * S, 0.195 * S, 0.172 * S], { mat: M.SKIN });
    jaw = ellipsoid([0, 0.14 * S, 0.022], [0.165 * S, 0.13 * S, 0.155 * S], { mat: M.SKIN });
  }
  parts.push(cran, jaw);
  // neck stub tucks into collar
  parts.push(roundCone([0, -0.06, -0.01], [0, 0.08 * S, -0.005], 0.06, 0.07, { mat: M.SKIN }));
  if (h.doubleChin) parts.push(ellipsoid([0, 0.065 * S, 0.06], [0.12 * S, 0.06 * S, 0.1 * S], { mat: M.SKIN }));
  // cheeks
  for (const s of [1, -1]) parts.push(ellipsoid([s * 0.09 * S, 0.135 * S, 0.1 * S], [0.06 * S, 0.05 * S, 0.05 * S], { mat: M.SKIN }));
  // brow ridge
  parts.push(ellipsoid([0, 0.29 * S, 0.12 * S], [0.12 * S, 0.035 * S, 0.05 * S], { mat: M.SKIN }));
  // chin
  if (h.chin) parts.push(ellipsoid([0, 0.06 * S, 0.12 * S], [0.06 * S, 0.045 * S, 0.04 * S], { mat: M.SKIN }));
  // nose
  const nose = h.nose || 'bulb';
  const nz = (shape === 'round' ? 0.175 : 0.165) * S;
  if (nose === 'bulb') parts.push(ellipsoid([0, 0.18 * S, nz], [0.042 * S, 0.046 * S, 0.044 * S], { mat: M.SKIN, blend: 0.025 }));
  else if (nose === 'big') parts.push(ellipsoid([0, 0.175 * S, nz + 0.01], [0.055 * S, 0.06 * S, 0.055 * S], { mat: M.SKIN, blend: 0.025 }));
  else if (nose === 'pointy') parts.push(roundCone([0, 0.22 * S, nz - 0.03], [0, 0.17 * S, nz + 0.045], 0.026 * S, 0.016 * S, { mat: M.SKIN, blend: 0.03 }));
  else if (nose === 'button') parts.push(sphere([0, 0.175 * S, nz], 0.03 * S, { mat: M.SKIN, blend: 0.02 }));
  else if (nose === 'hook') parts.push(bezierTube([0, 0.24 * S, nz - 0.03], [0, 0.23 * S, nz + 0.05], [0, 0.16 * S, nz + 0.035], 0.022 * S, 0.02 * S, 6, { mat: M.SKIN, blend: 0.03 }));
  if (nose !== 'pointy' && nose !== 'hook') for (const s of [1, -1]) parts.push(sphere([s * 0.03 * S, 0.163 * S, nz - 0.012], 0.02 * S, { mat: M.SKIN, blend: 0.015 }));
  // ears
  const es = h.ears ?? 1;
  for (const s of [1, -1]) {
    const ec = [s * 0.168 * S, 0.2 * S, -0.005];
    const ear = subtract(ellipsoid(ec, [0.024 * es, 0.05 * es, 0.038 * es], { mat: M.SKIN, rot: [0, -s * 0.3, s * 0.15] }),
      [ellipsoid([ec[0] + s * 0.014, ec[1], ec[2] + 0.005], [0.012 * es, 0.032 * es, 0.022 * es], { mat: M.SKIN })], 0.008);
    ear.blend = 0.02;
    parts.push(ear);
  }
  let head = union(parts, 0.06);
  // mouth groove is a separate mesh (expressions); add tiny lip line crease
  // blush
  if (h.blush) for (const s of [1, -1]) paints.push({ leaf: ellipsoid([s * 0.1 * S, 0.13 * S, 0.14 * S], [0.04 * S, 0.026 * S, 0.06 * S]), mat: M.BLUSH });
  // stubble/5 o'clock shadow
  if (h.stubble) paints.push({ leaf: subtract(ellipsoid([0, 0.1 * S, 0.06], [0.2 * S, 0.1 * S, 0.17 * S]), [ellipsoid([0, 0.16 * S, 0.2 * S], [0.05 * S, 0.04 * S, 0.06 * S])]), mat: M.X2 });
  return { tree: head, paints, S };
}

// ---- head attachments (rigid, sculpted)
export function buildHair(style, S = 1) {
  if (!style || style === 'none') return null;
  const parts = [];
  const cran = (grow) => ellipsoid([0, 0.25 * S, -0.004], [0.17 * S + grow, 0.195 * S + grow, 0.172 * S + grow], { mat: M.HAIR });
  if (style === 'slick') {
    // hair cap, hairline above forehead, sideburns
    const cap = intersect(cran(0.012), union([
      rbox([0, 0.36 * S, -0.02], [0.25, 0.1, 0.25], 0.0),
      rbox([0, 0.25 * S, -0.12], [0.25, 0.25, 0.1], 0.0),
    ], 0.04), 0.01);
    parts.push(cap);
    for (const s of [1, -1]) parts.push(rbox([s * 0.165 * S, 0.22 * S, 0.06 * S], [0.012, 0.045, 0.025], 0.01, { mat: M.HAIR }));
  } else if (style === 'side') {
    parts.push(intersect(cran(0.016), rbox([0, 0.37 * S, 0], [0.25, 0.11, 0.25], 0), 0.01));
    parts.push(ellipsoid([0.04 * S, 0.43 * S, 0.06 * S], [0.12 * S, 0.04 * S, 0.1 * S], { rot: [0.3, 0, -0.25], mat: M.HAIR }));
    for (const s of [1, -1]) parts.push(rbox([s * 0.168 * S, 0.24 * S, 0.02], [0.012, 0.06, 0.04], 0.01, { mat: M.HAIR }));
  } else if (style === 'pompadour') {
    parts.push(intersect(cran(0.014), rbox([0, 0.37 * S, -0.02], [0.25, 0.11, 0.25], 0), 0.01));
    parts.push(ellipsoid([0, 0.45 * S, 0.08 * S], [0.12 * S, 0.06 * S, 0.1 * S], { rot: [-0.4, 0, 0], mat: M.HAIR }));
  } else if (style === 'bun') {
    parts.push(intersect(cran(0.014), rbox([0, 0.33 * S, -0.05], [0.25, 0.14, 0.25], 0), 0.01));
    parts.push(sphere([0, 0.47 * S, -0.06 * S], 0.075 * S, { mat: M.HAIR }));
    parts.push(torus([0, 0.43 * S, -0.05 * S], 0.05 * S, 0.012, { rot: [0.4, 0, 0], mat: M.ACCENT }));
  } else if (style === 'bob') {
    parts.push(intersect(cran(0.03), union([
      rbox([0, 0.34 * S, -0.02], [0.3, 0.13, 0.3], 0),
      rbox([0, 0.2 * S, -0.1], [0.3, 0.2, 0.1], 0),
      rbox([0.2, 0.18, 0], [0.06, 0.2, 0.2], 0), rbox([-0.2, 0.18, 0], [0.06, 0.2, 0.2], 0),
    ], 0.03), 0.01));
    parts.push(ellipsoid([0.05 * S, 0.4 * S, 0.12 * S], [0.12 * S, 0.04 * S, 0.06 * S], { rot: [0.5, 0, -0.3], mat: M.HAIR }));
  } else if (style === 'curly') {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996, r = 0.15 * S, yv = 0.3 * S + (i % 5) * 0.022 * S;
      const t = (i / 22);
      const th = t * Math.PI * 0.55;
      parts.push(sphere([Math.cos(a) * r * Math.cos(th), 0.27 * S + Math.sin(th) * 0.2 * S, Math.sin(a) * r * Math.cos(th) - 0.02], 0.055 * S, { mat: M.HAIR }));
    }
    return subtract(union(parts, 0.02), [ellipsoid([0, 0.2 * S, 0.17 * S], [0.15, 0.13, 0.08])], 0.02);
  } else if (style === 'spiky') {
    parts.push(intersect(cran(0.012), rbox([0, 0.37 * S, -0.02], [0.25, 0.11, 0.25], 0), 0.01));
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 2.2;
      parts.push(roundCone([Math.sin(a) * 0.08 * S, 0.4 * S, Math.cos(a) * 0.05 - 0.02], [Math.sin(a) * 0.14 * S, 0.52 * S, Math.cos(a) * 0.1 - 0.05], 0.04 * S, 0.008, { mat: M.HAIR }));
    }
  } else if (style === 'ponytail') {
    parts.push(intersect(cran(0.014), rbox([0, 0.33 * S, -0.05], [0.25, 0.14, 0.25], 0), 0.01));
    parts.push(bezierTube([0, 0.36 * S, -0.17 * S], [0, 0.32 * S, -0.3 * S], [0, 0.12 * S, -0.26 * S], 0.05 * S, 0.02 * S, 8, { mat: M.HAIR }));
  } else if (style === 'long') {
    parts.push(intersect(cran(0.022), rbox([0, 0.34 * S, -0.04], [0.3, 0.13, 0.3], 0), 0.01));
    parts.push(roundCone([0, 0.3 * S, -0.08], [0, 0.02, -0.12], 0.17 * S, 0.14 * S, { mat: M.HAIR }));
    for (const s of [1, -1]) parts.push(roundCone([s * 0.15 * S, 0.3 * S, 0.0], [s * 0.15 * S, 0.06, -0.02], 0.045, 0.05, { mat: M.HAIR }));
    return subtract(union(parts, 0.04), [ellipsoid([0, 0.18 * S, 0.12], [0.165 * S, 0.24 * S, 0.17 * S])], 0.02);
  } else if (style === 'fringe') {
    parts.push(intersect(cran(0.014), rbox([0, 0.35 * S, -0.02], [0.25, 0.12, 0.25], 0), 0.01));
    for (const s of [1, -1, 0]) parts.push(ellipsoid([s * 0.06 * S, 0.37 * S, 0.14 * S], [0.06 * S, 0.035 * S, 0.04 * S], { rot: [0.5, 0, s * 0.3], mat: M.HAIR }));
  } else if (style === 'wisps') {
    // bald on top with fluffy side tufts (old rich guy)
    for (const s of [1, -1]) {
      parts.push(ellipsoid([s * 0.16 * S, 0.27 * S, -0.04 * S], [0.04 * S, 0.06 * S, 0.09 * S], { mat: M.HAIR }));
      parts.push(ellipsoid([s * 0.14 * S, 0.3 * S, -0.1 * S], [0.04 * S, 0.05 * S, 0.06 * S], { mat: M.HAIR }));
    }
    parts.push(ellipsoid([0, 0.27 * S, -0.16 * S], [0.1 * S, 0.06 * S, 0.04 * S], { mat: M.HAIR }));
  }
  return union(parts, 0.03);
}

export function buildFacialHair(style, S = 1) {
  if (!style || style === 'none') return null;
  const y = 0.135 * S, z = 0.178 * S;
  if (style === 'handlebar') {
    const p = [];
    for (const s of [1, -1]) {
      p.push(chain([[0, y, z], [s * 0.04, y - 0.006, z - 0.004], [s * 0.08, y + 0.0, z - 0.02], [s * 0.11, y + 0.025, z - 0.04], [s * 0.115, y + 0.05, z - 0.045], [s * 0.1, y + 0.058, z - 0.04]],
        [0.022, 0.02, 0.016, 0.011, 0.008, 0.006], { mat: M.HAIR, k: 0.01 }));
    }
    return union(p, 0.01);
  }
  if (style === 'chevron') {
    return union([ellipsoid([0, y, z - 0.005], [0.07 * S, 0.022 * S, 0.03 * S], { rot: [0.2, 0, 0], mat: M.HAIR })], 0);
  }
  if (style === 'pencil') {
    return union([capsule([-0.045 * S, y + 0.002, z - 0.012], [0.045 * S, y + 0.002, z - 0.012], 0.006, { mat: M.HAIR })], 0);
  }
  if (style === 'walrus') {
    const p = [];
    for (const s of [1, -1]) p.push(roundCone([s * 0.015, y + 0.005, z + 0.005], [s * 0.075, y - 0.035, z - 0.025], 0.028, 0.014, { mat: M.HAIR }));
    return union(p, 0.02);
  }
  if (style === 'beard') {
    return union([
      subtract(ellipsoid([0, 0.1 * S, 0.08 * S], [0.17 * S, 0.13 * S, 0.14 * S], { mat: M.HAIR }), [ellipsoid([0, 0.2 * S, 0.06], [0.2, 0.09, 0.2]), ellipsoid([0, 0.1 * S, 0.18 * S], [0.045, 0.022, 0.05])], 0.02),
      ellipsoid([0, y, z - 0.005], [0.07 * S, 0.024 * S, 0.03 * S], { mat: M.HAIR }),
    ], 0.02);
  }
  if (style === 'goatee') {
    return union([ellipsoid([0, 0.06 * S, 0.13 * S], [0.04 * S, 0.045 * S, 0.035 * S], { mat: M.HAIR }),
      ellipsoid([0, y, z - 0.006], [0.055 * S, 0.016 * S, 0.025 * S], { mat: M.HAIR })], 0.02);
  }
  return null;
}

export function buildHat(type, S = 1) {
  if (!type || type === 'none') return null;
  const top = 0.43 * S;
  if (type === 'fedora') {
    const crown = subtract(roundCone([0, top - 0.05, -0.005], [0, top + 0.07, -0.01], 0.165 * S, 0.135 * S, { mat: M.X1 }),
      [ellipsoid([0, top + 0.12, -0.01], [0.04, 0.05, 0.1], { mat: M.X1 }), ellipsoid([0.08, top + 0.1, 0.1], [0.035, 0.06, 0.04], { mat: M.X1 }), ellipsoid([-0.08, top + 0.1, 0.1], [0.035, 0.06, 0.04], { mat: M.X1 })], 0.03);
    const brimBase = cyl([0, top - 0.045, 0.0], 0.255 * S, 0.008, 0.007, { mat: M.X1 });
    const brimCurl = union([torus([0, top - 0.035, 0.0], 0.245 * S, 0.012, { sz: 1.0, mat: M.X1 })], 0);
    const band = torus([0, top - 0.025, -0.006], 0.161 * S, 0.02, { squash: 0.9, mat: M.ACCENT });
    const bow = ellipsoid([0.14 * S, top - 0.022, 0.07], [0.02, 0.018, 0.012], { rot: [0, 0.9, 0], mat: M.ACCENT });
    return { tree: union([crown, union([brimBase, brimCurl], 0.02), band, bow], 0.006), headInside: true };
  }
  if (type === 'tophat') {
    const t = union([
      cyl([0, top + 0.08, -0.01], 0.13 * S, 0.14, 0.012, { mat: M.X1 }),
      cyl([0, top - 0.04, -0.01], 0.21 * S, 0.008, 0.008, { mat: M.X1 }),
      torus([0, top - 0.035, -0.01], 0.2 * S, 0.012, { mat: M.X1 }),
      cyl([0, top - 0.0, -0.01], 0.133 * S, 0.026, 0.003, { mat: M.ACCENT }),
    ], 0.012);
    return { tree: t };
  }
  if (type === 'cap' || type === 'guardcap') {
    const dome = intersect(ellipsoid([0, top - 0.03, -0.01], [0.18 * S, 0.12 * S, 0.185 * S], { mat: M.X1 }), rbox([0, top + 0.1, 0], [0.3, 0.13, 0.3], 0), 0.01);
    const parts = [dome];
    if (type === 'guardcap') {
      parts.push(cyl([0, top + 0.06, 0.0], 0.19 * S, 0.035, 0.03, { mat: M.X1 }));
      parts.push(cyl([0, top - 0.0, -0.005], 0.177 * S, 0.022, 0.006, { mat: M.DARK }));
      parts.push(rbox([0, top - 0.02, 0.19 * S], [0.11, 0.008, 0.06], 0.008, { rot: [0.35, 0, 0], mat: M.DARK }));
      parts.push(rbox([0, top + 0.04, 0.188 * S], [0.03, 0.025, 0.008], 0.008, { rot: [-0.2, 0, 0], mat: M.GOLD }));
      parts.push(capsule([-0.1, top + 0.0, 0.17 * S], [0.1, top + 0.0, 0.17 * S], 0.006, { mat: M.GOLD }));
    } else {
      parts.push(rbox([0, top - 0.035, 0.2 * S], [0.12, 0.008, 0.07], 0.008, { rot: [0.12, 0, 0], mat: M.X1 }));
      parts.push(sphere([0, top + 0.09, -0.01], 0.015, { mat: M.X1 }));
    }
    return { tree: union(parts, 0.01) };
  }
  if (type === 'chef') {
    const puffs = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      puffs.push(sphere([Math.cos(a) * 0.09, top + 0.2, Math.sin(a) * 0.09 - 0.01], 0.085, { mat: M.WHITE }));
    }
    puffs.push(sphere([0, top + 0.24, -0.01], 0.1, { mat: M.WHITE }));
    puffs.push(cyl([0, top + 0.06, -0.01], 0.165 * S, 0.085, 0.02, { mat: M.WHITE }));
    return { tree: union(puffs, 0.04) };
  }
  if (type === 'straw') {
    return {
      tree: union([
        roundCone([0, top - 0.04, -0.01], [0, top + 0.08, -0.01], 0.16, 0.13, { mat: M.X1 }),
        cyl([0, top - 0.04, -0.01], 0.3, 0.008, 0.008, { mat: M.X1 }),
        torus([0, top - 0.035, -0.01], 0.29, 0.012, { mat: M.X1 }),
        torus([0, top - 0.01, -0.01], 0.158, 0.018, { mat: M.ACCENT }),
      ], 0.015),
    };
  }
  if (type === 'beanie') {
    return {
      tree: union([
        intersect(ellipsoid([0, top - 0.05, -0.01], [0.185, 0.17, 0.19], { mat: M.X1 }), rbox([0, top + 0.12, 0], [0.3, 0.2, 0.3], 0), 0.01),
        torus([0, top - 0.06, -0.01], 0.172, 0.03, { squash: 1.3, mat: M.X1 }),
        sphere([0, top + 0.13, -0.01], 0.05, { mat: M.WHITE }),
      ], 0.02),
    };
  }
  if (type === 'captain') {
    return {
      tree: union([
        cyl([0, top + 0.03, -0.0], 0.2, 0.04, 0.035, { mat: M.WHITE }),
        cyl([0, top - 0.02, -0.0], 0.175, 0.025, 0.005, { mat: M.DARK }),
        rbox([0, top - 0.04, 0.19], [0.11, 0.008, 0.06], 0.008, { rot: [0.3, 0, 0], mat: M.DARK }),
        rbox([0, top + 0.0, 0.19], [0.035, 0.022, 0.008], 0.008, { mat: M.GOLD }),
      ], 0.01),
    };
  }
  if (type === 'furhat') {
    return { tree: union([cyl([0, top + 0.03, -0.01], 0.2, 0.09, 0.08, { mat: M.X1 }), torus([0, top - 0.04, -0.01], 0.18, 0.04, { mat: M.X1 })], 0.04) };
  }
  if (type === 'cowboy') {
    return {
      tree: union([
        subtract(roundCone([0, top - 0.04, -0.01], [0, top + 0.1, -0.01], 0.16, 0.14, { mat: M.X1 }), [ellipsoid([0, top + 0.15, -0.01], [0.04, 0.05, 0.12])], 0.03),
        cyl([0, top - 0.04, -0.01], 0.34, 0.008, 0.008, { mat: M.X1 }),
        torus([0.0, top - 0.0, -0.01], 0.3, 0.03, { squash: 1.5, sz: 1.0, rot: [0, 0, 0], mat: M.X1 }),
        torus([0, top - 0.02, -0.01], 0.158, 0.016, { mat: M.ACCENT }),
      ], 0.015),
    };
  }
  if (type === 'helmet') { // tech helmet / visor
    return {
      tree: union([
        intersect(ellipsoid([0, top - 0.08, -0.01], [0.2, 0.2, 0.21], { mat: M.X1 }), rbox([0, top + 0.05, 0], [0.3, 0.2, 0.3], 0), 0.01),
        rbox([0, top - 0.02, 0.17], [0.16, 0.025, 0.04], 0.02, { mat: M.ACCENT }),
      ], 0.02),
    };
  }
  if (type === 'crown') {
    const p = [cyl([0, top + 0.0, -0.01], 0.15, 0.04, 0.008, { mat: M.GOLD })];
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.push(roundCone([Math.cos(a) * 0.15, top + 0.03, Math.sin(a) * 0.15 - 0.01], [Math.cos(a) * 0.15, top + 0.1, Math.sin(a) * 0.15 - 0.01], 0.025, 0.01, { mat: M.GOLD })); p.push(sphere([Math.cos(a) * 0.15, top + 0.11, Math.sin(a) * 0.15 - 0.01], 0.014, { mat: M.ACCENT })); }
    return { tree: union(p, 0.008) };
  }
  if (type === 'headphones') {
    return {
      tree: union([
        torus([0, 0.27, -0.01], 0.185, 0.014, { rot: [0, 0, Math.PI / 2], mat: M.X1 }),
        cyl([0.18, 0.22, 0], 0.055, 0.028, 0.02, { rot: [0, 0, Math.PI / 2], mat: M.X1 }),
        cyl([-0.18, 0.22, 0], 0.055, 0.028, 0.02, { rot: [0, 0, Math.PI / 2], mat: M.X1 }),
      ], 0.01),
    };
  }
  return null;
}

export function buildGlasses(type, eyeY, eyeX, eyeZ, eyeR, S = 1) {
  if (!type || type === 'none') return null;
  if (type === 'monocle') {
    return union([
      torus([eyeX, eyeY, eyeZ + eyeR * 0.75], eyeR * 1.08, 0.006, { rot: [Math.PI / 2, 0, 0], mat: M.GOLD }),
      bezierTube([eyeX + eyeR, eyeY - 0.03, eyeZ + eyeR * 0.6], [eyeX + 0.1, eyeY - 0.15, eyeZ], [eyeX + 0.05, eyeY - 0.26, eyeZ - 0.05], 0.003, 0.003, 10, { mat: M.GOLD }),
    ], 0.003);
  }
  if (type === 'shades') {
    return union([
      rbox([eyeX, eyeY, eyeZ + eyeR * 0.85], [eyeR * 1.05, eyeR * 0.75, 0.01], 0.02, { mat: M.DARK }),
      rbox([-eyeX, eyeY, eyeZ + eyeR * 0.85], [eyeR * 1.05, eyeR * 0.75, 0.01], 0.02, { mat: M.DARK }),
      capsule([-eyeX * 0.3, eyeY + 0.01, eyeZ + eyeR * 0.9], [eyeX * 0.3, eyeY + 0.01, eyeZ + eyeR * 0.9], 0.006, { mat: M.GOLD }),
      capsule([eyeX + eyeR, eyeY + 0.01, eyeZ + eyeR * 0.7], [0.17 * S, eyeY + 0.02, -0.02], 0.006, { mat: M.GOLD }),
      capsule([-eyeX - eyeR, eyeY + 0.01, eyeZ + eyeR * 0.7], [-0.17 * S, eyeY + 0.02, -0.02], 0.006, { mat: M.GOLD }),
    ], 0.004);
  }
  if (type === 'round') {
    return union([
      torus([eyeX, eyeY, eyeZ + eyeR * 0.85], eyeR * 1.1, 0.007, { rot: [Math.PI / 2, 0, 0], mat: M.DARK }),
      torus([-eyeX, eyeY, eyeZ + eyeR * 0.85], eyeR * 1.1, 0.007, { rot: [Math.PI / 2, 0, 0], mat: M.DARK }),
      bezierTube([-eyeX + eyeR * 1.05, eyeY + 0.005, eyeZ + eyeR * 0.9], [0, eyeY + 0.03, eyeZ + eyeR * 1.0], [eyeX - eyeR * 1.05, eyeY + 0.005, eyeZ + eyeR * 0.9], 0.006, 0.006, 6, { mat: M.DARK }),
    ], 0.004);
  }
  if (type === 'goggles') {
    return union([
      torus([eyeX, eyeY, eyeZ + eyeR * 0.8], eyeR * 1.15, 0.014, { rot: [Math.PI / 2, 0, 0], mat: M.X2 }),
      torus([-eyeX, eyeY, eyeZ + eyeR * 0.8], eyeR * 1.15, 0.014, { rot: [Math.PI / 2, 0, 0], mat: M.X2 }),
      torus([0, eyeY, -0.01], 0.19 * S, 0.012, { sz: 1.05, squash: 1, rot: [0, 0, 0], mat: M.X2 }),
    ], 0.01);
  }
  return null;
}

// ---------------------------------------------------------------- HANDS
// wrist at origin, fingers along -Y, palm faces -X (LEFT hand); right = mirrored.
export function buildHand(pose = 'relaxed', side = 1, opts = {}) {
  const sc = opts.scale || 1;
  const parts = [];
  const mx = (p) => [p[0] * side * sc, p[1] * sc, p[2] * sc];
  // palm: slightly cupped, thicker at the heel
  parts.push(ellipsoid(mx([0.0, -0.05, 0.002]), [0.024 * sc, 0.045 * sc, 0.043 * sc], { mat: M.SKIN }));
  parts.push(ellipsoid(mx([-0.004, -0.028, 0.012]), [0.022 * sc, 0.03 * sc, 0.03 * sc], { mat: M.SKIN })); // thumb heel
  parts.push(roundCone(mx([0, 0.02, 0]), mx([0, -0.025, 0.0]), 0.03 * sc, 0.033 * sc, { mat: M.SKIN })); // wrist
  const curls = {
    relaxed: [[0.25, 0.35, 0.3], [0.3, 0.4, 0.3], [0.35, 0.45, 0.35], [0.4, 0.5, 0.35]],
    grip: [[1.25, 1.45, 0.9], [1.3, 1.5, 0.9], [1.35, 1.5, 0.9], [1.4, 1.5, 0.9]],
    open: [[0.05, 0.08, 0.06], [0.03, 0.06, 0.05], [0.06, 0.08, 0.06], [0.1, 0.1, 0.08]],
    point: [[0.05, 0.06, 0.05], [1.3, 1.5, 0.9], [1.35, 1.5, 0.9], [1.4, 1.5, 0.9]],
    hold: [[0.75, 0.85, 0.6], [0.8, 0.9, 0.6], [0.85, 0.95, 0.6], [0.9, 1.0, 0.6]],
    fist: [[1.6, 1.7, 1.2], [1.6, 1.7, 1.2], [1.6, 1.7, 1.2], [1.6, 1.7, 1.2]],
    thumbsup: [[1.6, 1.7, 1.2], [1.6, 1.7, 1.2], [1.6, 1.7, 1.2], [1.6, 1.7, 1.2]],
  }[pose] || [[0.25, 0.35, 0.3], [0.3, 0.4, 0.3], [0.35, 0.45, 0.35], [0.4, 0.5, 0.35]];
  const fz = [0.028, 0.0095, -0.0095, -0.027];
  const lens = [[0.03, 0.022, 0.019], [0.033, 0.024, 0.02], [0.031, 0.022, 0.019], [0.025, 0.018, 0.016]];
  const rads = [0.0118, 0.0122, 0.0116, 0.0106];
  for (let f = 0; f < 4; f++) {
    let p = [0, -0.088 + (f === 3 ? 0.006 : 0) + (f === 0 ? 0.002 : 0), fz[f]];
    let th = 0;
    const pts = [p], rs = [rads[f] * 1.05];
    for (let j = 0; j < 3; j++) {
      th += curls[f][j];
      const L = lens[f][j];
      p = [p[0] - Math.sin(th) * L, p[1] - Math.cos(th) * L, p[2] + (fz[f] * 0.05)];
      pts.push(p); rs.push(rads[f] * (1 - 0.08 * (j + 1)));
    }
    parts.push(chain(pts.map(mx), rs.map(r => r * sc), { mat: M.SKIN, k: 0.006 }));
    // fingernail
    const tip = pts[3], prev = pts[2];
    const dir = [tip[0] - prev[0], tip[1] - prev[1], tip[2] - prev[2]];
    parts.push(ellipsoid(mx([tip[0] + 0.006 - dir[0] * 0.2, tip[1] - dir[1] * 0.2, tip[2]]), [0.004 * sc, 0.008 * sc, 0.0075 * sc], { mat: M.LIP, rot: [0, 0, side * th] }));
  }
  // thumb
  const tpose = {
    relaxed: [[-0.006, -0.03, 0.03], [-0.012, -0.055, 0.052], [-0.02, -0.075, 0.062], [-0.03, -0.09, 0.064]],
    grip: [[-0.006, -0.03, 0.03], [-0.02, -0.05, 0.045], [-0.038, -0.07, 0.035], [-0.048, -0.085, 0.018]],
    open: [[-0.004, -0.03, 0.03], [-0.006, -0.05, 0.06], [-0.008, -0.068, 0.08], [-0.01, -0.082, 0.095]],
    point: [[-0.006, -0.03, 0.03], [-0.02, -0.05, 0.045], [-0.035, -0.07, 0.035], [-0.045, -0.085, 0.02]],
    hold: [[-0.006, -0.03, 0.03], [-0.016, -0.052, 0.05], [-0.03, -0.072, 0.05], [-0.042, -0.088, 0.042]],
    fist: [[-0.006, -0.03, 0.03], [-0.025, -0.05, 0.04], [-0.045, -0.075, 0.025], [-0.05, -0.09, 0.0]],
    thumbsup: [[-0.006, -0.03, 0.03], [-0.01, -0.01, 0.045], [-0.012, 0.015, 0.05], [-0.012, 0.035, 0.05]],
  }[pose] || null;
  const tp = tpose || [[-0.006, -0.03, 0.03], [-0.012, -0.055, 0.052], [-0.02, -0.075, 0.062], [-0.03, -0.09, 0.064]];
  parts.push(chain(tp.map(mx), [0.016 * sc, 0.0145 * sc, 0.0128 * sc, 0.012 * sc], { mat: M.SKIN, k: 0.008 }));
  let hand = union(parts, 0.012);
  if (opts.glove) hand = union([hand], 0);
  // sleeve + cuff for first-person arms
  if (opts.sleeve) {
    const s = opts.sleeve;
    const sl = union([
      roundCone(mx([0, s.len, 0]), mx([0, 0.005, 0]), s.r1, s.r0, { mat: M.CLOTH1 }),
      torus(mx([0, 0.025, 0]), s.r0 * 0.96 / sc, 0.011, { mat: s.cuffMat ?? M.BELT }),
    ], 0.008);
    const hollow = subtract(sl, [sphere(mx([0, -0.02, 0]), s.r0 * 0.72, { mat: M.DARK, bias: 0.003 })], 0.008);
    if (s.shirt) hand = union([hand, torus(mx([0, 0.012, 0]), s.r0 * 0.72 / sc, 0.008, { mat: M.CLOTH2 })], 0.004);
    hand = union([hand, hollow], 0.004);
  }
  return hand;
}

// ---------------------------------------------------------------- SHOES
// local origin at ankle; sole at y = -ankleY
export function buildShoe(type = 'oxford', ankleY = 0.085, side = 1) {
  const g = -ankleY;
  const p = [];
  if (type === 'boot') {
    p.push(roundCone([0, 0.05, -0.005], [0, g + 0.04, 0.0], 0.068, 0.064, { mat: M.SHOE }));
    p.push(ellipsoid([0, g + 0.04, 0.07], [0.064, 0.045, 0.1], { mat: M.SHOE }));
    p.push(rbox([0, g + 0.012, 0.035], [0.066, 0.013, 0.13], 0.012, { mat: M.SOLE }));
    return union(p, 0.03);
  }
  if (type === 'sneaker') {
    p.push(ellipsoid([0, g + 0.045, 0.06], [0.062, 0.048, 0.115], { mat: M.SHOE }));
    p.push(ellipsoid([0, g + 0.05, -0.02], [0.058, 0.05, 0.07], { mat: M.SHOE }));
    p.push(rbox([0, g + 0.014, 0.03], [0.066, 0.016, 0.14], 0.014, { mat: M.WHITE }));
    for (let i = 0; i < 3; i++) p.push(capsule([-0.03, g + 0.075 - i * 0.004, 0.04 + i * 0.025], [0.03, g + 0.075 - i * 0.004, 0.04 + i * 0.025], 0.005, { mat: M.WHITE }));
    return union(p, 0.025);
  }
  if (type === 'heel') {
    p.push(ellipsoid([0, g + 0.03, 0.06], [0.045, 0.035, 0.09], { mat: M.SHOE }));
    p.push(capsule([0, g + 0.04, -0.035], [0, g + 0.006, -0.04], 0.01, { mat: M.SHOE }));
    return union(p, 0.02);
  }
  if (type === 'slipper' || type === 'paw') {
    p.push(ellipsoid([0, g + 0.04, 0.05], [0.06, 0.042, 0.11], { mat: M.SHOE }));
    return union(p, 0.02);
  }
  // oxford / dress shoe
  p.push(ellipsoid([0, g + 0.042, 0.075], [0.06, 0.042, 0.105], { mat: M.SHOE }));
  p.push(ellipsoid([0, g + 0.048, -0.015], [0.055, 0.045, 0.065], { mat: M.SHOE }));
  p.push(rbox([0, g + 0.009, 0.035], [0.062, 0.009, 0.13], 0.009, { mat: M.SOLE }));
  p.push(rbox([0, g + 0.012, -0.045], [0.05, 0.012, 0.035], 0.008, { mat: M.SOLE }));
  // laces bump
  for (let i = 0; i < 3; i++) p.push(capsule([-0.022, g + 0.08 - i * 0.008, 0.035 + i * 0.022], [0.022, g + 0.08 - i * 0.008, 0.035 + i * 0.022], 0.0045, { mat: M.DARK }));
  return subtract(union(p, 0.02), [ellipsoid([0, g + 0.1, -0.005], [0.04, 0.03, 0.04], { mat: M.DARK })], 0.01);
}

// ---------------------------------------------------------------- CAT
export const CAT_BONES = ['root', 'body', 'chest', 'neck', 'head', 'tail1', 'tail2', 'tail3', 'flU', 'flL', 'frU', 'frL', 'blU', 'blL', 'brU', 'brL'];
export const CAT_PARENT = [-1, 0, 1, 2, 3, 1, 5, 6, 2, 8, 2, 10, 1, 12, 1, 14];
export function catJoints(s = 1) {
  return {
    root: [0, 0, 0], body: [0, 0.2 * s, -0.08 * s], chest: [0, 0.21 * s, 0.1 * s], neck: [0, 0.25 * s, 0.16 * s], head: [0, 0.3 * s, 0.2 * s],
    tail1: [0, 0.23 * s, -0.2 * s], tail2: [0, 0.3 * s, -0.27 * s], tail3: [0, 0.4 * s, -0.3 * s],
    flU: [0.055 * s, 0.17 * s, 0.13 * s], flL: [0.055 * s, 0.09 * s, 0.135 * s],
    frU: [-0.055 * s, 0.17 * s, 0.13 * s], frL: [-0.055 * s, 0.09 * s, 0.135 * s],
    blU: [0.06 * s, 0.17 * s, -0.14 * s], blL: [0.06 * s, 0.09 * s, -0.16 * s],
    brU: [-0.06 * s, 0.17 * s, -0.14 * s], brL: [-0.06 * s, 0.09 * s, -0.16 * s],
  };
}
export function buildCatBody(o = {}) {
  const s = o.size || 1;
  const J = catJoints(s);
  const CB = Object.fromEntries(CAT_BONES.map((n, i) => [n, i]));
  const p = [];
  const fat = o.fat || 1;
  p.push(ellipsoid([0, 0.205 * s, -0.06 * s], [0.085 * s * fat, 0.08 * s * fat, 0.15 * s], { bone: CB.body, mat: M.CLOTH1 }));
  p.push(ellipsoid([0, 0.215 * s, 0.09 * s], [0.075 * s * fat, 0.075 * s * fat, 0.08 * s], { bone: CB.chest, mat: M.CLOTH1 }));
  p.push(ellipsoid([0, 0.17 * s, 0.1 * s], [0.055 * s, 0.05 * s, 0.05 * s], { bone: CB.chest, mat: M.CLOTH2 })); // bib
  p.push(roundCone(J.chest, add(J.neck, [0, 0.02, 0.02]), 0.06 * s, 0.05 * s, { bone: CB.neck, mat: M.CLOTH1 }));
  // legs
  for (const [u, l, side, back] of [['flU', 'flL', 1, 0], ['frU', 'frL', -1, 0], ['blU', 'blL', 1, 1], ['brU', 'brL', -1, 1]]) {
    const top = J[u], mid = J[l];
    p.push(roundCone(add(top, [0, 0.03, back ? 0.02 : 0]), mid, back ? 0.045 * s : 0.033 * s, 0.025 * s, { bone: CB[u], mat: M.CLOTH1 }));
    const paw = [mid[0], 0.02 * s, mid[2] + 0.015 * s];
    p.push(roundCone(mid, paw, 0.025 * s, 0.022 * s, { bone: CB[l], mat: M.CLOTH1 }));
    p.push(ellipsoid([paw[0], 0.018 * s, paw[2] + 0.008], [0.026 * s, 0.018 * s, 0.032 * s], { bone: CB[l], mat: M.CLOTH2 }));
  }
  // tail
  p.push(chain([J.tail1, J.tail2, J.tail3, add(J.tail3, [0, 0.09 * s, 0.02 * s])], [0.03 * s, 0.026 * s, 0.024 * s, 0.02 * s].map(r => r * (o.fluffy ? 1.4 : 1)), { k: 0.02, bones: undefined }));
  // assign tail bones by segment
  const tailSegs = [[J.tail1, J.tail2, CB.tail1], [J.tail2, J.tail3, CB.tail2], [J.tail3, add(J.tail3, [0, 0.09 * s, 0.02 * s]), CB.tail3]];
  p.pop();
  tailSegs.forEach(([a, b, bone], i) => p.push(roundCone(a, b, (0.03 - i * 0.004) * s * (o.fluffy ? 1.4 : 1), (0.026 - i * 0.004) * s * (o.fluffy ? 1.4 : 1), { bone, mat: i === 2 && o.tipMat ? o.tipMat : M.CLOTH1 })));
  const paints = [];
  if (o.stripes) {
    for (let i = 0; i < 6; i++) paints.push({ leaf: rbox([0, 0.27 * s, -0.18 * s + i * 0.06 * s], [0.06 * s, 0.03 * s, 0.012 * s], 0.01, { rot: [0.3, 0, 0] }), mat: M.CLOTH2 === 99 ? 0 : M.X1 });
    for (let i = 0; i < 3; i++) paints.push({ leaf: torus([0, 0.29 * s + i * 0.04 * s, -0.27 * s - i * 0.01], 0.03 * s, 0.008 * s, { rot: [0.6, 0, 0] }), mat: M.X1 });
  }
  return { tree: union(p, 0.04), paints, joints: J };
}
export function buildCatHead(o = {}) {
  const s = o.size || 1;
  const p = [];
  // head local origin at head joint
  p.push(ellipsoid([0, 0.04 * s, 0.03 * s], [0.085 * s, 0.075 * s, 0.075 * s], { mat: M.CLOTH1 }));
  for (const sd of [1, -1]) {
    p.push(ellipsoid([sd * 0.055 * s, 0.01 * s, 0.06 * s], [0.045 * s, 0.035 * s, 0.04 * s], { mat: M.CLOTH1 })); // cheek fluff
    // ears
    const ear = subtract(roundCone([sd * 0.05 * s, 0.09 * s, 0.02 * s], [sd * 0.065 * s, 0.15 * s, 0.015 * s], 0.032 * s, 0.006 * s, { mat: M.CLOTH1 }),
      [ellipsoid([sd * 0.054 * s, 0.11 * s, 0.035 * s], [0.016 * s, 0.03 * s, 0.01 * s], { mat: M.LIP })], 0.005);
    p.push(ear);
  }
  p.push(ellipsoid([0, 0.0 * s, 0.095 * s], [0.04 * s, 0.03 * s, 0.03 * s], { mat: M.CLOTH2 })); // muzzle
  p.push(ellipsoid([0, 0.015 * s, 0.122 * s], [0.012 * s, 0.009 * s, 0.008 * s], { mat: M.LIP })); // nose
  const paints = [];
  if (o.stripes) for (let i = 0; i < 3; i++) paints.push({ leaf: rbox([0, 0.1 * s, -0.01 + i * 0.03 * s], [0.012 * s, 0.03 * s, 0.006 * s], 0.004), mat: M.X1 });
  // collar
  const collar = torus([0, -0.04 * s, -0.02 * s], 0.055 * s, 0.009 * s, { rot: [0.6, 0, 0], mat: M.ACCENT });
  const bell = sphere([0, -0.07 * s, 0.03 * s], 0.012 * s, { mat: M.GOLD });
  return { tree: union([union(p, 0.025), collar, bell], 0.004), paints };
}

// mouth shapes (sculpted, placed on the face surface)
export function buildMouth(kind, S = 1) {
  const r = 0.045 * S;
  if (kind === 'smile') return union([bezierTube([-r, 0.012, 0], [0, -0.02, 0.006], [r, 0.012, 0], 0.0075, 0.0075, 10, { mat: M.DARK })], 0);
  if (kind === 'frown') return union([bezierTube([-r * 0.8, -0.01, 0], [0, 0.016, 0.006], [r * 0.8, -0.01, 0], 0.0075, 0.0075, 10, { mat: M.DARK })], 0);
  if (kind === 'line') return union([capsule([-r * 0.6, 0, 0], [r * 0.6, 0, 0], 0.007, { mat: M.DARK })], 0);
  if (kind === 'smirk') return union([bezierTube([-r * 0.7, -0.002, 0], [r * 0.2, -0.01, 0.006], [r * 0.8, 0.014, 0], 0.007, 0.007, 10, { mat: M.DARK })], 0);
  if (kind === 'grin') {
    // open big smile with teeth + tongue
    const outer = intersect(ellipsoid([0, -0.004, 0], [r * 1.1, 0.032 * S, 0.02], { mat: M.DARK }), rbox([0, -0.04, 0], [0.1, 0.04, 0.05], 0), 0.004);
    return union([outer, rbox([0, -0.005, 0.006], [r * 0.8, 0.009 * S, 0.012], 0.004, { mat: M.WHITE }), ellipsoid([0, -0.024 * S, 0.004], [r * 0.45, 0.01, 0.014], { mat: M.LIP })], 0.002);
  }
  if (kind === 'o') return union([ellipsoid([0, -0.006, 0], [0.022 * S, 0.028 * S, 0.016], { mat: M.DARK }), ellipsoid([0, -0.02 * S, 0.004], [0.012, 0.007, 0.012], { mat: M.LIP })], 0.002);
  if (kind === 'shock') return union([ellipsoid([0, -0.012, 0], [0.03 * S, 0.04 * S, 0.018], { mat: M.DARK }), rbox([0, 0.016 * S, 0.006], [0.018, 0.006, 0.01], 0.003, { mat: M.WHITE }), ellipsoid([0, -0.035 * S, 0.004], [0.016, 0.009, 0.012], { mat: M.LIP })], 0.002);
  if (kind === 'teeth') return union([rbox([0, 0, 0], [r * 0.8, 0.014 * S, 0.01], 0.008, { mat: M.WHITE }), capsule([-r * 0.8, 0, 0.004], [r * 0.8, 0, 0.004], 0.003, { mat: M.DARK })], 0.002);
  return null;
}
