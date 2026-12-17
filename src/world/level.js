// Level: collision boxes, ground height, line-of-sight, nav grid + A*, zones,
// interactables and architectural builders (walls with door openings, rooms
// with wallpaper / wainscot / mouldings), plus static geometry merging.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat } from './materials.js';
import { rbox, M } from './props.js';

const _v = new THREE.Vector3();
const _pc = new Map();
// plane whose UVs repeat every `tile` meters (lets textured surfaces share one material and merge)
export function uvPlane(w, h, tile = 1, tileV = tile) {
  const k = w.toFixed(3) + ',' + h.toFixed(3) + ',' + tile + ',' + tileV;
  if (_pc.has(k)) return _pc.get(k);
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tileV);
  _pc.set(k, g); return g;
}

export class Level {
  constructor(bounds) {
    this.root = new THREE.Group(); this.root.name = 'level';
    this.static = new THREE.Group(); this.root.add(this.static);
    this.dynamic = new THREE.Group(); this.root.add(this.dynamic);
    this.boxes = [];
    this.holes = []; // ground holes (pool): {x0,z0,x1,z1,y}
    this.zones = [];
    this.interactables = [];
    this.openings = [];
    this.bounds = bounds; // {x0,z0,x1,z1}
    this.hashCell = 2;
    this.hash = new Map();
    this.lights = [];
    this.updaters = [];
    this.spots = {};
  }

  // ---------------------------------------------------------------- colliders
  addBox(x0, y0, z0, x1, y1, z1, o = {}) {
    const b = {
      min: new THREE.Vector3(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)),
      max: new THREE.Vector3(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)),
      walk: !!o.walk, sight: o.sight ?? true, enabled: true, tag: o.tag || null, nav: o.nav ?? true,
    };
    this.boxes.push(b);
    this._hashBox(b);
    return b;
  }
  _hashBox(b) {
    const c = this.hashCell;
    for (let i = Math.floor(b.min.x / c); i <= Math.floor(b.max.x / c); i++)
      for (let j = Math.floor(b.min.z / c); j <= Math.floor(b.max.z / c); j++) {
        const k = i * 4096 + j; let a = this.hash.get(k); if (!a) this.hash.set(k, a = []); a.push(b);
      }
  }
  _query(x0, z0, x1, z1, out) {
    const c = this.hashCell; out.length = 0; this._stamp = (this._stamp || 0) + 1;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++)
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const a = this.hash.get(i * 4096 + j); if (!a) continue;
        for (const b of a) if (b._s !== this._stamp) { b._s = this._stamp; out.push(b); }
      }
    return out;
  }
  // place an object with a footprint collider (w along x, d along z before rotation)
  solid(obj, x, z, w, d, h, o = {}) {
    obj.position.set(x, (o.y || 0) + (obj.isMesh ? obj.position.y : 0), z); // a bare mesh keeps its own vertical offset
    if (o.ry) obj.rotation.y = o.ry;
    const swap = o.ry && Math.abs(Math.sin(o.ry)) > 0.7;
    const hw = (swap ? d : w) / 2, hd = (swap ? w : d) / 2;
    (o.dynamic ? this.dynamic : this.static).add(obj);
    if (h > 0) obj.userData.box = this.addBox(x - hw, o.y || 0, z - hd, x + hw, (o.y || 0) + h, z + hd, o);
    return obj;
  }
  place(obj, x, y, z, ry = 0, dynamic = false) {
    obj.position.set(x, y, z); obj.rotation.y = ry;
    (dynamic ? this.dynamic : this.static).add(obj); return obj;
  }

  ground(x, z, y = 50, step = 0.45) {
    let g = 0;
    for (const h of this.holes) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) { g = h.y; break; }
    const a = this._query(x, z, x, z, this._qa || (this._qa = []));
    for (const b of a) {
      if (!b.enabled) continue;
      if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y <= y + step && b.max.y > g) g = b.max.y;
    }
    return g;
  }
  // push a vertical capsule (circle in XZ) out of boxes overlapping its vertical span
  collide(pos, r, feet, height, step = 0.4) {
    const a = this._query(pos.x - r, pos.z - r, pos.x + r, pos.z + r, this._qb || (this._qb = []));
    let hit = false;
    for (let it = 0; it < 2; it++) for (const b of a) {
      if (!b.enabled) continue;
      if (b.max.y <= feet + step || b.min.y >= feet + height) continue;
      const cx = Math.max(b.min.x, Math.min(pos.x, b.max.x)), cz = Math.max(b.min.z, Math.min(pos.z, b.max.z));
      let dx = pos.x - cx, dz = pos.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); pos.x = cx + dx / d * r; pos.z = cz + dz / d * r; }
      else { // center inside: push along smallest axis
        const px = Math.min(pos.x - b.min.x, b.max.x - pos.x), pz = Math.min(pos.z - b.min.z, b.max.z - pos.z);
        if (px < pz) pos.x = (pos.x - b.min.x < b.max.x - pos.x) ? b.min.x - r : b.max.x + r;
        else pos.z = (pos.z - b.min.z < b.max.z - pos.z) ? b.min.z - r : b.max.z + r;
      }
    }
    // world bounds
    const B = this.bounds;
    pos.x = Math.max(B.x0 + r, Math.min(B.x1 - r, pos.x)); pos.z = Math.max(B.z0 + r, Math.min(B.z1 - r, pos.z));
    return hit;
  }
  ceiling(x, z, y) { // lowest box bottom above y
    let c = 99;
    const a = this._query(x, z, x, z, this._qa || (this._qa = []));
    for (const b of a) if (b.enabled && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.min.y > y && b.min.y < c) c = b.min.y;
    return c;
  }
  // fraction along segment of first blocking box (1 = clear)
  raycast(from, to, ignore = null) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const a = this._query(Math.min(from.x, to.x), Math.min(from.z, to.z), Math.max(from.x, to.x), Math.max(from.z, to.z), this._qc || (this._qc = []));
    let best = 1;
    for (const b of a) {
      if (!b.enabled || !b.sight || b === ignore) continue;
      let t0 = 0, t1 = best;
      for (let ax = 0; ax < 3; ax++) {
        const o = ax === 0 ? from.x : ax === 1 ? from.y : from.z, d = ax === 0 ? dx : ax === 1 ? dy : dz;
        const mn = ax === 0 ? b.min.x : ax === 1 ? b.min.y : b.min.z, mx = ax === 0 ? b.max.x : ax === 1 ? b.max.y : b.max.z;
        if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { t0 = 2; break; } continue; }
        let ta = (mn - o) / d, tb = (mx - o) / d; if (ta > tb) { const t = ta; ta = tb; tb = t; }
        if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < best) best = t0;
    }
    return best;
  }
  los(a, b) { return this.raycast(a, b) >= 0.999; }

  // ---------------------------------------------------------------- zones & interactables
  zone(name, x0, z0, x1, z1, o = {}) { const z = { name, x0, z0, x1, z1, allowed: o.allowed || null, label: o.label || name, y0: o.y0 ?? -5, y1: o.y1 ?? 50 }; this.zones.push(z); return z; }
  zoneAt(p) { let r = null; for (const z of this.zones) if (p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1 && p.y > z.y0 && p.y < z.y1) r = z; return r; }
  addInteract(it) { it.enabled = it.enabled ?? true; it.radius = it.radius || 1.6; this.interactables.push(it); return it; }
  removeInteract(it) { const i = this.interactables.indexOf(it); if (i >= 0) this.interactables.splice(i, 1); }

  // ---------------------------------------------------------------- nav grid
  buildNav(cell = 0.5, agentR = 0.28) {
    const B = this.bounds;
    const W = Math.ceil((B.x1 - B.x0) / cell), H = Math.ceil((B.z1 - B.z0) / cell);
    const hgt = new Float32Array(W * H), ok = new Uint8Array(W * H);
    const tmp = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = B.x0 + (i + 0.5) * cell, z = B.z0 + (j + 0.5) * cell;
      let g = 0;
      for (const h of this.holes) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) { g = -99; }
      const a = this._query(x - agentR, z - agentR, x + agentR, z + agentR, tmp);
      for (const b of a) if (b.walk && b.nav && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y > g && b.max.y < 1.2) g = b.max.y;
      let free = g > -50;
      if (free) for (const b of a) {
        if (!b.nav) continue;
        if (b.walk && b.max.y <= g + 0.05) continue;
        if (b.max.y <= g + 0.25 || b.min.y >= g + 1.7) continue;
        if (x + agentR > b.min.x && x - agentR < b.max.x && z + agentR > b.min.z && z - agentR < b.max.z) {
          if (b.walk && b.max.y < g + 0.5) continue; // step up handled by neighbor rule
          free = false; break;
        }
      }
      hgt[j * W + i] = g; ok[j * W + i] = free ? 1 : 0;
    }
    this.nav = { cell, W, H, hgt, ok, x0: B.x0, z0: B.z0, dyn: new Uint8Array(W * H) };
  }
  navBlock(x0, z0, x1, z1, on) { // dynamic blockers (locked doors)
    const N = this.nav; if (!N) return;
    for (let j = Math.floor((z0 - N.z0) / N.cell); j <= Math.floor((z1 - N.z0) / N.cell); j++)
      for (let i = Math.floor((x0 - N.x0) / N.cell); i <= Math.floor((x1 - N.x0) / N.cell); i++)
        if (i >= 0 && j >= 0 && i < N.W && j < N.H) N.dyn[j * N.W + i] = on ? 1 : 0;
  }
  _cellOf(x, z) { const N = this.nav; return [Math.floor((x - N.x0) / N.cell), Math.floor((z - N.z0) / N.cell)]; }
  walkable(i, j) { const N = this.nav; return i >= 0 && j >= 0 && i < N.W && j < N.H && N.ok[j * N.W + i] && !N.dyn[j * N.W + i]; }
  nearestWalkable(x, z, maxR = 8) {
    const [ci, cj] = this._cellOf(x, z);
    if (this.walkable(ci, cj)) return [ci, cj];
    for (let r = 1; r < maxR / this.nav.cell; r++) {
      let best = null, bd = 1e9;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || !this.walkable(i, j)) continue;
        const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = [i, j]; }
      }
      if (best) return best;
    }
    return null;
  }
  cellCenter(i, j) { const N = this.nav; return new THREE.Vector3(N.x0 + (i + 0.5) * N.cell, N.hgt[j * N.W + i], N.z0 + (j + 0.5) * N.cell); }
  findPath(from, to) {
    const N = this.nav;
    const s = this.nearestWalkable(from.x, from.z), g = this.nearestWalkable(to.x, to.z);
    if (!s || !g) return null;
    const W = N.W, si = s[1] * W + s[0], gi = g[1] * W + g[0];
    if (si === gi) return [to.clone()];
    const size = W * N.H;
    if (!this._gs || this._gs.length !== size) { this._gs = new Float32Array(size); this._from = new Int32Array(size); this._seen = new Uint32Array(size); this._closed = new Uint32Array(size); this._gen = 0; }
    const gs = this._gs, from_ = this._from, seen = this._seen, closed = this._closed; const gen = ++this._gen;
    const heap = new Heap();
    const hfun = (i) => { const dx = Math.abs(i % W - g[0]), dz = Math.abs(((i / W) | 0) - g[1]); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    gs[si] = 0; seen[si] = gen; from_[si] = -1; heap.push(si, hfun(si));
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let found = false, iter = 0;
    while (heap.size && iter++ < 60000) {
      const cur = heap.pop();
      if (cur === gi) { found = true; break; }
      if (closed[cur] === gen) continue; closed[cur] = gen;
      const ci = cur % W, cj = (cur / W) | 0, ch = N.hgt[cur];
      for (const [di, dj, c] of dirs) {
        const ni = ci + di, nj = cj + dj;
        if (!this.walkable(ni, nj)) continue;
        if (di && dj && (!this.walkable(ci + di, cj) || !this.walkable(ci, cj + dj))) continue;
        const n = nj * W + ni;
        if (Math.abs(N.hgt[n] - ch) > 0.45) continue;
        const ng = gs[cur] + c;
        if (seen[n] !== gen || ng < gs[n]) { seen[n] = gen; gs[n] = ng; from_[n] = cur; heap.push(n, ng + hfun(n)); }
      }
    }
    if (!found) return null;
    const cells = []; for (let c = gi; c !== -1; c = from_[c]) cells.push(c); cells.reverse();
    // string pulling on grid
    const pts = [cells[0]];
    let anchor = 0;
    for (let k = 2; k < cells.length; k++) if (!this._gridLos(cells[anchor], cells[k])) { anchor = k - 1; pts.push(cells[anchor]); }
    pts.push(cells[cells.length - 1]);
    const out = pts.slice(1).map(c => this.cellCenter(c % W, (c / W) | 0));
    out[out.length - 1] = to.clone(); out[out.length - 1].y = N.hgt[gi];
    return out;
  }
  _gridLos(a, b) {
    const N = this.nav, W = N.W;
    let x0 = a % W, y0 = (a / W) | 0; const x1 = b % W, y1 = (b / W) | 0;
    const h0 = N.hgt[a];
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      if (!this.walkable(x0, y0) || Math.abs(N.hgt[y0 * W + x0] - h0) > 0.3) return false;
      // fat line: check side neighbours for diagonal moves
      if (x0 === x1 && y0 === y1) return true;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
      if (!this.walkable(x0, y0)) return false;
    }
  }
  randomWalkable(x, z, r) {
    for (let k = 0; k < 20; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r;
      const [i, j] = this._cellOf(x + Math.cos(a) * d, z + Math.sin(a) * d);
      if (this.walkable(i, j)) return this.cellCenter(i, j);
    }
    return null;
  }

  // ---------------------------------------------------------------- architecture
  // wall along x (axis 'x') or z, from a to b at coord c. Openings: [{at, w, h}]
  wall(axis, c, a, b, o = {}) {
    const h = o.h ?? 3.4, t = o.t ?? 0.2, m = o.mat || mat('paint', { color: o.color || '#efe6d6', rough: 0.9 });
    const ops = (o.doors || []).map(d => ({ a: d.at - d.w / 2, b: d.at + d.w / 2, h: d.h ?? 2.3, kind: d.kind || 'door', trim: d.trim })).sort((p, q) => p.a - q.a);
    const segs = []; let cur = a;
    for (const op of ops) { if (op.a > cur) segs.push([cur, op.a, 0, h]); if (op.h < h) segs.push([op.a, op.b, op.h, h]); if (op.kind === 'window') segs.push([op.a, op.b, 0, op.sill ?? 0.9]); cur = op.b; }
    if (cur < b) segs.push([cur, b, 0, h]);
    for (const [s0, s1, y0, y1] of segs) {
      const len = s1 - s0; if (len < 0.01) continue;
      const mid = (s0 + s1) / 2;
      const g = axis === 'x' ? rbox(len, y1 - y0, t, 0.01, 1) : rbox(t, y1 - y0, len, 0.01, 1);
      const mesh = M(g, m, axis === 'x' ? mid : c, (y0 + y1) / 2, axis === 'x' ? c : mid);
      this.static.add(mesh);
      if (axis === 'x') this.addBox(s0, y0, c - t / 2, s1, y1, c + t / 2, { nav: true });
      else this.addBox(c - t / 2, y0, s0, c + t / 2, y1, s1, { nav: true });
    }
    for (const op of ops) {
      this.openings.push({ axis, c, a: op.a, b: op.b, h: op.h, kind: op.kind });
      if (op.trim !== false) this._doorTrim(axis, c, op, t, o.trim || 'white');
    }
    return this;
  }
  _doorTrim(axis, c, op, t, trimName) {
    const tm = mat(trimName);
    const w = op.b - op.a, mid = (op.a + op.b) / 2;
    for (const side of [-1, 1]) {
      const off = c + side * (t / 2 + 0.02);
      const P = (along, y, len, hh, dep = 0.05) => {
        const g = axis === 'x' ? rbox(len, hh, dep, 0.015, 2) : rbox(dep, hh, len, 0.015, 2);
        this.static.add(M(g, tm, axis === 'x' ? along : off, y, axis === 'x' ? off : along, { cast: false }));
      };
      P(op.a - 0.06, op.h / 2, 0.12, op.h + 0.04);
      P(op.b + 0.06, op.h / 2, 0.12, op.h + 0.04);
      P(mid, op.h + 0.07, w + 0.36, 0.14, 0.06);
    }
  }
  // room interior finishing: floor, ceiling, linings with wainscot/baseboard/crown
  room(x0, z0, x1, z1, o = {}) {
    const h = o.h ?? 3.4, t = (o.t ?? 0.2) / 2;
    const fw = x1 - x0 - 2 * t, fd = z1 - z0 - 2 * t;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (o.floor !== false) {
      const fm = mat('tex', { tex: o.floor || 'parquet', rough: o.floorRough ?? 0.45 });
      const f = M(uvPlane(fw, fd, o.floorScale || 2), fm, cx, (o.y || 0) + 0.005, cz, { rx: -Math.PI / 2, cast: false });
      this.static.add(f);
    }
    if (o.ceiling !== false) {
      const c = M(new THREE.PlaneGeometry(fw, fd), mat('paint', { color: o.ceilColor || '#f6efe2', rough: 0.95 }), cx, h - 0.005, cz, { rx: Math.PI / 2, cast: false });
      c.userData.ceiling = true; this.static.add(c);
      if (o.coffer) { // decorative ceiling beams
        const bm = mat(o.cofferMat || 'white');
        for (let x = x0 + 2; x < x1 - 1; x += 2.5) this.static.add(M(rbox(0.18, 0.16, fd, 0.03), bm, x, h - 0.08, cz, { cast: false }));
      }
    }
    const wallM = o.wallTex ? mat('tex', { tex: o.wallTex, rough: 0.85, color: o.wallTint }) : mat('paint', { color: o.wall || '#efe6d6', rough: 0.9 });
    const WT = o.wallScale || 1.2;
    const wainM = o.wainscot ? mat('paint', { color: o.wainscot, rough: 0.55 }) : null;
    const trimM = mat(o.trim || 'white');
    const sides = [
      ['x', z0 + t, x0 + t, x1 - t, 1], ['x', z1 - t, x0 + t, x1 - t, -1],
      ['z', x0 + t, z0 + t, z1 - t, 1], ['z', x1 - t, z0 + t, z1 - t, -1],
    ];
    for (const [axis, c, a, b, dir] of sides) {
      if (o.skip && o.skip.includes(axis + dir)) continue;
      // openings on this line
      const ops = this.openings.filter(p => p.axis === axis && Math.abs(p.c - (c - dir * t)) < 0.15 && p.b > a && p.a < b).sort((p, q) => p.a - q.a);
      const segs = []; let cur = a;
      for (const op of ops) { if (op.a > cur) segs.push([cur, op.a, op]); cur = Math.max(cur, op.b); segs.push([op.a, op.b, op, true]); }
      if (cur < b) segs.push([cur, b, null]);
      for (const [s0, s1, op, isOpen] of segs) {
        const len = s1 - s0; if (len < 0.02) continue;
        const mid = (s0 + s1) / 2;
        const put = (g, m, y, inset, cast = false) => {
          const off = c + dir * inset;
          const mesh = M(g, m, axis === 'x' ? mid : off, y, axis === 'x' ? off : mid, { cast });
          if (axis === 'x') { if (dir < 0) mesh.rotation.y = Math.PI; } else mesh.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          this.static.add(mesh);
        };
        if (isOpen) {
          if (op.h < h) put(uvPlane(len, h - op.h, WT), wallM, (op.h + h) / 2, 0.002);
          if (op.kind === 'window') put(uvPlane(len, 0.9, WT), wallM, 0.45, 0.002);
          continue;
        }
        const wainH = o.wainscot ? (o.wainH ?? 1.0) : 0;
        put(uvPlane(len, h - wainH, WT), wallM, wainH + (h - wainH) / 2, 0.002);
        if (wainM) {
          put(rbox(len, wainH, 0.03, 0.01, 1), wainM, wainH / 2, 0.015);
          put(rbox(len, 0.06, 0.05, 0.02, 2), trimM, wainH, 0.025);
          // raised panels
          const n = Math.max(1, Math.floor(len / 0.9));
          for (let k = 0; k < n; k++) {
            const pl = len / n - 0.18;
            const along = s0 + (k + 0.5) * len / n;
            const off = c + dir * 0.035;
            const pm = M(rbox(pl, wainH - 0.35, 0.02, 0.008, 1), wainM, axis === 'x' ? along : off, wainH / 2 + 0.02, axis === 'x' ? off : along, { cast: false });
            if (axis === 'z') pm.rotation.y = Math.PI / 2;
            this.static.add(pm);
          }
        }
        put(rbox(len, 0.14, 0.04, 0.01, 1), trimM, 0.07, 0.02);
        if (o.crown !== false && o.ceiling !== false) put(rbox(len, 0.12, 0.1, 0.04, 2), trimM, h - 0.06, 0.05);
      }
    }
    return this;
  }
  roof(x0, z0, x1, z1, y, o = {}) {
    const w = x1 - x0, d = z1 - z0;
    const m = M(rbox(w + 0.6, 0.35, d + 0.6, 0.12, 2), mat('paint', { color: o.color || '#e9dfcf', rough: 0.85 }), (x0 + x1) / 2, y + 0.175, (z0 + z1) / 2, { cast: false });
    m.userData.roof = true;
    this.static.add(m);
    // cornice
    this.static.add(M(rbox(w + 0.9, 0.18, d + 0.9, 0.08, 2), mat(o.trim || 'white'), (x0 + x1) / 2, y + 0.42, (z0 + z1) / 2, { cast: false }));
    if (o.slope) {
      const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.5, 0); shape.lineTo(w / 2 + 0.5, 0); shape.lineTo(0, o.slope); shape.lineTo(-w / 2 - 0.5, 0);
      const g = new THREE.ExtrudeGeometry(shape, { depth: d + 0.8, bevelEnabled: false });
      g.translate(0, 0, -(d + 0.8) / 2);
      this.static.add(M(g, mat('paint', { color: o.roofColor || '#2f5d6b', rough: 0.7 }), (x0 + x1) / 2, y + 0.5, (z0 + z1) / 2, { cast: false }));
    }
  }
  floorBox(x0, z0, x1, z1, y, o = {}) { // raised platform / step
    const m = M(rbox(x1 - x0, y - (o.y0 || 0), z1 - z0, 0.03, 1), o.mat || mat('tex', { tex: o.tex || 'marble' }), (x0 + x1) / 2, (y + (o.y0 || 0)) / 2, (z0 + z1) / 2, { cast: false });
    this.static.add(m);
    return this.addBox(x0, o.y0 || 0, z0, x1, y, z1, { walk: true, sight: false });
  }
  stairs(x0, z0, x1, z1, y0, y1, dir = 'z', o = {}) {
    const n = Math.max(2, Math.round((y1 - y0) / 0.17));
    for (let i = 0; i < n; i++) {
      const f0 = i / n, f1 = (i + 1) / n, y = y0 + (y1 - y0) * f1;
      if (o.reverse) {
        if (dir === 'z') this.floorBox(x0, z0, x1, z1 - (z1 - z0) * f0, y, { mat: o.mat, tex: o.tex, y0: y0 });
        else this.floorBox(x0, z0, x1 - (x1 - x0) * f0, z1, y, { mat: o.mat, tex: o.tex, y0: y0 });
      } else if (dir === 'z') this.floorBox(x0, z0 + (z1 - z0) * f0, x1, z1, y, { mat: o.mat, tex: o.tex, y0: y0 });
      else this.floorBox(x0 + (x1 - x0) * f0, z0, x1, z1, y, { mat: o.mat, tex: o.tex, y0: y0 });
    }
  }

  update(dt, ctx) { for (const u of this.updaters) u(dt, ctx); }
  onUpdate(fn) { this.updaters.push(fn); }

  // merge static meshes per material for draw-call efficiency
  finalize() {
    this.root.updateMatrixWorld(true);
    const groups = new Map();
    const keep = [];
    this.static.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || o.userData.keep) return;
      const m = o.material;
      if (Array.isArray(m) || m.transparent || o.userData.noMerge) { keep.push(o); return; }
      const g = o.geometry;
      const sig = Object.keys(g.attributes).sort().join(',');
      if (!g.attributes.normal) { keep.push(o); return; }
      const key = m.uuid + '|' + sig + '|' + o.castShadow;
      let a = groups.get(key); if (!a) groups.set(key, a = { m, list: [], cast: o.castShadow }); a.list.push(o);
    });
    const merged = new THREE.Group(); merged.name = 'merged';
    for (const { m, list, cast } of groups.values()) {
      if (list.length < 2) continue;
      const geos = [];
      for (const o of list) {
        let g = o.geometry.index ? o.geometry.clone() : o.geometry.clone();
        if (!g.index) { const n = g.attributes.position.count; const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
        for (const k of Object.keys(g.attributes)) if (g.attributes[k].isInterleavedBufferAttribute) g.setAttribute(k, g.attributes[k].clone());
        g.applyMatrix4(o.matrixWorld);
        if (o.matrixWorld.determinant() < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } }
        geos.push(g);
      }
      let mg = null;
      try { mg = mergeGeometries(geos, false); } catch (e) { mg = null; }
      if (!mg) continue;
      const mesh = new THREE.Mesh(mg, m); mesh.castShadow = cast; mesh.receiveShadow = true;
      merged.add(mesh);
      for (const o of list) o.parent.remove(o);
    }
    this.static.add(merged);
    // drop empty groups
    const empties = []; this.static.traverse(o => { if (o.type === 'Group' && o.children.length === 0 && o !== merged) empties.push(o); });
    for (const e of empties) e.parent && e.parent.remove(e);
  }
}

class Heap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(k, p) { const K = this.k, P = this.p; K.push(k); P.push(p); let i = K.length - 1; while (i > 0) { const pa = (i - 1) >> 1; if (P[pa] <= P[i]) break; [K[pa], K[i]] = [K[i], K[pa]]; [P[pa], P[i]] = [P[i], P[pa]]; i = pa; } }
  pop() {
    const K = this.k, P = this.p; const top = K[0]; const lk = K.pop(), lp = P.pop();
    if (K.length) { K[0] = lk; P[0] = lp; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < K.length && P[l] < P[m]) m = l; if (r < K.length && P[r] < P[m]) m = r; if (m === i) break; [K[m], K[i]] = [K[i], K[m]]; [P[m], P[i]] = [P[i], P[m]]; i = m; } }
    return top;
  }
}
