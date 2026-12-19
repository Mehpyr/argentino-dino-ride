/* Argentino – Dino Ride · new parts of the treetop island: stone stairs from the meadow up to the garden, a spiral
   staircase with two little rope bridges up to both treehouse decks, the cascade (the water comes out of the rock at
   the front and tumbles down six small waterfalls into the river) and a telescope on the upper deck you can take along.
   Everything is placed relative to the island (offsets from W.ISLAND, heights above the island's base); the exact
   heights are measured on the model when the world is built. */
(function () {
  'use strict';
  const G = window.G;
  const V = G.V;
  const W = G.WORLD;
  const D2R = Math.PI / 180;

  const L = {
    stairs: { dx: 8.4, z0: -23.4, z1: -16.7, w: 1.9 },
    spiral: { dx: -10.9, dz: 1.9, r: 1.75, pole: 0.2, deg: 20, dir: -1 }, // dir -1: climbs clockwise, so the first step faces the paths
    lower: { ang: 46, h: 16.4, len: 2.3 }, // bridge to the lower deck (angle: from +x towards +z)
    upper: { ang: 26, h: 24.5, len: 3.7 }, // bridge to the upper deck (two turns higher)
    scope: { dx: -2.9, dz: 3.2, h: 24.5, step: 0.36, w: 1.7, d: 1.0, ox: 0.4, oz: 0.1 }, // on a little lookout step (the deck's fence is as high as your eyes)
    spring: { dx: 0.8, dz: 1.35, h: 9.5 },
    basins: [{ dx: 0.8, dz: -0.75, h: 7.7, r: 1.3 }, { dx: 0.7, dz: -3.4, h: 6.1, r: 1.3 }, { dx: 0.95, dz: -7.6, h: 4.6, r: 1.2 }],
    pool: { dx: 1.0, dz: -10.4, h: 3.34, lipDx: -0.6, lipDz: -17.15 }, // the garden pool belongs to the island model
    rim: { dx: -0.7, dz: -18.65, h: 1.95, r: 1.1 },
    river: { dx: -0.9, dz: -21.2 },
    fence: { dx0: -2.3, dx1: 5.7, dz0: -9.2, dz1: -4.3, h0: 3.3, h1: 7.4 }, // the bamboo fence in the garden is in the way
    // smooth passages: nodes [dx, dz, height above the base], w: half width. The kid walks on them like on a smooth
    // ramp. path: pressed flat and painted as a sandy trail; stairs: the model's stone steps stay as they are, only
    // rocks and bumps on them are squashed (you glide up and down them)
    ways: [
      { kind: 'path', w: 0.9, n: [[8.35, -16.5, 3.47], [8.05, -15.3, 3.58], [7.5, -13.3, 3.84], [7.3, -10.3, 4.58], [7.3, -7.3, 5.06], [7.0, -5.4, 5.45], [6.65, -3.6, 6.2], [6.7, -2.3, 6.45]] }, // garden: front stairs -> east stairs
      { kind: 'stairs', w: 0.9, n: [[6.7, -2.3, 6.45], [9.9, -2.0, 7.95], [11.3, -1.0, 8.3], [11.7, 0.0, 8.65], [11.8, 2.0, 9.95]] }, // east stone stairs
      { kind: 'path', w: 0.8, n: [[11.8, 2.0, 9.95], [11.6, 3.4, 10.0], [11.0, 5.0, 9.85], [9.6, 6.4, 9.8], [8.4, 6.9, 10.45], [6.1, 7.0, 10.55], [4.8, 6.9, 10.8], [3.6, 6.4, 11.3], [2.4, 5.6, 11.5], [-0.4, 4.9, 11.5], [-2.6, 4.2, 11.1], [-4.4, 3.7, 10.35], [-6.2, 3.2, 9.75], [-7.9, 2.5, 9.72]] }, // the terrace behind the spring
      { kind: 'path', w: 0.75, f: 0.7, n: [[7.9, -15.4, 3.56], [5.1, -14.9, 3.45], [2.6, -14.5, 3.0], [1.1, -14.2, 2.62], [-1.4, -14.0, 2.6], [-3.9, -13.6, 2.7], [-5.8, -13.5, 2.85], [-7.6, -13.6, 3.55], [-7.9, -12.2, 4.25], [-7.8, -10.4, 4.7], [-7.5, -8.3, 5.05]] }, // across the garden, up the slope in the west
      { kind: 'stairs', w: 0.9, n: [[-7.5, -8.3, 5.05], [-9.7, -4.7, 7.95], [-9.6, -3.0, 8.05], [-8.6, -1.1, 9.05]] }, // west stone stairs
      { kind: 'stairs', w: 1.25, n: [[-8.6, -1.1, 9.05], [-8.7, 0.3, 9.6]] }, // their top: wider (a high corner of the terrace was in the way)
      { kind: 'path', w: 1.0, n: [[-8.7, 0.3, 9.6], [-9.7, 1.0, 9.68]] }, // on to the spiral staircase
      { kind: 'path', w: 1.1, n: [[-8.9, -1.3, 8.9], [-10.0, 0.1, 9.68]] }, // the shortcut everybody takes from the stairs to the spiral staircase
    ],
    plazas: [
      { dx: -10.9, dz: 1.9, r: 2.4, h: 9.68 }, // round the foot of the spiral staircase (the old stump there is pressed flat)
      { dx: 4.1, dz: 6.25, r: 0.7, f: 0.5, h: 11.05, deep: true }, // a crack in the path behind the spring
    ],
  };
  const WOOD = 0x93633a, WOOD2 = 0xa8743f, RAIL = 0xdcbb6c, ROPE = 0xc8a258, STONE = 0xbdb3a0, STONE2 = 0xa79d89;
  const ROCK = 0x8f867a, ROCK2 = 0x7a7166, WATER = 0x4fb4e6, MOSS = 0x6aa041;
  const BRIDGE_W = 1.75; // wide enough to walk across without bumping into the ropes

  const P = (dx, dz) => [W.ISLAND.x + dx, W.ISLAND.z + dz];
  const spiralC = () => P(L.spiral.dx, L.spiral.dz);
  const bridgeEnd = (b, extra) => {
    const c = spiralC(), a = b.ang * D2R, d = L.spiral.r + b.len + (extra || 0);
    return [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d];
  };

  // faces of the island model that have to go: the railings where the bridges arrive, the bamboo fence in the garden
  function keep(base) {
    const holes = [L.lower, L.upper].map((b) => { const e = bridgeEnd(b, -0.8); return [e[0], e[1], base + b.h + 0.12, base + b.h + 1.9]; });
    const f = L.fence, fx0 = W.ISLAND.x + f.dx0, fx1 = W.ISLAND.x + f.dx1, fz0 = W.ISLAND.z + f.dz0, fz1 = W.ISLAND.z + f.dz1;
    return (x, y, z, r, g, b) => {
      for (const hl of holes) if (Math.hypot(x - hl[0], z - hl[1]) < 1.6 && y > hl[2] && y < hl[3]) return false;
      if (x > fx0 && x < fx1 && z > fz0 && z < fz1 && y > base + f.h0 && y < base + f.h1 && r > 0.55 && r > b + 0.25 && g > 0.45) return false;
      return true;
    };
  }

  function mesh(b, world, walk, solid) {
    const m = b.mesh();
    world.scene.add(m);
    if (walk) { m.userData.solid = !!solid; world.islandParts.push(m); }
    return m;
  }

  // ---------- the smooth passages ----------
  // shaper(base).y(x, y, z): new height of an island vertex (bumps on a passage squashed, dips filled);
  // .paint(x, y, z): is this face part of a sandy trail?  .walk(x, z): the passage's smooth floor here ({h, up, dn}) or null
  const UP = 1.25, UP2 = 1.9, DN = 0.7, DN2 = 1.5; // full / fading out: higher things (trees, walls) stay as they are
  function shaper(base) {
    const segs = [];
    const seg = (a, b, w, f, kind, deep) => {
      const [ax, az] = P(a[0], a[1]), [bx, bz] = P(b[0], b[1]), m = w + f;
      segs.push({ ax, az, ah: base + a[2], bx, bz, bh: base + b[2], w, f, tol: kind === 'stairs' ? 0.15 : 0.04, paint: kind !== 'stairs',
        dn: deep ? 2.5 : DN, dn2: deep ? 3.0 : DN2, x0: Math.min(ax, bx) - m, x1: Math.max(ax, bx) + m, z0: Math.min(az, bz) - m, z1: Math.max(az, bz) + m });
    };
    for (const way of L.ways) for (let i = 0; i < way.n.length - 1; i++) seg(way.n[i], way.n[i + 1], way.w, way.f || 0.9, way.kind);
    for (const p of L.plazas) seg([p.dx, p.dz, p.h], [p.dx, p.dz, p.h], p.r, p.f || 1.2, 'path', p.deep);
    const smooth = (t) => t * t * (3 - 2 * t);
    const at = (x, z) => {
      let best = null;
      for (const s of segs) {
        if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
        const ux = s.bx - s.ax, uz = s.bz - s.az, l2 = ux * ux + uz * uz;
        const t = l2 > 0 ? G.clamp(((x - s.ax) * ux + (z - s.az) * uz) / l2, 0, 1) : 0;
        const d = Math.hypot(x - s.ax - ux * t, z - s.az - uz * t);
        const k = d <= s.w ? 1 : d >= s.w + s.f ? 0 : smooth((s.w + s.f - d) / s.f);
        if (k > 0 && (!best || k > best.k || (k === best.k && d < best.d))) best = { k, d, s, h: s.ah + (s.bh - s.ah) * t };
      }
      return best;
    };
    return {
      y(x, y, z) {
        const c = at(x, z);
        if (!c) return y;
        const dy = y - c.h, s = c.s;
        const want = dy > s.tol ? c.h + s.tol : dy < -s.tol ? c.h - s.tol : y;
        const v = dy >= 0 ? (dy <= UP ? 1 : dy >= UP2 ? 0 : smooth((UP2 - dy) / (UP2 - UP))) : (-dy <= s.dn ? 1 : -dy >= s.dn2 ? 0 : smooth((s.dn2 + dy) / (s.dn2 - s.dn)));
        return y + c.k * v * (want - y);
      },
      paint(x, y, z) {
        const c = at(x, z);
        return !!c && c.s.paint && c.d <= c.s.w - 0.1 && Math.abs(y - c.h) < 0.2;
      },
      walk(x, z) {
        const c = at(x, z);
        return c && c.d <= c.s.w - 0.05 ? { h: c.h, up: UP, dn: 0.9 } : null;
      },
    };
  }
  const stone = (b, x, y, z, sx, sy, sz, ry, col) => b.add(G.geo.box(), G.M(x, y, z, 0, ry || 0, 0, sx, sy, sz), col, 0.06);

  // ---------- stone stairs from the meadow up to the garden ----------
  function buildStairs(world, base) {
    const S = L.stairs, x = W.ISLAND.x + S.dx, za = W.ISLAND.z + S.z0, zb = W.ISLAND.z + S.z1;
    const g0 = world.heightAt(x, za), top = world.islandBelow(x, zb + 0.5, base + 5) || base + 3.4;
    const n = Math.max(4, Math.ceil((top - g0) / 0.23)), rise = (top - g0) / n, tread = (zb - za) / n;
    const b = new G.Builder(901), wall = new G.Builder(908);
    for (let i = 1; i <= n; i++) { // each step is a solid block down to the ground, so the stairs are one stone mass
      const z0 = za + (i - 1) * tread, h = g0 + i * rise, bottom = g0 - 0.5;
      stone(b, x, (h + bottom) / 2, (z0 + zb + 0.3) / 2, S.w, h - bottom, zb + 0.3 - z0, 0, i % 2 ? STONE : STONE2);
    }
    for (const sx of [-1, 1]) { // low side walls with moss on top
      const wx = x + sx * (S.w / 2 + 0.2);
      for (let i = 0; i < n; i += 2) {
        const z0 = za + i * tread, h = g0 + (i + 2) * rise + 0.25;
        stone(wall, wx, (h + g0 - 0.5) / 2, z0 + tread, 0.4, h - g0 + 0.5, tread * 2 + 0.02, 0, ROCK);
        stone(wall, wx, h + 0.04, z0 + tread, 0.42, 0.08, tread * 2, 0, MOSS);
      }
    }
    mesh(b, world, true);
    mesh(wall, world, true, true);
    world.obstacles.push({ x, z: (za + zb) / 2, r: 3.4, rh: 0, kind: 'stairs' }); // the dino and the raptors walk around them
    return { x, z0: za, z1: zb, g0, top };
  }

  // ---------- the spiral staircase with the rope bridges ----------
  // a pie-shaped tread: from radius r0 to r1 between the angles a0 and a1, from height y0 to y1 (closed, faces pointing out)
  function wedge(b, c, r0, r1, a0, a1, y0, y1, col) {
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (12 * D2R))), am = (a0 + a1) / 2, rm = (r0 + r1) / 2;
    const at = (a, r, y) => V(c[0] + Math.cos(a) * r, y, c[1] + Math.sin(a) * r);
    const _n = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
    const quad = (p, q, r, s, inside) => { // flip the quad if it would face inwards
      _u.subVectors(q, p); _w.subVectors(r, p); _n.crossVectors(_u, _w);
      _u.set((p.x + r.x) / 2 - inside.x, (p.y + r.y) / 2 - inside.y, (p.z + r.z) / 2 - inside.z);
      if (_n.dot(_u) >= 0) b.quadC(p, q, r, s, col, 0.05); else b.quadC(p, s, r, q, col, 0.05);
    };
    for (let i = 0; i < n; i++) {
      const s0 = a0 + (a1 - a0) * i / n, s1 = a0 + (a1 - a0) * (i + 1) / n, inside = at((s0 + s1) / 2, rm, (y0 + y1) / 2);
      quad(at(s0, r0, y1), at(s0, r1, y1), at(s1, r1, y1), at(s1, r0, y1), inside); // tread
      quad(at(s0, r0, y0), at(s0, r1, y0), at(s1, r1, y0), at(s1, r0, y0), inside);
      quad(at(s0, r1, y0), at(s1, r1, y0), at(s1, r1, y1), at(s0, r1, y1), inside);
      quad(at(s0, r0, y0), at(s1, r0, y0), at(s1, r0, y1), at(s0, r0, y1), inside);
    }
    const inside = at(am, rm, (y0 + y1) / 2);
    for (const a of [a0, a1]) quad(at(a, r0, y0), at(a, r1, y0), at(a, r1, y1), at(a, r0, y1), inside); // risers
  }
  function buildSpiral(world, base) {
    const S = L.spiral, c = spiralC(), R = S.r, step = S.deg * D2R, dir = S.dir || 1, aL = L.lower.ang * D2R;
    const deck = (b) => { const e = bridgeEnd(b, -0.3), h = world.islandBelow(e[0], e[1], base + b.h + 0.9); return h > base + b.h - 0.8 ? h : base + b.h; };
    const hL = deck(L.lower), hU = deck(L.upper), perTurn = Math.round(360 / S.deg);
    // steps between the two landings: the right angle in the right direction, low enough steps
    let turns = Math.round(((((L.upper.ang - L.lower.ang) * dir) % 360) + 360) % 360 / S.deg) || perTurn;
    while ((hU - hL) / turns > 0.235) turns += perTurn;
    const rise = (hU - hL) / turns, ang = (i) => aL + dir * i * step;
    const b = new G.Builder(902), wood = new G.Builder(903);
    const steps = [];
    // the terrace under a step (lowest and highest point)
    const under = (a, h) => {
      let lo = Infinity, hi = -Infinity;
      for (const r of [S.pole + 0.3, R * 0.6, R - 0.15]) for (const da of [-0.4, 0, 0.4]) {
        const x = c[0] + Math.cos(a + da * step) * r, z = c[1] + Math.sin(a + da * step) * r;
        const g = Math.max(world.islandBelow(x, z, h + 0.2) || -Infinity, world.heightAt(x, z));
        lo = Math.min(lo, g); hi = Math.max(hi, g);
      }
      return [lo, hi];
    };
    // steps from the top landing down to the terrace (the lowest one at most a small step above it)
    for (let i = turns; ; i--) {
      const h = hL + i * rise, a = ang(i);
      if (h < base + 6) break;
      const g = under(a, h);
      if (h - g[0] < 0.08) break; // reached the terrace
      steps.push({ h, a, i, ground: g[0] });
    }
    const bottom = steps.length ? steps[steps.length - 1] : { h: hL, a: aL, i: 0 };
    steps.forEach((s, k) => {
      const land = Math.abs(s.h - hL) < 0.01 || Math.abs(s.h - hU) < 0.01;
      const span = land ? 70 * D2R : step, ov = 0.6 * D2R;
      wedge(wood, c, S.pole + 0.02, R + 0.05, s.a - span / 2 - ov, s.a + span / 2 + ov, s.h - 0.12, s.h, land ? WOOD2 : (k % 2 ? WOOD : WOOD2));
    }); // (the steps hang on the trunk in the middle: no struts at the foot that could be in your way)
    // the pole in the middle (a trunk) and the railing posts and rope along the outer edge
    const poleBottom = Math.min(bottom.ground !== undefined ? bottom.ground : bottom.h, hL) - 0.4;
    b.add(G.geo.cyl(0.85, 1, 8), G.MB(V(c[0], poleBottom, c[1]), V(c[0], hU + 2.2, c[1]), S.pole + 0.08), 0x7d5c40, 0.05);
    b.add(G.geo.cone(8), G.M(c[0], hU + 2.75, c[1], 0, 0, 0, 0.9, 1.1, 0.9), 0xd8ac52, 0.06); // a little thatched cap
    const gap = (s) => [L.lower, L.upper].some((br, k) => Math.abs(s.h - (k ? hU : hL)) < rise * 2.5 && Math.abs(G.angleDiff(s.a, br.ang * D2R)) < 40 * D2R);
    let prev = null;
    for (let i = steps.length - 4; i >= 0; i--) { // the lowest three steps are open: you can step on from anywhere on the plaza
      const s = steps[i];
      if (gap(s)) { prev = null; continue; }
      const px = c[0] + Math.cos(s.a) * (R - 0.06), pz = c[1] + Math.sin(s.a) * (R - 0.06), top = V(px, s.h + 0.95, pz);
      b.add(G.geo.cyl(1, 1, 5), G.MB(V(px, s.h - 0.1, pz), top, 0.045), RAIL, 0.05);
      if (prev) b.add(G.geo.cyl(1, 1, 5), G.MB(prev, top, 0.035), ROPE, 0.04);
      prev = top;
    }
    for (const [br, h] of [[L.lower, hL], [L.upper, hU]]) buildBridge(b, wood, c, R, br, h);
    mesh(wood, world, true);
    mesh(b, world, true, true); // pole, railings and ropes: you bump into them but never stand on them
    return { c, hL, hU, rise, steps: steps.length, bottom: bottom.h - base, bottomH: bottom.h, entry: bottom.a, r: R, pole: S.pole,
      dir, step, perTurn, aL, aU: L.upper.ang * D2R, iBottom: bottom.i, n: turns };
  }
  function buildBridge(b, wood, c, R, br, h) {
    const a = br.ang * D2R, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const s0 = R - 0.15, s1 = R + br.len, mid = (s0 + s1) / 2, hw = BRIDGE_W / 2;
    wood.add(G.geo.box(), G.M(c[0] + dx * mid, h - 0.06, c[1] + dz * mid, 0, -a, 0, s1 - s0, 0.12, BRIDGE_W + 0.05), WOOD, 0.05);
    for (let k = 0; k < 5; k++) { // planks on top
      const d = s0 + (k + 0.5) * (s1 - s0) / 5;
      wood.add(G.geo.box(), G.M(c[0] + dx * d, h + 0.005, c[1] + dz * d, 0, -a, 0, (s1 - s0) / 5 - 0.05, 0.02, BRIDGE_W), k % 2 ? WOOD2 : RAIL, 0.06);
    }
    for (const side of [-1, 1]) { // the railing starts where the bridge leaves the landing, so it is not in your way up there
      let prev = null;
      for (const d of [R + 0.25, (R + 0.25 + s1 - 0.25) / 2, s1 - 0.25]) {
        const x = c[0] + dx * d + px * side * hw, z = c[1] + dz * d + pz * side * hw, top = V(x, h + 0.95, z);
        b.add(G.geo.cyl(1, 1, 5), G.MB(V(x, h - 0.15, z), top, 0.05), RAIL, 0.05);
        if (prev) b.add(G.geo.cyl(1, 1, 5), G.MB(prev, top, 0.03), ROPE, 0.04);
        prev = top;
      }
    }
  }

  // ---------- the cascade ----------
  function buildCascade(world, base) {
    const C = [], rocks = new G.Builder(904), water = new G.Builder(905);
    const at = (o) => { const p = P(o.dx, o.dz); return V(p[0], base + o.h, p[1]); };
    // the spring: a dark hollow in the rock wall, framed by stones
    const sp = at(L.spring);
    rocks.add(G.geo.sph(8, 6), G.M(sp.x, sp.y + 0.15, sp.z + 0.15, 0, 0, 0, 0.75, 0.6, 0.45), 0x2c2a28, 0.04);
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * Math.PI;
      rocks.add(G.jitterGeometry(G.geo.ico(0), 0.12, 20 + k), G.M(sp.x + Math.cos(a) * 0.95, sp.y + 0.15 + Math.sin(a) * 0.75, sp.z - 0.1, k, k * 2, 0, 0.35, 0.3, 0.3), k % 2 ? ROCK : ROCK2, 0.06);
    }
    // basins: a rock pedestal, a ring of stones and the water inside
    const basin = (o) => {
      const p = at(o), r = o.r, ground = Math.max(world.islandBelow(p.x, p.z, p.y + 0.3) || -Infinity, world.heightAt(p.x, p.z)) - 0.4;
      const hgt = p.y + 0.22 - ground;
      rocks.add(G.jitterGeometry(G.geo.cyl(0.82, 1, 9), 0.1, 40 + C.length), G.M(p.x, ground + hgt / 2, p.z, 0, C.length, 0, r, hgt, r * 0.9), ROCK, 0.08);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + 0.3;
        if (Math.abs(G.angleDiff(a, -Math.PI / 2)) < 0.45) continue; // the front lip is open: here the water flows over
        rocks.add(G.jitterGeometry(G.geo.ico(0), 0.1, 60 + k), G.M(p.x + Math.cos(a) * r * 0.9, p.y + 0.18, p.z + Math.sin(a) * r * 0.8, k, k, 0, 0.32, 0.25, 0.3), k % 3 ? ROCK2 : MOSS, 0.06);
      }
      water.add(G.geo.cyl(1, 1, 12), G.M(p.x, p.y, p.z, 0, 0, 0, r * 0.78, 0.04, r * 0.7), WATER, 0.03);
      return { p, r };
    };
    const B = L.basins.map(basin), rim = basin(L.rim);
    const pool = at(L.pool), lipPool = at({ dx: L.pool.lipDx, dz: L.pool.lipDz, h: L.pool.h });
    rocks.add(G.jitterGeometry(G.geo.ico(1), 0.08, 77), G.M(lipPool.x, lipPool.y - 0.35, lipPool.z + 0.1, 0, 0.4, 0, 1.1, 0.4, 0.6), ROCK2, 0.06); // the pool's lip
    const riv = P(L.river.dx, L.river.dz), riverY = world.waterLevelAt(riv[0], riv[1]);
    // the six falls: [from, to, width]
    const lip = (q) => V(q.p.x, q.p.y + 0.03, q.p.z - q.r * 0.75);
    const F = [
      [V(sp.x, sp.y, sp.z - 0.25), V(B[0].p.x, B[0].p.y, B[0].p.z + 0.15), 0.8],
      [lip(B[0]), V(B[1].p.x, B[1].p.y, B[1].p.z + 0.2), 1.0],
      [lip(B[1]), V(B[2].p.x, B[2].p.y, B[2].p.z + 0.2), 1.0],
      [lip(B[2]), V(pool.x, pool.y, pool.z), 1.1],
      [V(lipPool.x, lipPool.y, lipPool.z - 0.3), V(rim.p.x, rim.p.y, rim.p.z + 0.2), 1.2],
      [lip(rim), V(riv[0], riverY, riv[1]), 1.3],
    ];
    mesh(rocks, world, true, true);
    const wm = water.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x16384c }), false, true);
    world.scene.add(wm);
    return { falls: F.map((f) => makeFall(world, f[0], f[1], f[2])), basins: B.concat([rim]).map((q) => q.p), foot: F[5][1] };
  }
  // one waterfall: a sheet from the lip, arcing forward and down
  function makeFall(world, a, b, width) {
    const drop = Math.max(0.5, a.y - b.y), R = Math.max(6, Math.round(4 + drop * 4)), Cn = 4;
    const across = V(1, 0, 0), pos = new Float32Array(R * Cn * 3);
    for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
      const t = r / (R - 1), e = 1 - (1 - t) * (1 - t), w = width * (0.9 + 0.25 * t) * (c / (Cn - 1) - 0.5);
      pos[(r * Cn + c) * 3] = a.x + (b.x - a.x) * e + across.x * w;
      pos[(r * Cn + c) * 3 + 1] = a.y + (b.y - a.y) * t * t;
      pos[(r * Cn + c) * 3 + 2] = a.z + (b.z - a.z) * e + across.z * w;
    }
    const index = [];
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < Cn - 1; c++) {
      const i = r * Cn + c;
      index.push(i, i + Cn, i + 1, i + 1, i + Cn, i + Cn + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(R * Cn * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.88, side: THREE.DoubleSide, emissive: 0x1d3c52, depthWrite: false }));
    m.renderOrder = 2;
    world.scene.add(m);
    return { m, R, C: Cn, a, b, width, drop, acc: Math.random(), rip: Math.random() };
  }
  function updateFalls(world, falls, dt, t, near) {
    for (const f of falls) {
      const col = f.m.geometry.attributes.color.array;
      for (let r = 0; r < f.R; r++) for (let c = 0; c < f.C; c++) {
        const i = r * f.C + c, v = r / (f.R - 1);
        const s = 0.5 + 0.5 * Math.sin((v * 3.2 * f.drop - t * 2.6 + c * 1.7) * 1.3);
        const k = Math.min(1, s * s * (0.45 + 0.55 * v) + (r === 0 ? 0.35 : 0) + (c === 0 || c === f.C - 1 ? 0.25 : 0) + (r === f.R - 1 ? 0.4 : 0));
        col[i * 3] = 0.38 + 0.58 * k; col[i * 3 + 1] = 0.74 + 0.25 * k; col[i * 3 + 2] = 0.93 + 0.07 * k;
      }
      f.m.geometry.attributes.color.needsUpdate = true;
      if (!near) continue;
      f.acc += dt * (6 + f.drop * 5);
      while (f.acc >= 1) { // spray where it lands
        f.acc -= 1;
        const o = (Math.random() - 0.5) * f.width;
        world.sparkles.emit(f.b.x + o, f.b.y + 0.1, f.b.z, (Math.random() - 0.5) * 1.6, 1.4 + Math.random() * 2.2, (Math.random() - 0.5) * 1.6 - 0.6,
          Math.random() < 0.5 ? 0xffffff : 0xcdefff, 0.4 + Math.random() * 0.3, 9);
      }
      f.rip -= dt;
      if (f.rip <= 0) { f.rip = 0.6 + Math.random() * 0.4; world.ripples.emit(f.b.x, f.b.y + 0.05, f.b.z - 0.2, 0.5 + f.width * 0.4, 1.3); }
    }
  }

  // ---------- the telescope on the upper deck ----------
  function buildTelescope(world, base) {
    const S = L.scope, p = P(S.dx, S.dz), deck = world.islandBelow(p[0], p[1], base + S.h + 0.8) || base + S.h, h = deck + S.step;
    // the lookout step: up there your eyes are above the deck's fence
    const st = new G.Builder(909), sx = p[0] + S.ox, sz = p[1] + S.oz;
    st.add(G.geo.box(), G.M(sx, (deck - 0.15 + h - 0.03) / 2, sz, 0, 0, 0, S.w, h - 0.03 - deck + 0.15, S.d), WOOD, 0.05);
    for (let k = 0; k < 4; k++) st.add(G.geo.box(), G.M(sx - S.w / 2 + (k + 0.5) * S.w / 4, h - 0.015, sz, 0, 0, 0, S.w / 4 - 0.03, 0.03, S.d + 0.04), k % 2 ? WOOD2 : RAIL, 0.06);
    mesh(st, world, true);
    const tri = new G.Builder(906), scope = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      tri.add(G.geo.cyl(1, 1, 5), G.MB(V(p[0] + Math.cos(a) * 0.42, h, p[1] + Math.sin(a) * 0.42), V(p[0], h + 1.05, p[1]), 0.035), 0x6e5038, 0.05);
    }
    tri.add(G.geo.cyl(1, 1, 6), G.M(p[0], h + 1.08, p[1], 0, 0, 0, 0.07, 0.08, 0.07), 0x8a6a40, 0.04);
    const tm = mesh(tri, world, false); // not part of the walk grid: you take it along (the kid bumps into it like into a post)
    tm.castShadow = true;
    const sb = new G.Builder(907);
    sb.add(G.geo.cyl(1, 0.85, 10), G.M(0, 0, -0.15, Math.PI / 2, 0, 0, 0.085, 0.75, 0.085), 0xc9962e, 0.03); // brass tube
    sb.add(G.geo.cyl(1, 1, 10), G.M(0, 0, -0.53, Math.PI / 2, 0, 0, 0.1, 0.06, 0.1), 0x8a5a1e, 0.03);
    sb.add(G.geo.cyl(1, 1, 10), G.M(0, 0, -0.565, Math.PI / 2, 0, 0, 0.075, 0.01, 0.075), 0x8fd3ff, 0.02); // lens
    sb.add(G.geo.cyl(1, 1, 8), G.M(0, 0, 0.27, Math.PI / 2, 0, 0, 0.05, 0.12, 0.05), 0x5a3a14, 0.03); // eyepiece
    for (const z of [-0.35, 0.05]) sb.add(G.geo.cyl(1, 1, 10), G.M(0, 0, z, Math.PI / 2, 0, 0, 0.095, 0.03, 0.095), 0x8a5a1e, 0.03);
    scope.add(sb.mesh());
    scope.position.set(p[0], h + 1.17, p[1]);
    scope.rotation.order = 'YXZ';
    scope.rotation.set(0.14, 0, 0); // looking out over the valley (north), a little up
    world.scene.add(scope);
    return { x: p[0], y: h, z: p[1], scope, tripod: tm, r: 0.36, taken: false };
  }

  G.IslandParts = {
    L,
    keep,
    shaper,
    build(world, base) {
      const out = {};
      out.stairs = buildStairs(world, base);
      out.spiral = buildSpiral(world, base);
      out.cascade = buildCascade(world, base);
      out.telescope = buildTelescope(world, base);
      return out;
    },
    update(world, parts, dt, t, camPos) {
      if (!parts || !parts.cascade) return;
      const f = parts.cascade.foot;
      updateFalls(world, parts.cascade.falls, dt, t, Math.hypot(camPos.x - f.x, camPos.z - f.z) < 160);
    },
  };
})();
