// Signed-distance-field sculpting toolkit + narrow-band Surface Nets mesher.
// Every character / organic prop in the game is "sculpted" here as a tree of
// smoothly-blended primitives and then polygonised into ONE seamless surface,
// so limbs flow into bodies instead of being glued-together parts.

const { abs, sqrt, max, min, exp } = Math;

function smin(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = max(k - abs(a - b), 0) / k;
  return (a < b ? a : b) - h * h * k * 0.25;
}
function smax(a, b, k) { return -smin(-a, -b, k); }

function rotMatInv(rot) {
  // Euler XYZ -> rotation matrix R, return R^T (inverse) as flat array
  const [x, y, z] = rot;
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  // R = Rz * Ry * Rx  (three.js 'XYZ' order means matrix = Rx*Ry*Rz applied... we use intrinsic XYZ = Rx*Ry*Rz)
  const m00 = cy * cz, m01 = -cy * sz, m02 = sy;
  const m10 = cx * sz + sx * sy * cz, m11 = cx * cz - sx * sy * sz, m12 = -sx * cy;
  const m20 = sx * sz - cx * sy * cz, m21 = sx * cz + cx * sy * sz, m22 = cx * cy;
  // inverse = transpose
  return [m00, m10, m20, m01, m11, m21, m02, m12, m22];
}

function leaf(f, bounds, o) {
  return {
    kind: 'leaf', f, bounds,
    mat: o.mat ?? 0, bone: o.bone ?? -1, bias: o.bias ?? 0,
    blend: o.blend, bones: o.bones, rough: o.rough,
  };
}

export function sphere(c, r, o = {}) {
  const [cx, cy, cz] = c;
  return leaf((x, y, z) => {
    const dx = x - cx, dy = y - cy, dz = z - cz;
    return sqrt(dx * dx + dy * dy + dz * dz) - r;
  }, [cx - r, cy - r, cz - r, cx + r, cy + r, cz + r], o);
}

export function ellipsoid(c, r, o = {}) {
  const [cx, cy, cz] = c; const [rx, ry, rz] = r;
  const m = o.rot ? rotMatInv(o.rot) : null;
  const R = max(rx, ry, rz);
  return leaf((x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const qx = m[0] * px + m[1] * py + m[2] * pz, qy = m[3] * px + m[4] * py + m[5] * pz, qz = m[6] * px + m[7] * py + m[8] * pz; px = qx; py = qy; pz = qz; }
    const ax = px / rx, ay = py / ry, az = pz / rz;
    const k0 = sqrt(ax * ax + ay * ay + az * az);
    const bx = px / (rx * rx), by = py / (ry * ry), bz = pz / (rz * rz);
    const k1 = sqrt(bx * bx + by * by + bz * bz);
    if (k1 < 1e-9) return -min(rx, ry, rz);
    return k0 * (k0 - 1) / k1;
  }, [cx - R, cy - R, cz - R, cx + R, cy + R, cz + R], o);
}

// Round cone between points a and b with radii ra, rb (iq)
export function roundCone(a, b, ra, rb, o = {}) {
  const [ax, ay, az] = a; const [bx, by, bz] = b;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = ra - rb; const a2 = l2 - rr * rr; const il2 = 1 / l2;
  const R = max(ra, rb);
  const f = (x, y, z) => {
    const pax = x - ax, pay = y - ay, paz = z - az;
    const yv = pax * bax + pay * bay + paz * baz;
    const zv = yv - l2;
    const xvx = pax * l2 - bax * yv, xvy = pay * l2 - bay * yv, xvz = paz * l2 - baz * yv;
    const x2 = xvx * xvx + xvy * xvy + xvz * xvz;
    const y2 = yv * yv * l2; const z2 = zv * zv * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zv) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yv) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - ra;
    return (sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
  };
  return leaf(f, [min(ax, bx) - R, min(ay, by) - R, min(az, bz) - R, max(ax, bx) + R, max(ay, by) + R, max(az, bz) + R], o);
}

export function capsule(a, b, r, o = {}) { return roundCone(a, b, r, r, o); }

export function rbox(c, half, rad, o = {}) {
  const [cx, cy, cz] = c; const [hx, hy, hz] = half;
  const m = o.rot ? rotMatInv(o.rot) : null;
  const R = sqrt(hx * hx + hy * hy + hz * hz);
  return leaf((x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const qx = m[0] * px + m[1] * py + m[2] * pz, qy = m[3] * px + m[4] * py + m[5] * pz, qz = m[6] * px + m[7] * py + m[8] * pz; px = qx; py = qy; pz = qz; }
    const qx = abs(px) - hx + rad, qy = abs(py) - hy + rad, qz = abs(pz) - hz + rad;
    const mx = max(qx, 0), my = max(qy, 0), mz = max(qz, 0);
    return sqrt(mx * mx + my * my + mz * mz) + min(max(qx, max(qy, qz)), 0) - rad;
  }, [cx - R, cy - R, cz - R, cx + R, cy + R, cz + R], o);
}

export function torus(c, Rm, r, o = {}) {
  const [cx, cy, cz] = c;
  const m = o.rot ? rotMatInv(o.rot) : null;
  const sy = o.squash ?? 1; // vertical squash of the ring tube
  const B = Rm + r;
  return leaf((x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const qx = m[0] * px + m[1] * py + m[2] * pz, qy = m[3] * px + m[4] * py + m[5] * pz, qz = m[6] * px + m[7] * py + m[8] * pz; px = qx; py = qy; pz = qz; }
    const qx = sqrt(px * px + pz * pz) - Rm; const qy = py / sy;
    return (sqrt(qx * qx + qy * qy) - r) * min(1, sy);
  }, [cx - B, cy - B, cz - B, cx + B, cy + B, cz + B], o);
}

// Cylinder along local Y with rounded edges
export function cyl(c, r, hh, rad, o = {}) {
  const [cx, cy, cz] = c;
  const m = o.rot ? rotMatInv(o.rot) : null;
  const B = sqrt(r * r + hh * hh);
  return leaf((x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const qx = m[0] * px + m[1] * py + m[2] * pz, qy = m[3] * px + m[4] * py + m[5] * pz, qz = m[6] * px + m[7] * py + m[8] * pz; px = qx; py = qy; pz = qz; }
    const dx = sqrt(px * px + pz * pz) - r + rad, dy = abs(py) - hh + rad;
    const mx = max(dx, 0), my = max(dy, 0);
    return min(max(dx, dy), 0) + sqrt(mx * mx + my * my) - rad;
  }, [cx - B, cy - B, cz - B, cx + B, cy + B, cz + B], o);
}

// A smooth tube through a list of points with per-point radius (union of round cones)
export function chain(points, radii, o = {}) {
  const kids = [];
  for (let i = 0; i < points.length - 1; i++) {
    const ra = Array.isArray(radii) ? radii[i] : radii;
    const rb = Array.isArray(radii) ? radii[i + 1] : radii;
    kids.push(roundCone(points[i], points[i + 1], ra, rb, { ...o, blend: undefined }));
  }
  return union(kids, o.k ?? 0.004, o);
}

// Quadratic bezier sampled into a chain
export function bezierTube(p0, p1, p2, r0, r1, segs = 8, o = {}) {
  const pts = [], rs = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1], u * u * p0[2] + 2 * u * t * p1[2] + t * t * p2[2]]);
    rs.push(typeof r1 === 'function' ? r1(t) : r0 + (r1 - r0) * t);
  }
  return chain(pts, rs, o);
}

export function union(children, k = 0, o = {}) {
  return { kind: 'union', children: children.filter(Boolean), k, blend: o.blend };
}
export function subtract(base, cutters, k = 0, o = {}) {
  return { kind: 'sub', base, cutters: (Array.isArray(cutters) ? cutters : [cutters]).filter(Boolean), k, blend: o.blend };
}
export function intersect(a, b, k = 0, o = {}) {
  return { kind: 'int', a, b, k, blend: o.blend };
}

function compile(node) {
  if (node.kind === 'leaf') return node.f;
  if (node.kind === 'union') {
    const fs = node.children.map(compile);
    const ks = node.children.map(c => c.blend ?? node.k);
    const n = fs.length;
    if (n === 1) return fs[0];
    return (x, y, z) => {
      let d = fs[0](x, y, z);
      for (let i = 1; i < n; i++) d = smin(d, fs[i](x, y, z), ks[i]);
      return d;
    };
  }
  if (node.kind === 'sub') {
    const fb = compile(node.base);
    const fc = node.cutters.map(compile);
    const ks = node.cutters.map(c => c.blend ?? node.k);
    return (x, y, z) => {
      let d = fb(x, y, z);
      for (let i = 0; i < fc.length; i++) d = smax(d, -fc[i](x, y, z), ks[i]);
      return d;
    };
  }
  if (node.kind === 'int') {
    const fa = compile(node.a), fb = compile(node.b);
    const k = node.k;
    return (x, y, z) => smax(fa(x, y, z), fb(x, y, z), k);
  }
  throw new Error('bad node');
}

function collectLeaves(node, out, cutter = false) {
  if (node.kind === 'leaf') { out.push({ leaf: node, cutter }); return; }
  if (node.kind === 'union') node.children.forEach(c => collectLeaves(c, out, cutter));
  else if (node.kind === 'sub') { collectLeaves(node.base, out, cutter); node.cutters.forEach(c => collectLeaves(c, out, true)); }
  else if (node.kind === 'int') { collectLeaves(node.a, out, cutter); collectLeaves(node.b, out, true); }
}

function nodeBounds(node) {
  if (node.kind === 'leaf') return node.bounds.slice();
  if (node.kind === 'union') {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const c of node.children) {
      const cb = nodeBounds(c);
      for (let i = 0; i < 3; i++) { b[i] = min(b[i], cb[i]); b[i + 3] = max(b[i + 3], cb[i + 3]); }
    }
    return b;
  }
  if (node.kind === 'sub') return nodeBounds(node.base);
  if (node.kind === 'int') {
    const a = nodeBounds(node.a), c = nodeBounds(node.b);
    return [max(a[0], c[0]), max(a[1], c[1]), max(a[2], c[2]), min(a[3], c[3]), min(a[4], c[4]), min(a[5], c[5])];
  }
}

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/**
 * Polygonise an SDF tree.
 * opts: { h: cell size, paints: [{leaf, mat}], falloff: skin falloff, bone: rigid bone index,
 *         maxBones: 4, smoothIters }
 * Returns plain typed arrays (engine-agnostic).
 */
export function polygonize(node, opts = {}) {
  const h = opts.h ?? 0.01;
  const f = compile(node);
  const bb = nodeBounds(node);
  const pad = 3 * h;
  const ox = bb[0] - pad, oy = bb[1] - pad, oz = bb[2] - pad;
  const nx = Math.ceil((bb[3] - bb[0] + 2 * pad) / h) + 1;
  const ny = Math.ceil((bb[4] - bb[1] + 2 * pad) / h) + 1;
  const nz = Math.ceil((bb[5] - bb[2] + 2 * pad) / h) + 1;
  const N = nx * ny * nz;
  const vals = new Float32Array(N);
  const done = new Uint8Array(N);
  const B = 4;
  const thr = B * h * 0.866 * 2.2 + h;
  const sx = 1, sy = nx, sz = nx * ny;
  for (let bk = 0; bk < nz - 1; bk += B) {
    for (let bj = 0; bj < ny - 1; bj += B) {
      for (let bi = 0; bi < nx - 1; bi += B) {
        const ie = min(bi + B, nx - 1), je = min(bj + B, ny - 1), ke = min(bk + B, nz - 1);
        const cx = ox + (bi + ie) * 0.5 * h, cy = oy + (bj + je) * 0.5 * h, cz = oz + (bk + ke) * 0.5 * h;
        const dc = f(cx, cy, cz);
        if (abs(dc) > thr) {
          for (let k = bk; k <= ke; k++) for (let j = bj; j <= je; j++) {
            let idx = bi + j * sy + k * sz;
            for (let i = bi; i <= ie; i++, idx++) if (!done[idx]) vals[idx] = dc;
          }
        } else {
          for (let k = bk; k <= ke; k++) {
            const z = oz + k * h;
            for (let j = bj; j <= je; j++) {
              const y = oy + j * h;
              let idx = bi + j * sy + k * sz;
              for (let i = bi; i <= ie; i++, idx++) {
                if (done[idx]) continue;
                vals[idx] = f(ox + i * h, y, z); done[idx] = 1;
              }
            }
          }
        }
      }
    }
  }

  // --- cell vertices
  const cnx = nx - 1, cny = ny - 1, cnz = nz - 1;
  const cellIdx = new Int32Array(cnx * cny * cnz).fill(-1);
  const pos = [];
  const cv = new Float32Array(8);
  const cornerOff = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  for (let k = 0; k < cnz; k++) for (let j = 0; j < cny; j++) for (let i = 0; i < cnx; i++) {
    const base = i + j * sy + k * sz;
    let mask = 0;
    for (let c = 0; c < 8; c++) { cv[c] = vals[base + cornerOff[c]]; if (cv[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let ax = 0, ay = 0, az = 0, cnt = 0;
    for (let e = 0; e < 12; e++) {
      const a = EDGES[e][0], b = EDGES[e][1];
      const va = cv[a], vb = cv[b];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      const pax = a & 1, pay = (a >> 1) & 1, paz = (a >> 2) & 1;
      const pbx = b & 1, pby = (b >> 1) & 1, pbz = (b >> 2) & 1;
      ax += pax + (pbx - pax) * t; ay += pay + (pby - pay) * t; az += paz + (pbz - paz) * t; cnt++;
    }
    cellIdx[i + j * cnx + k * cnx * cny] = pos.length / 3;
    pos.push(ox + (i + ax / cnt) * h, oy + (j + ay / cnt) * h, oz + (k + az / cnt) * h);
  }

  // --- quads
  const idx = [];
  const C = (i, j, k) => cellIdx[i + j * cnx + k * cnx * cny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = i + j * sy + k * sz;
    const v0 = vals[s] < 0;
    // x edge
    if (i < nx - 1 && v0 !== (vals[s + 1] < 0)) {
      const a = C(i, j - 1, k - 1), b = C(i, j, k - 1), c = C(i, j, k), d = C(i, j - 1, k);
      if (a >= 0 && b >= 0 && c >= 0 && d >= 0) { if (v0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); }
    }
    if (j < ny - 1 && v0 !== (vals[s + sy] < 0)) {
      const a = C(i - 1, j, k - 1), b = C(i, j, k - 1), c = C(i, j, k), d = C(i - 1, j, k);
      if (a >= 0 && b >= 0 && c >= 0 && d >= 0) { if (v0) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); }
    }
    if (k < nz - 1 && v0 !== (vals[s + sz] < 0)) {
      const a = C(i - 1, j - 1, k), b = C(i, j - 1, k), c = C(i, j, k), d = C(i - 1, j, k);
      if (a >= 0 && b >= 0 && c >= 0 && d >= 0) { if (v0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); }
    }
  }

  const nv = pos.length / 3;
  const P = new Float32Array(pos);
  const Nrm = new Float32Array(nv * 3);
  const eps = h * 0.3;
  // light laplacian relax then project back onto the surface -> very clean shading
  const smoothIters = opts.smoothIters ?? 1;
  if (smoothIters > 0) {
    const nbSum = new Float32Array(nv * 3), nbCnt = new Uint16Array(nv);
    for (let it = 0; it < smoothIters; it++) {
      nbSum.fill(0); nbCnt.fill(0);
      for (let t = 0; t < idx.length; t += 3) {
        for (let e = 0; e < 3; e++) {
          const a = idx[t + e], b = idx[t + (e + 1) % 3];
          nbSum[a * 3] += P[b * 3]; nbSum[a * 3 + 1] += P[b * 3 + 1]; nbSum[a * 3 + 2] += P[b * 3 + 2]; nbCnt[a]++;
        }
      }
      for (let v = 0; v < nv; v++) if (nbCnt[v]) {
        P[v * 3] = P[v * 3] * 0.5 + 0.5 * nbSum[v * 3] / nbCnt[v];
        P[v * 3 + 1] = P[v * 3 + 1] * 0.5 + 0.5 * nbSum[v * 3 + 1] / nbCnt[v];
        P[v * 3 + 2] = P[v * 3 + 2] * 0.5 + 0.5 * nbSum[v * 3 + 2] / nbCnt[v];
      }
    }
  }
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    let gx = 0, gy = 1, gz = 0;
    for (let it = 0; it < 3; it++) {
      const d = f(x, y, z);
      gx = f(x + eps, y, z) - f(x - eps, y, z);
      gy = f(x, y + eps, z) - f(x, y - eps, z);
      gz = f(x, y, z + eps) - f(x, y, z - eps);
      const gl2 = (gx * gx + gy * gy + gz * gz) / (4 * eps * eps);
      if (gl2 < 1e-8) break;
      const s = d / gl2 / (2 * eps);
      const stepx = gx * s, stepy = gy * s, stepz = gz * s;
      const sl = sqrt(stepx * stepx + stepy * stepy + stepz * stepz);
      const lim = h * 0.75;
      const sc = sl > lim ? lim / sl : 1;
      x -= stepx * sc; y -= stepy * sc; z -= stepz * sc;
      if (abs(d) < h * 0.01) break;
    }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
    gx = f(x + eps, y, z) - f(x - eps, y, z);
    gy = f(x, y + eps, z) - f(x, y - eps, z);
    gz = f(x, y, z + eps) - f(x, y, z - eps);
    const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1;
    Nrm[v * 3] = gx / gl; Nrm[v * 3 + 1] = gy / gl; Nrm[v * 3 + 2] = gz / gl;
  }

  // fix triangle winding against gradient normals
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const e1x = P[b * 3] - P[a * 3], e1y = P[b * 3 + 1] - P[a * 3 + 1], e1z = P[b * 3 + 2] - P[a * 3 + 2];
    const e2x = P[c * 3] - P[a * 3], e2y = P[c * 3 + 1] - P[a * 3 + 1], e2z = P[c * 3 + 2] - P[a * 3 + 2];
    const fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x;
    const nx2 = Nrm[a * 3] + Nrm[b * 3] + Nrm[c * 3], ny2 = Nrm[a * 3 + 1] + Nrm[b * 3 + 1] + Nrm[c * 3 + 1], nz2 = Nrm[a * 3 + 2] + Nrm[b * 3 + 2] + Nrm[c * 3 + 2];
    if (fx * nx2 + fy * ny2 + fz * nz2 < 0) { idx[t + 1] = c; idx[t + 2] = b; }
  }

  // --- materials + skin weights
  const leaves = []; collectLeaves(node, leaves);
  const paints = (opts.paints || []).map(p => ({ f: p.leaf.kind === 'leaf' ? p.leaf.f : compile(p.leaf), mat: p.mat }));
  const mats = new Uint8Array(nv), mats2 = new Uint8Array(nv), blend = new Uint8Array(nv);
  const rigidBone = opts.bone;
  const maxB = 4;
  const skinI = new Uint16Array(nv * 4), skinW = new Float32Array(nv * 4);
  const falloff = opts.falloff ?? 0.03;
  const tol = h * 1.2;
  const bw = h * 0.7; // material blend width -> anti-aliased colour edges
  const boneW = new Map();
  const mw = new Float32Array(32);
  const sat = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
  for (let v = 0; v < nv; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    let s1 = Infinity, m1 = 0, s2 = Infinity, m2 = -1;
    let cutMat = -1, cutT = 0;
    boneW.clear();
    for (let li = 0; li < leaves.length; li++) {
      const L = leaves[li]; const lf = L.leaf;
      const d = lf.f(x, y, z);
      if (L.cutter) {
        if (lf.mat > 0) {
          const t = sat(1 - (abs(d) - tol - (lf.bias || 0)) / bw);
          if (t > cutT) { cutT = t; cutMat = lf.mat; }
        }
        continue;
      }
      const sc = d - lf.bias;
      if (sc < s1) {
        if (lf.mat !== m1) { s2 = s1; m2 = m1; }
        s1 = sc; m1 = lf.mat;
      } else if (sc < s2 && lf.mat !== m1) { s2 = sc; m2 = lf.mat; }
      if (rigidBone === undefined) {
        const w = exp(-max(d, 0) / falloff);
        if (lf.bones) {
          for (const [bi, bwt] of lf.bones) { const cur = boneW.get(bi) || 0; if (w * bwt > cur) boneW.set(bi, w * bwt); }
        } else if (lf.bone >= 0) {
          const cur = boneW.get(lf.bone) || 0; if (w > cur) boneW.set(lf.bone, w);
        }
      }
    }
    mw.fill(0);
    if (m2 >= 0 && s2 < Infinity) {
      const t = 0.5 * (1 - sat((s2 - s1) / bw));
      mw[m1] += 1 - t; mw[m2] += t;
    } else mw[m1] = 1;
    if (cutMat >= 0 && cutT > 0) { for (let k = 0; k < 32; k++) mw[k] *= 1 - cutT; mw[cutMat] += cutT; }
    for (let p = 0; p < paints.length; p++) {
      const dp = paints[p].f(x, y, z);
      const t = sat(0.5 - dp / (2 * bw));
      if (t > 0) { for (let k = 0; k < 32; k++) mw[k] *= 1 - t; mw[paints[p].mat] += t; }
    }
    let a = 0, b = -1;
    for (let k = 1; k < 32; k++) if (mw[k] > mw[a]) a = k;
    for (let k = 0; k < 32; k++) if (k !== a && mw[k] > 0 && (b < 0 || mw[k] > mw[b])) b = k;
    mats[v] = a;
    if (b >= 0 && mw[b] > 0.004) { mats2[v] = b; blend[v] = Math.round(mw[b] / (mw[a] + mw[b]) * 255); }
    else { mats2[v] = a; blend[v] = 0; }
    if (rigidBone !== undefined) { skinI[v * 4] = rigidBone; skinW[v * 4] = 1; }
    else {
      const arr = [...boneW.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxB);
      let s = 0; for (const e of arr) s += e[1];
      if (s <= 0) { skinI[v * 4] = 0; skinW[v * 4] = 1; continue; }
      for (let q = 0; q < arr.length; q++) { skinI[v * 4 + q] = arr[q][0]; skinW[v * 4 + q] = arr[q][1] / s; }
    }
  }

  return {
    positions: P, normals: Nrm,
    indices: nv < 65535 ? new Uint16Array(idx) : new Uint32Array(idx),
    mats, mats2, blend, skinIndex: skinI, skinWeight: skinW, vertexCount: nv, triCount: idx.length / 3,
    sdf: f,
  };
}

// Ray-march the SDF to find a surface point (used to place eyes, mouths, badges on faces)
export function surfacePoint(node, origin, dir, maxDist = 2) {
  const f = node.kind ? compile(node) : node;
  let t = 0;
  for (let i = 0; i < 200; i++) {
    const x = origin[0] + dir[0] * t, y = origin[1] + dir[1] * t, z = origin[2] + dir[2] * t;
    const d = f(x, y, z);
    if (d < 0.0005) return [x, y, z];
    t += max(d * 0.8, 0.0005);
    if (t > maxDist) break;
  }
  return null;
}

export { compile as compileSDF, smin, smax };
