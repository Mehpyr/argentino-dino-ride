/* Argentino – Dino Ride · walking on the treetop island.
   The island's triangles are sampled into a grid of 25 cm columns; each column remembers where something solid is
   (rock, wood, a step ...). The kid stands on fairly flat tops, climbs stairs (big steps only onto flat treads),
   walks up gentle slopes, never walks into walls or under things that are too low and never drops off high ledges.
   Pure maths (no three.js) so the tests can run the very same rules. */
(function (root) {
  'use strict';
  const CELL = 0.25;
  const STEP = 0.5; // highest step up (onto a flat tread)
  const KNEE = 0.75; // lower ledges next to you don't stop you (your feet still can't step up there)
  const SLOPE = 0.3; // highest step up from one 25 cm column to the next on sloped ground (about 50 degrees)
  const DROP = 1.45; // deepest step down (also lets you climb back down where you jumped up)
  const HEAD = 1.3; // room the kid needs above the floor
  const GAP = 0.35; // samples closer than this belong to the same solid piece
  const R = 0.24; // the kid's size (radius)

  class IslandWalk {
    // ground(x, z): terrain height (the floor where the island is not)
    constructor(x0, z0, x1, z1, ground) {
      this.x0 = x0; this.z0 = z0; this.x1 = x1; this.z1 = z1;
      this.nx = Math.ceil((x1 - x0) / CELL);
      this.nz = Math.ceil((z1 - z0) / CELL);
      this.ground = ground;
      this.cols = new Array(this.nx * this.nz); // [lo, hi, flat, water, lo, hi, ...] while building
      this.fl = null;
      this.cand = [];
    }
    cell(x, z) {
      const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL);
      return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i;
    }
    // pos: non-indexed triangles (9 numbers each), world space. water(t): is triangle t a water surface?
    // solidOnly: never a floor (railings ...). part: added to the island (stairs, steps ...), never smoothed away
    add(pos, water, solidOnly, part) {
      const pt = part ? 1 : 0;
      for (let t = 0, o = 0; o < pos.length; t++, o += 9) {
        const ax = pos[o], ay = pos[o + 1], az = pos[o + 2];
        const ux = pos[o + 3] - ax, uy = pos[o + 4] - ay, uz = pos[o + 5] - az;
        const vx = pos[o + 6] - ax, vy = pos[o + 7] - ay, vz = pos[o + 8] - az;
        const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, cl = Math.hypot(cx, cy, cz);
        if (cl < 1e-9) continue;
        const ny = solidOnly ? -1 : Math.abs(cy / cl), w = water ? (water(t) ? 1 : 0) : 0; // -1: never a floor
        const L = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(vx - ux, vy - uy, vz - uz));
        const n = Math.max(1, Math.ceil(L / (CELL * 0.5)));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
          const a = i / n, b = j / n;
          this.sample(ax + ux * a + vx * b, ay + uy * a + vy * b, az + uz * a + vz * b, ny, w, pt);
        }
      }
    }
    sample(x, y, z, ny, w, pt) {
      const c = this.cell(x, z);
      if (c < 0) return;
      let v = this.cols[c];
      if (!v) v = this.cols[c] = [];
      for (let k = 0; k < v.length; k += 5) {
        if (y < v[k] - GAP || y > v[k + 1] + GAP) continue;
        if (y < v[k]) v[k] = y;
        if (y > v[k + 1] + 0.06) { v[k + 2] = ny; v[k + 3] = w; } // a new top
        else if (y > v[k + 1] - 0.06) { v[k + 2] = Math.max(v[k + 2], ny); if (w) v[k + 3] = 1; }
        if (y > v[k + 1]) v[k + 1] = y;
        if (pt) v[k + 4] = 1;
        return;
      }
      v.push(y, y, ny, w, pt || 0);
    }
    // merge touching pieces and list the floors of every column: [height, flatness, water, ...]
    // corridor(x, z): a smooth passage here? {h, up, dn}: its floor replaces the island's bumps between h - dn and h + up
    finish() {
      this.fl = new Array(this.nx * this.nz);
      this.corH = new Float32Array(this.nx * this.nz).fill(NaN); // the smooth passage's floor per column (NaN: none)
      this.gnd = new Float32Array(this.nx * this.nz); // the ground per column (cached: it is asked for very often)
      const merged = new Array(this.cols.length);
      for (let c = 0; c < this.cols.length; c++) {
        const v = this.cols[c];
        let iv = [];
        if (v) {
          for (let k = 0; k < v.length; k += 5) iv.push([v[k], v[k + 1], v[k + 2], v[k + 3], v[k + 4]]);
          iv.sort((p, q) => p[0] - q[0]);
          const m = [];
          for (const p of iv) {
            const last = m[m.length - 1];
            if (last && p[0] <= last[1] + GAP) {
              if (p[1] > last[1] + 0.06) { last[2] = p[2]; last[3] = p[3]; } else if (p[1] > last[1] - 0.06) { last[2] = Math.max(last[2], p[2]); last[3] = last[3] || p[3]; }
              last[1] = Math.max(last[1], p[1]);
              last[4] = last[4] || p[4];
            } else m.push(p);
          }
          iv = m;
        }
        merged[c] = iv;
      }
      // a column that only catches the very edge of a flat tread (its side face) is still part of that tread
      const edge = [];
      for (let c = 0; c < merged.length; c++) {
        const i = c % this.nx, j = (c / this.nx) | 0;
        for (const p of merged[c]) {
          if (p[2] >= 0.55 || p[2] < 0) continue;
          for (let d = 0; d < 4; d++) {
            const ni = i + (d === 0 ? 1 : d === 1 ? -1 : 0), nj = j + (d === 2 ? 1 : d === 3 ? -1 : 0);
            if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) continue;
            if (merged[nj * this.nx + ni].some((q) => q[2] >= 0.85 && Math.abs(q[1] - p[1]) < 0.06)) { edge.push(p); break; }
          }
        }
      }
      for (const p of edge) p[2] = 0.86;
      for (let c = 0; c < merged.length; c++) {
        let iv = merged[c];
        this.cols[c] = iv.length ? Float32Array.from([].concat(...iv)) : null;
        const i = c % this.nx, j = (c / this.nx) | 0, cx = this.x0 + (i + 0.5) * CELL, cz = this.z0 + (j + 0.5) * CELL;
        const g = (this.gnd[c] = this.ground(cx, cz)), out = [];
        const under = iv.some((p) => p[1] < g - 0.2); // something is buried here: this is under the island, not open ground
        iv = iv.filter((p) => p[1] >= g - 0.2);
        // on a smooth passage the island's own bumps and dips don't count, the passage is the floor
        // (if there is ground near it and room above it; the added parts, like the stair steps, always count)
        let path = NaN;
        const cor = this.corridor ? this.corridor(cx, cz) : null;
        if (cor) {
          const H = cor.h, rest = [];
          let support = false, free = true;
          for (const p of iv) {
            if (!p[4] && p[1] <= H + cor.up && p[1] >= H - cor.dn) support = true;
            else rest.push(p);
          }
          for (const p of rest) if (p[1] > H - 0.05 && p[0] < H + HEAD) free = false;
          iv = rest;
          if (support && free) path = H;
        }
        if (!under && (!iv.length || iv[0][0] > g + HEAD)) out.push(g, 1, 0);
        for (let k = 0; k < iv.length; k++) {
          if (iv[k][2] < 0.55) continue; // too steep to stand on
          const h = Math.max(iv[k][1], g), above = k + 1 < iv.length ? iv[k + 1][0] : Infinity;
          if (above - h > HEAD) out.push(h, iv[k][2], iv[k][3]);
        }
        if (path === path) { out.push(path, 1, 0); this.corH[c] = path; this.corUp = cor.up; this.corDn = cor.dn; }
        this.fl[c] = out.length ? Float32Array.from(out) : null;
      }
    }
    // the floor under the kid: the highest one at most STEP above the feet (NaN: none / outside)
    floor(x, z, y) {
      const c = this.cell(x, z);
      if (c < 0) return NaN;
      const f = this.fl[c];
      let best = NaN;
      if (f) for (let k = 0; k < f.length; k += 3) if (f[k] <= y + STEP && !(f[k] <= best)) best = f[k];
      return best;
    }
    water(x, z, h) {
      const c = this.cell(x, z), f = c < 0 ? null : this.fl[c];
      if (f) for (let k = 0; k < f.length; k += 3) if (Math.abs(f[k] - h) < 0.01) return f[k + 2] > 0;
      return false;
    }
    // where would feet at height y end up when stepping into (x, z)? NaN: blocked
    pick(x, z, y) {
      const c = this.cell(x, z);
      if (c < 0) return this.ground(x, z);
      const f = this.fl[c];
      let best = NaN;
      if (f) for (let k = 0; k < f.length; k += 3) {
        const rise = f[k] - y, up = f[k + 1] >= 0.85 ? STEP : SLOPE;
        if (rise <= up && -rise <= DROP && !(f[k] <= best)) best = f[k];
      }
      return best;
    }
    // can the kid (feet at y) move to (nx, nz)? returns the new floor height, NaN if blocked
    move(x, z, y, nx, nz) {
      const h = this.pick(nx, nz, y);
      if (h !== h) return NaN;
      // the kid's body: nothing in the way around the new spot (higher than a step, lower than the head).
      // (the body may stick out over an edge: whether you can step down is decided by your feet in the middle)
      for (let k = 0; k < 4; k++) {
        const ox = k === 0 ? R : k === 1 ? -R : 0, oz = k === 2 ? R : k === 3 ? -R : 0;
        if (this.blocked(nx + ox, nz + oz, h)) return NaN;
      }
      return h;
    }
    // something in the way at (x, z) for feet at height h? Knee-high ledges don't stop your side (only your feet: pick()),
    // and on a smooth passage the bumps it smooths over don't count.
    blocked(x, z, h) {
      const c = this.cell(x, z);
      if (c < 0) return false;
      const v = this.cols[c], H = this.corH ? this.corH[c] : NaN;
      if (v) for (let k = 0; k < v.length; k += 5) {
        if (!(v[k + 1] > h + KNEE && v[k] < h + HEAD)) continue;
        if (H === H && !v[k + 4] && v[k + 1] <= H + this.corUp && v[k + 1] >= H - this.corDn) continue;
        return true;
      }
      return this.gnd[c] > h + KNEE;
    }
    // tests: every floor you can reach from a start, walking cell to cell with the very same rules
    reach(sx, sz, sy) {
      const seen = new Map(), q = [], key = (c, h) => c * 4096 + Math.round(h * 20);
      const s = this.cell(sx, sz);
      if (s < 0) return seen;
      q.push(s, sy);
      seen.set(key(s, sy), sy);
      for (let qi = 0; qi < q.length; qi += 2) {
        const c = q[qi], h = q[qi + 1], i = c % this.nx, j = (c / this.nx) | 0;
        const x = this.x0 + (i + 0.5) * CELL, z = this.z0 + (j + 0.5) * CELL;
        for (let d = 0; d < 8; d++) {
          const di = [1, -1, 0, 0, 1, 1, -1, -1][d], dj = [0, 0, 1, -1, 1, -1, 1, -1][d];
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) continue;
          const nh = this.move(x, z, h, x + di * CELL, z + dj * CELL);
          if (nh !== nh) continue;
          const nc = nj * this.nx + ni, k = key(nc, nh);
          if (seen.has(k)) continue;
          seen.set(k, nh);
          q.push(nc, nh);
        }
      }
      return seen;
    }
    // no traps: floors you could get to from the start (dropping down a ledge, ...) but never back from are taken
    // away, so you can't drop there in the first place. Repeated until there are none (returns how many went).
    noTraps(sx, sz, sy) {
      const key = (c, h) => c * 4096 + Math.round(h * 20), s = this.cell(sx, sz);
      if (s < 0) return 0;
      let removed = 0;
      for (let round = 0; round < 6; round++) {
        const H = new Map([[key(s, sy), sy]]), from = new Map(), q = [key(s, sy)];
        for (let qi = 0; qi < q.length; qi++) {
          const k = q[qi], c = Math.floor(k / 4096), h = H.get(k), i = c % this.nx, j = (c / this.nx) | 0;
          const x = this.x0 + (i + 0.5) * CELL, z = this.z0 + (j + 0.5) * CELL;
          for (let d = 0; d < 8; d++) {
            const ni = i + DI[d], nj = j + DJ[d];
            if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) continue;
            const nh = this.move(x, z, h, x + DI[d] * CELL, z + DJ[d] * CELL);
            if (nh !== nh) continue;
            const nk = key(nj * this.nx + ni, nh);
            let f = from.get(nk);
            if (!f) from.set(nk, (f = []));
            f.push(k);
            if (!H.has(nk)) { H.set(nk, nh); q.push(nk); }
          }
        }
        const back = new Set([q[0]]), q2 = [q[0]];
        for (let qi = 0; qi < q2.length; qi++) for (const p of from.get(q2[qi]) || []) if (!back.has(p)) { back.add(p); q2.push(p); }
        let n = 0;
        for (const [k, h] of H) {
          if (back.has(k)) continue;
          const c = Math.floor(k / 4096), f = this.fl[c];
          if (!f) continue;
          const keep = [];
          for (let m = 0; m < f.length; m += 3) if (Math.abs(f[m] - h) > 0.001) keep.push(f[m], f[m + 1], f[m + 2]);
          this.fl[c] = keep.length ? Float32Array.from(keep) : null;
          n++;
        }
        removed += n;
        if (!n) break;
      }
      return removed;
    }
  }
  const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
  IslandWalk.CELL = CELL;
  IslandWalk.STEP = STEP;
  IslandWalk.HEAD = HEAD;
  if (typeof module !== 'undefined' && module.exports) module.exports = IslandWalk;
  else root.G.IslandWalk = IslandWalk;
})(this);
