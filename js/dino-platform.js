/* Argentino – Dino Ride · the terrace on the dino's back: deck, railing, bamboo hut, props, wheel, telescope */
(function () {
  'use strict';
  const G = window.G;
  const V = G.V;
  const D = G.DINO;
  const C = D.COL;

  function deck(b) {
    const Dk = D.DECK, w = Dk.xMax - Dk.xMin, len = Dk.zMax - Dk.zMin;
    const n = Math.round(len / 0.44), pw = len / n;
    const cols = [0x9a6a3c, 0x8e5f34, 0xa77546, 0x93653a];
    for (let i = 0; i < n; i++) {
      const over = (i % 3) * 0.06;
      b.add(G.geo.box(), G.M(over * 0.5, -0.09, Dk.zMin + (i + 0.5) * pw, 0, 0, 0, w + 0.1 + over, 0.18, pw - 0.04), cols[i % 4], 0.04);
    }
    for (const x of [-3.4, -1.1, 1.1, 3.4]) b.add(G.geo.box(), G.M(x, -0.33, (Dk.zMin + Dk.zMax) / 2, 0, 0, 0, 0.3, 0.3, len + 0.3), C.WOOD_D, 0.04);
    for (const z of [Dk.zMin + 0.25, -2.3, 1.4, Dk.zMax - 0.25]) b.add(G.geo.cyl(1, 1, 7), G.M(0, -0.32, z, 0, 0, Math.PI / 2, 0.16, w + 0.5, 0.16), C.BAMBOO_D, 0.04);
  }

  function supports(b) {
    const Y = D.DECK_Y;
    const pairs = [[3.3, 4.7, 1.85, 3.9], [3.5, 1.2, 1.85, 0.9], [3.5, -2.4, 1.85, -2.2], [3.3, -5.5, 1.85, -4.3]];
    const tops = [], bots = [];
    for (const sx of [1, -1]) for (const p of pairs) {
      const top = V(sx * p[0], -0.42, p[1]);
      const bot = V(sx * p[2], D.topY(sx * p[2], p[3]) + 0.28 - Y, p[3]);
      b.add(G.geo.cyl(1, 1, 6), G.MB(top, bot, 0.15), C.BAMBOO, 0.05);
      b.add(G.geo.cyl(1, 1, 6), G.M(top.x, -0.52, top.z, 0, 0, 0, 0.21, 0.16, 0.21), C.ROPE, 0.05);
      tops.push(top);
      bots.push(bot);
    }
    for (let s = 0; s < 2; s++) for (let k = 0; k < 3; k++) b.add(G.geo.cyl(1, 1, 5), G.MB(tops[s * 4 + k], bots[s * 4 + k + 1], 0.09), C.BAMBOO_D, 0.05);
    for (const p of [[0.95, 3.1], [-0.95, 3.1], [0.95, -0.6], [-0.95, -0.6], [0.95, -3.7], [-0.95, -3.7]]) {
      b.add(G.geo.cyl(1, 1, 6), G.MB(V(p[0], -0.42, p[1]), V(p[0], D.topY(p[0], p[1]) + 0.05 - Y, p[1]), 0.15), C.BAMBOO, 0.05);
    }
  }

  function railing(b) {
    const x0 = D.DECK.xMin + 0.1, x1 = D.DECK.xMax - 0.1, z0 = D.DECK.zMin + 0.1, z1 = D.DECK.zMax - 0.1;
    const cs = [V(x0, 0, z0), V(x1, 0, z0), V(x1, 0, z1), V(x0, 0, z1)];
    const LD = D.LADDER, gz0 = LD.z - 0.6, gz1 = LD.z + 0.6; // opening for the rope ladder (right side)
    for (let s = 0; s < 4; s++) {
      const a = cs[s], c = cs[(s + 1) % 4];
      const n = Math.max(2, Math.round(a.distanceTo(c) / 1.1));
      for (let k = 0; k < n; k++) {
        const p = a.clone().lerp(c, k / n);
        if (s === 3 && p.z > gz0 - 0.15 && p.z < gz1 + 0.15) continue;
        if (k === 0) {
          b.add(G.geo.cyl(1, 1, 7), G.M(p.x, 0.6, p.z, 0, 0, 0, 0.11, 1.2, 0.11), C.BAMBOO_D, 0.05);
          b.add(G.geo.sph(6, 4), G.M(p.x, 1.24, p.z, 0, 0, 0, 0.13, 0.11, 0.13), C.WOOD_D, 0.04);
        } else {
          b.add(G.geo.cyl(1, 1, 6), G.M(p.x, 0.53, p.z, 0, 0, 0, 0.07, 1.06, 0.07), C.BAMBOO, 0.06);
          b.add(G.geo.cyl(1, 1, 6), G.M(p.x, 0.27, p.z, 0, 0, 0, 0.085, 0.05, 0.085), C.BAMBOO_D, 0.04);
        }
        for (const h of [0.5, 1.0]) b.add(G.geo.cyl(1, 1, 5), G.M(p.x, h, p.z, 0, 0, 0, 0.1, 0.09, 0.1), C.ROPE, 0.05);
      }
      const spans = s === 3 ? [[a, V(x0, 0, gz1)], [V(x0, 0, gz0), c]] : [[a, c]];
      for (const [p0, p1] of spans) for (const h of [0.5, 1.0]) b.add(G.geo.cyl(1, 1, 6), G.MB(V(p0.x, h, p0.z), V(p1.x, h, p1.z), 0.055), C.BAMBOO_L, 0.04);
    }
    for (const sx of [1, -1]) b.add(G.geo.cyl(1, 1, 8), G.M(sx * 0.45, 1.02, z1, 0, 0, Math.PI / 2, 0.12, 0.12, 0.12), C.WOOD_D, 0.04);
    // a little bamboo gate arch over the ladder, so it can be spotted from everywhere on the deck
    for (const z of [gz0, gz1]) {
      b.add(G.geo.cyl(1, 1, 7), G.M(x0, 1.02, z, 0, 0, 0, 0.12, 2.04, 0.12), C.BAMBOO_D, 0.05);
      b.add(G.geo.sph(6, 4), G.M(x0, 2.08, z, 0, 0, 0, 0.15, 0.12, 0.15), C.WOOD_D, 0.04);
      for (const h of [0.5, 1.0, 1.9]) b.add(G.geo.cyl(1, 1, 5), G.M(x0, h, z, 0, 0, 0, 0.14, 0.09, 0.14), C.ROPE, 0.05);
    }
    b.add(G.geo.cyl(1, 1, 7), G.MB(V(x0, 1.92, gz0 - 0.12), V(x0, 1.92, gz1 + 0.12), 0.07), C.BAMBOO_L, 0.04);
    b.add(G.geo.box(), G.M(x0 - 0.05, 1.62, LD.z, 0, 0, 0, 0.05, 0.3, 0.62), C.WOOD_L, 0.04); // little sign board
    b.add(G.geo.cone(3), G.M(x0 - 0.1, 1.6, LD.z, Math.PI, 0, 0, 0.12, 0.16, 0.12), 0xe8553b, 0.02); // red arrow pointing down
    // the ladder's ropes are tied to two wooden cleats at the deck edge
    for (const sz of [1, -1]) {
      b.add(G.geo.box(), G.M(LD.x + 0.42, 0.07, LD.z + sz * LD.w, 0, 0, 0, 0.3, 0.14, 0.16), C.WOOD_D, 0.04);
      b.add(G.geo.cyl(1, 1, 5), G.MB(V(LD.x + 0.3, 0.1, LD.z + sz * LD.w), V(LD.x - 0.02, 0.02, LD.z + sz * LD.w), 0.04), C.ROPE, 0.04);
    }
  }

  // rope ladder with bamboo rungs; hangs straight down in world space (see Dino.updateLadder)
  function ladder(dino) {
    const LD = D.LADDER, group = new THREE.Group();
    const rb = new G.Builder(170);
    let per = 0;
    for (let i = 0; i < LD.maxRungs; i++) {
      const y = -0.3 - i * LD.rung, start = rb.pos.length;
      rb.add(G.geo.cyl(1, 1, 6), G.M(0, y, 0, Math.PI / 2, 0, 0, 0.045, LD.w * 2 + 0.18, 0.045), G.mix(C.BAMBOO, C.BAMBOO_L, ((i * 37) % 10) / 10), 0.05);
      for (const sz of [1, -1]) rb.add(G.geo.oct(), G.M(0, y, sz * LD.w, 0, 0, 0, 0.07, 0.06, 0.07), C.ROPE, 0.04);
      per = (rb.pos.length - start) / 3;
    }
    const rungs = rb.mesh();
    const ob = new G.Builder(171);
    for (const sz of [1, -1]) ob.add(G.geo.cyl(1, 1, 5), G.MB(V(0, 0, sz * LD.w), V(0, -1, sz * LD.w), 0.035), C.ROPE, 0.04);
    const ropes = ob.mesh();
    group.add(rungs, ropes);
    dino.ladder = { group, rungs, ropes, per, len: 10, sway: 0 };
  }

  function cut(segs, y0, y1) {
    const out = [];
    for (const s of segs) {
      if (y1 <= s[0] || y0 >= s[1]) { out.push(s); continue; }
      if (y0 > s[0]) out.push([s[0], y0]);
      if (y1 < s[1]) out.push([y1, s[1]]);
    }
    return out;
  }
  // bamboo wall from (ax,az) to (bx,bz); openings: [s0, s1, y0, y1] along the wall
  function wall(b, ax, az, bx, bz, openings) {
    const H = D.HUT.wallH, len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 0.19);
    const at = (s) => V(ax + ((bx - ax) * s) / len, 0, az + ((bz - az) * s) / len);
    const tones = [C.BAMBOO, C.BAMBOO_D, C.BAMBOO_L, C.BAMBOO];
    for (let k = 1; k < n; k++) {
      const s = (k / n) * len, p = at(s);
      let segs = [[0.05, H]];
      for (const o of openings) if (s > o[0] - 0.02 && s < o[1] + 0.02) segs = cut(segs, o[2], o[3]);
      for (const sg of segs) {
        if (sg[1] - sg[0] > 0.04) b.add(G.geo.cyl(1, 1, 6, true), G.M(p.x, (sg[0] + sg[1]) / 2, p.z, 0, 0, 0, 0.1, sg[1] - sg[0], 0.1), tones[(k * 7) % 4], 0.06);
      }
    }
    const beam = (s0, s1, y, r, col) => {
      const p0 = at(s0), p1 = at(s1);
      b.add(G.geo.cyl(1, 1, 6), G.MB(V(p0.x, y, p0.z), V(p1.x, y, p1.z), r), col || C.BAMBOO_D, 0.04);
    };
    beam(0, len, 0.1, 0.075);
    beam(0, len, H, 0.1);
    for (const o of openings) {
      const door = o[2] < 0.05;
      beam(o[0] - 0.08, o[1] + 0.08, o[3], 0.08);
      if (!door) {
        beam(o[0] - 0.08, o[1] + 0.08, o[2], 0.08);
        beam(o[0], o[1], (o[2] + o[3]) / 2, 0.035, C.WOOD_D);
        const pm = at((o[0] + o[1]) / 2);
        b.add(G.geo.cyl(1, 1, 5), G.M(pm.x, (o[2] + o[3]) / 2, pm.z, 0, 0, 0, 0.035, o[3] - o[2], 0.035), C.WOOD_D, 0.04);
      }
      for (const s of [o[0], o[1]]) {
        const p = at(s), r = door ? 0.11 : 0.08;
        b.add(G.geo.cyl(1, 1, 6), G.M(p.x, (o[2] + o[3]) / 2, p.z, 0, 0, 0, r, o[3] - o[2], r), C.BAMBOO_D, 0.04);
      }
    }
  }

  function hut(b) {
    const H = D.HUT, WH = H.wallH;
    const x0 = H.xMin, x1 = H.xMax, zf = H.zMax, zb = H.zMin, w = x1 - x0, dpt = zf - zb;
    wall(b, x0, zf, x1, zf, [[w / 2 - H.door, w / 2 + H.door, 0, H.doorH], [0.35, 1.25, 0.95, 1.8], [w - 1.25, w - 0.35, 0.95, 1.8]]);
    wall(b, x0, zb, x1, zb, [[w / 2 - 0.5, w / 2 + 0.5, 1.0, 1.75]]);
    wall(b, x1, zf, x1, zb, [[dpt / 2 - 0.6, dpt / 2 + 0.6, 1.0, 1.8]]);
    wall(b, x0, zf, x0, zb, [[dpt / 2 - 0.6, dpt / 2 + 0.6, 1.0, 1.8]]);
    for (const p of [[x0, zf], [x1, zf], [x0, zb], [x1, zb]]) b.add(G.geo.cyl(1, 1, 7), G.M(p[0], (WH + 0.15) / 2, p[1], 0, 0, 0, 0.15, WH + 0.15, 0.15), C.BAMBOO_D, 0.04);

    // thatched gable roof (ridge runs front-to-back)
    const ridgeY = WH + H.ridge, half = w / 2, k = H.ridge / half, th = Math.atan(k);
    const ex = half + 0.55, zF = zf + 0.6, zB = zb - 0.6, depth = zF - zB, zc = (zF + zB) / 2;
    const T = 0.32, Ls = ex / Math.cos(th);
    const yTop = (x) => ridgeY + 0.1 - Math.abs(x) * k;
    const slab = G.jitterGeometry(new THREE.BoxGeometry(Ls, T, depth, 6, 1, 10), 0.05, 7);
    const slab2 = G.jitterGeometry(new THREE.BoxGeometry(Ls * 0.55, T * 0.8, depth + 0.1, 4, 1, 10), 0.05, 8);
    for (const sx of [1, -1]) {
      const mx = (sx * ex) / 2;
      b.add(slab, G.M(mx - (sx * Math.sin(th) * T) / 2, yTop(mx) - (Math.cos(th) * T) / 2, zc, 0, 0, -sx * th), C.THATCH[0], 0.07);
      const mx2 = sx * ex * 0.74;
      b.add(slab2, G.M(mx2 + sx * Math.sin(th) * 0.13, yTop(mx2) + Math.cos(th) * 0.13, zc, 0, 0, -sx * th), C.THATCH[1], 0.07);
      const eaveY = yTop(ex) - 0.05;
      for (let z = zB + 0.1; z < zF; z += 0.2) b.add(G.geo.cone(5), G.M(sx * (ex + 0.02), eaveY - 0.12, z, Math.PI, 0, 0, 0.11, 0.38, 0.11), C.THATCH[2], 0.1);
    }
    b.add(G.geo.box(), G.M(0, ridgeY + 0.1, zc, 0, 0, Math.PI / 4, 0.5, 0.5, depth + 0.12), C.THATCH[1], 0.06);
    b.add(G.geo.cyl(1, 1, 6), G.M(0, ridgeY + 0.48, zc, Math.PI / 2, 0, 0, 0.1, depth + 0.5, 0.1), C.BAMBOO_D, 0.04);
    for (const z of [zF + 0.15, zB - 0.15]) {
      for (const sx of [1, -1]) b.add(G.geo.cyl(1, 1, 5), G.MB(V(sx * 0.55, ridgeY - 0.05, z), V(-sx * 0.35, ridgeY + 0.95, z), 0.06), C.BAMBOO_D, 0.04);
    }
    for (const z of [zf, zb]) {
      for (let x = -half + 0.12; x < half - 0.05; x += 0.19) {
        const top = ridgeY - Math.abs(x) * k;
        if (top - WH > 0.06) b.add(G.geo.cyl(1, 1, 6, true), G.M(x, (WH + top) / 2, z, 0, 0, 0, 0.1, top - WH, 0.1), C.BAMBOO, 0.06);
      }
      // woven mat behind the gable poles
      const zi = z + (z === zf ? -0.08 : 0.08), A = G.V(-half, WH, zi), B = G.V(half, WH, zi), Cc = G.V(0, ridgeY, zi);
      b.triC(A, B, Cc, 0x8f7038, 0.02);
      b.triC(A, Cc, B, 0x8f7038, 0.02);
    }
  }

  function crate(b, x, z, y0, s) {
    s = s || 0.62;
    y0 = y0 || 0;
    b.add(G.geo.box(), G.M(x, y0 + s / 2, z, 0, 0.1, 0, s, s, s), C.WOOD_L, 0.05);
    for (const yy of [0.15, 0.85]) b.add(G.geo.box(), G.M(x, y0 + s * yy, z, 0, 0.1, 0, s + 0.04, 0.07, s + 0.04), C.WOOD_D, 0.04);
  }
  function barrel(b, x, z) {
    b.add(G.geo.cyl(0.88, 0.88, 9), G.M(x, 0.4, z, 0, 0, 0, 0.34, 0.8, 0.34), C.WOOD, 0.05);
    b.add(G.geo.cyl(1, 1, 9), G.M(x, 0.4, z, 0, 0, 0, 0.345, 0.3, 0.345), C.WOOD_L, 0.05);
    for (const y of [0.12, 0.68]) b.add(G.geo.cyl(1, 1, 9), G.M(x, y, z, 0, 0, 0, 0.33, 0.06, 0.33), 0x55504a, 0.03);
  }
  function pottedFern(b, x, z) {
    b.add(G.geo.cyl(1, 0.78, 8), G.M(x, 0.18, z, 0, 0, 0, 0.22, 0.36, 0.22), 0xc8643c, 0.04);
    b.add(G.geo.cyl(1, 1, 8), G.M(x, 0.35, z, 0, 0, 0, 0.19, 0.03, 0.19), 0x4a3424, 0.03);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, p = -0.5;
      b.add(G.geo.oct(), G.M(x + Math.sin(a) * 0.22, 0.6, z + Math.cos(a) * 0.22, p, a, 0, 0.09, 0.02, 0.3), 0x4f9a3a, 0.08);
    }
  }
  function lantern(b, glow, x, y, z) {
    b.add(G.geo.cyl(1, 1, 4), G.M(x, y + 0.45, z, 0, 0, 0, 0.015, 0.6, 0.015), C.ROPE, 0.03);
    b.add(G.geo.cone(4), G.M(x, y + 0.2, z, 0, Math.PI / 4, 0, 0.2, 0.14, 0.2), 0x3a2c22, 0.03);
    b.add(G.geo.box(), G.M(x, y - 0.16, z, 0, 0, 0, 0.24, 0.04, 0.24), 0x3a2c22, 0.03);
    for (const d of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.add(G.geo.box(), G.M(x + d[0] * 0.1, y, z + d[1] * 0.1, 0, 0, 0, 0.03, 0.32, 0.03), 0x3a2c22, 0.03);
    glow.add(G.geo.box(), G.M(x, y, z, 0, 0, 0, 0.17, 0.28, 0.17), 0xffd36b, 0);
  }

  function props(b) {
    const H = D.HUT;
    // inside the hut: rug, crate, barrel, treasure chest (the bed is built in bedroom())
    b.add(G.geo.box(), G.M(-0.25, 0.012, -2.6, 0, 0, 0, 2.2, 0.025, 1.6), 0xe0b040, 0.02);
    b.add(G.geo.box(), G.M(-0.25, 0.03, -2.6, 0, 0, 0, 1.9, 0.025, 1.3), 0xc0443a, 0.03);
    crate(b, -1.75, -1.35);
    barrel(b, 1.75, -1.35);
    b.add(G.geo.box(), G.M(-1.55, 0.23, -4.12, 0, 0, 0, 0.95, 0.45, 0.55), 0x8a5a2b, 0.04);
    b.add(G.geo.box(), G.M(-1.55, 0.54, -4.12, 0, 0, 0, 0.98, 0.2, 0.58), 0x74461f, 0.04);
    for (const dx of [-0.32, 0.32]) b.add(G.geo.box(), G.M(-1.55 + dx, 0.38, -4.12, 0, 0, 0, 0.07, 0.68, 0.6), 0xe2b23a, 0.03);
    b.add(G.geo.box(), G.M(-1.55, 0.42, -3.82, 0, 0, 0, 0.14, 0.16, 0.05), 0xf2c94a, 0.02);
    // on the terrace: bench, crates, barrels, plants, window boxes
    b.add(G.geo.box(), G.M(-3.72, 0.46, 1.6, 0, 0, 0, 0.5, 0.08, 2.6), C.WOOD_L, 0.04);
    for (const z of [0.45, 2.75]) for (const dx of [-0.17, 0.17]) b.add(G.geo.box(), G.M(-3.72 + dx, 0.21, z, 0, 0, 0, 0.08, 0.42, 0.08), C.WOOD_D, 0.04);
    crate(b, 3.55, 1.05);
    crate(b, 3.55, 0.3);
    crate(b, 3.55, 0.68, 0.62, 0.5);
    barrel(b, 3.6, 2.45);
    barrel(b, 3.62, 3.1);
    pottedFern(b, 1.05, H.zMax + 0.4);
    pottedFern(b, -1.05, H.zMax + 0.4);
    const fl = [0xff5a5a, 0xffd93b, 0xff7eb6];
    for (const sx of [1, -1]) {
      b.add(G.geo.box(), G.M(sx * 1.5, 0.86, H.zMax + 0.17, 0, 0, 0, 0.95, 0.18, 0.24), C.WOOD, 0.04);
      for (let i = 0; i < 5; i++) b.add(G.geo.oct(), G.M(sx * 1.5 - 0.36 + i * 0.18, 1.02, H.zMax + 0.17, 0, i, 0, 0.09, 0.07, 0.09), fl[i % 3], 0.05);
    }
  }

  // a flat 5-pointed star facing +Z (painted on the headboard)
  function flatStar(b, x, y, z, r, color) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      pts.push(V(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z));
    }
    const c = V(x, y, z);
    for (let i = 0; i < 10; i++) b.triC(c, pts[i], pts[(i + 1) % 10], color, 0.02);
  }

  // the kid's bed with patchwork blanket, pillow, teddy bear and a nightstand with a candle
  function bedroom(b, glow) {
    const B = D.BED, cx = (B.xMin + B.xMax) / 2, cz = (B.zMin + B.zMax) / 2, w = B.xMax - B.xMin, l = B.zMax - B.zMin;
    for (const x of [B.xMin + 0.06, B.xMax - 0.06]) for (const z of [B.zMin + 0.06, B.zMax - 0.06]) {
      b.add(G.geo.box(), G.M(x, 0.09, z, 0, 0, 0, 0.1, 0.18, 0.1), C.WOOD_D, 0.04);
    }
    b.add(G.geo.box(), G.M(cx, 0.25, cz, 0, 0, 0, w, 0.14, l), C.WOOD, 0.04);
    b.add(G.geo.box(), G.M(cx, 0.4, cz, 0, 0, 0, w - 0.08, 0.16, l - 0.08), 0xf3ead6, 0.02);
    const patches = [0xe85d4a, 0x4aa3c8, 0xf2c94a, 0x6fb04a, 0xb07cff, 0xff8a3d];
    const bz0 = B.zMin + l * 0.36, bz1 = B.zMax + 0.02, nx = 3, nz = 4, pw = (w + 0.06) / nx, pl = (bz1 - bz0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      b.add(G.geo.box(), G.M(B.xMin - 0.03 + (i + 0.5) * pw, 0.51, bz0 + (j + 0.5) * pl, 0, 0, 0, pw, 0.07, pl), patches[(i + j * 2) % patches.length], 0.03);
    }
    b.add(G.geo.box(), G.M(cx, 0.52, bz0 - 0.06, 0, 0, 0, w + 0.06, 0.08, 0.14), 0xffffff, 0.02);
    b.add(G.geo.box(), G.M(B.xMin - 0.025, 0.4, (bz0 + bz1) / 2, 0, 0, 0, 0.04, 0.22, bz1 - bz0), patches[0], 0.03);
    b.add(G.geo.box(), G.M(B.xMax + 0.025, 0.4, (bz0 + bz1) / 2, 0, 0, 0, 0.04, 0.22, bz1 - bz0), patches[1], 0.03);
    b.add(G.geo.sph(8, 5), G.M(cx, 0.55, B.zMin + 0.32, 0, 0, 0, w * 0.4, 0.09, 0.2), 0xffffff, 0.02);
    // headboard with a painted star, lower footboard, posts with knobs
    b.add(G.geo.box(), G.M(cx, 0.55, B.zMin + 0.03, 0, 0, 0, w + 0.08, 0.8, 0.07), C.WOOD_L, 0.04);
    flatStar(b, cx, 0.68, B.zMin + 0.07, 0.17, 0xf2c94a);
    b.add(G.geo.box(), G.M(cx, 0.4, B.zMax - 0.03, 0, 0, 0, w + 0.08, 0.5, 0.07), C.WOOD_L, 0.04);
    for (const x of [B.xMin - 0.02, B.xMax + 0.02]) {
      b.add(G.geo.cyl(1, 1, 6), G.M(x, 0.5, B.zMin + 0.03, 0, 0, 0, 0.05, 1.0, 0.05), C.WOOD_D, 0.04);
      b.add(G.geo.sph(6, 4), G.M(x, 1.03, B.zMin + 0.03, 0, 0, 0, 0.07, 0.07, 0.07), C.WOOD_D, 0.03);
      b.add(G.geo.cyl(1, 1, 6), G.M(x, 0.35, B.zMax - 0.03, 0, 0, 0, 0.05, 0.7, 0.05), C.WOOD_D, 0.04);
      b.add(G.geo.sph(6, 4), G.M(x, 0.73, B.zMax - 0.03, 0, 0, 0, 0.07, 0.07, 0.07), C.WOOD_D, 0.03);
    }
    // teddy bear sitting at the foot end, looking into the room
    const tx = B.xMin + 0.32, tz = B.zMax - 0.4, ty = 0.55, fur = 0xa0703c, light = 0xe0c090;
    b.add(G.geo.sph(8, 6), G.M(tx, ty + 0.13, tz, 0, 0, 0, 0.13, 0.15, 0.12), fur, 0.03);
    b.add(G.geo.sph(8, 6), G.M(tx - 0.02, ty + 0.36, tz, 0, 0, 0, 0.11, 0.1, 0.1), fur, 0.03);
    b.add(G.geo.sph(6, 4), G.M(tx - 0.11, ty + 0.34, tz, 0, 0, 0, 0.045, 0.035, 0.045), light, 0.02);
    b.add(G.geo.sph(6, 4), G.M(tx - 0.155, ty + 0.35, tz, 0, 0, 0, 0.018, 0.018, 0.018), 0x2a1a10, 0.02);
    b.add(G.geo.sph(6, 4), G.M(tx - 0.1, ty + 0.14, tz, 0, 0, 0, 0.03, 0.08, 0.08), light, 0.02);
    for (const s of [-1, 1]) {
      b.add(G.geo.sph(6, 4), G.M(tx - 0.01, ty + 0.45, tz + s * 0.08, 0, 0, 0, 0.04, 0.04, 0.03), fur, 0.03);
      b.add(G.geo.sph(5, 4), G.M(tx - 0.09, ty + 0.39, tz + s * 0.045, 0, 0, 0, 0.016, 0.016, 0.016), 0x1a1a1a, 0.02);
      b.add(G.geo.sph(6, 4), G.M(tx - 0.02, ty + 0.17, tz + s * 0.14, 0, 0, 0, 0.045, 0.1, 0.045), fur, 0.03);
      b.add(G.geo.sph(6, 4), G.M(tx - 0.1, ty + 0.03, tz + s * 0.07, 0, 0, 0, 0.09, 0.045, 0.05), fur, 0.03);
    }
    // nightstand with a drawer and a candle
    const N = D.NIGHTSTAND;
    b.add(G.geo.box(), G.M(N.x, 0.24, N.z, 0, 0, 0, 0.38, 0.48, 0.36), C.WOOD, 0.04);
    b.add(G.geo.box(), G.M(N.x, 0.49, N.z, 0, 0, 0, 0.42, 0.04, 0.4), C.WOOD_L, 0.04);
    b.add(G.geo.box(), G.M(N.x, 0.3, N.z + 0.181, 0, 0, 0, 0.26, 0.14, 0.01), C.WOOD_D, 0.03);
    b.add(G.geo.sph(5, 4), G.M(N.x, 0.3, N.z + 0.195, 0, 0, 0, 0.022, 0.022, 0.022), 0xe2b23a, 0.02);
    b.add(G.geo.cyl(1, 1, 8), G.M(N.x, 0.525, N.z, 0, 0, 0, 0.07, 0.03, 0.07), C.METAL, 0.03);
    b.add(G.geo.cyl(1, 1, 7), G.M(N.x, 0.61, N.z, 0, 0, 0, 0.03, 0.14, 0.03), 0xf6efd8, 0.02);
    glow.add(G.geo.oct(), G.M(N.x, 0.715, N.z, 0, 0, 0, 0.025, 0.05, 0.025), 0xffc04a, 0);
  }

  function helm(dino) {
    const g = new THREE.Group();
    g.position.set(D.HELM.x, 0, D.HELM.z);
    dino.deck.add(g);
    const b = new G.Builder(150);
    b.add(G.geo.cyl(1, 1, 10), G.M(0, 0.05, 0, 0, 0, 0, 0.38, 0.1, 0.38), C.WOOD_D, 0.04);
    b.add(G.geo.torus(0.12, 4, 16), G.M(0, 0.1, 0, Math.PI / 2, 0, 0, 0.38, 0.38, 0.38), C.METAL, 0.03);
    b.add(G.geo.cyl(0.85, 1, 8), G.M(0, 0.46, 0, 0, 0, 0, 0.12, 0.74, 0.12), C.WOOD, 0.04);
    for (const y of [0.3, 0.66]) b.add(G.geo.cyl(1, 1, 8), G.M(0, y, 0, 0, 0, 0, 0.14, 0.07, 0.14), C.ROPE, 0.04);
    b.add(G.geo.box(), G.M(0, 0.86, 0, 0, 0, 0, 0.22, 0.2, 0.46), C.WOOD_D, 0.04);
    b.add(G.geo.cyl(1, 1, 8), G.M(0, 0.86, 0.2, 0, 0, Math.PI / 2, 0.11, 0.48, 0.11), C.WOOD_L, 0.04);
    for (const x of [-0.15, 0, 0.15]) b.add(G.geo.cyl(1, 1, 8), G.M(x, 0.86, 0.2, 0, 0, Math.PI / 2, 0.125, 0.05, 0.125), C.ROPE, 0.04);
    b.add(G.geo.box(), G.M(0.2, 0.55, 0, 0, 0, 0, 0.05, 0.15, 0.4), C.WOOD_D, 0.04);
    g.add(b.mesh());

    // ship's wheel, low enough that the kid can look over it
    const wheel = new THREE.Group();
    wheel.position.set(0, 0.87, -0.22);
    g.add(wheel);
    const wb = new G.Builder(151);
    wb.add(G.geo.torus(0.12, 5, 20), G.M(0, 0, 0, 0, 0, 0, 0.34, 0.34, 0.34), 0x8a5a30, 0.05);
    wb.add(G.geo.torus(0.16, 4, 12), G.M(0, 0, 0, 0, 0, 0, 0.15, 0.15, 0.15), 0x8a5a30, 0.05);
    wb.add(G.geo.cyl(1, 1, 8), G.M(0, 0, 0.03, Math.PI / 2, 0, 0, 0.07, 0.2, 0.07), C.METAL, 0.04);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
      wb.add(G.geo.cyl(1, 1, 5), G.MB(G.V(dx * 0.06, dy * 0.06, 0), G.V(dx * 0.37, dy * 0.37, 0), 0.022), 0xa06c3c, 0.04);
      wb.add(G.geo.cyl(0.75, 1, 6), G.MB(G.V(dx * 0.36, dy * 0.36, 0), G.V(dx * 0.53, dy * 0.53, 0), 0.034), 0xb98049, 0.04);
      wb.add(G.geo.sph(6, 4), G.M(dx * 0.54, dy * 0.54, 0, 0, 0, 0, 0.04, 0.04, 0.04), 0xc58a52, 0.03);
    }
    wheel.add(wb.mesh());
    dino.wheel = wheel;
    const hb = new G.Builder(152);
    for (const a of [Math.PI * 0.78, Math.PI * 0.22]) hb.add(G.geo.box(), G.M(Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.06, 0, 0, a, 0.1, 0.09, 0.08), C.SKIN_KID, 0.03);
    dino.hands = hb.mesh(G.mat.vc, false, false);
    dino.hands.visible = false;
    wheel.add(dino.hands);
    const lever = new THREE.Group();
    lever.position.set(0.24, 0.55, 0);
    g.add(lever);
    const lb = new G.Builder(153);
    lb.add(G.geo.cyl(1, 1, 5), G.M(0, 0.2, 0, 0, 0, 0, 0.022, 0.4, 0.022), C.METAL, 0.03);
    lb.add(G.geo.sph(8, 6), G.M(0, 0.42, 0, 0, 0, 0, 0.06, 0.06, 0.06), 0xe0453a, 0.03);
    lever.add(lb.mesh());
    dino.lever = lever;
  }

  function scope(dino) {
    const g = new THREE.Group();
    g.position.set(D.SCOPE.x, 0, D.SCOPE.z);
    dino.deck.add(g);
    const b = new G.Builder(160);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      b.add(G.geo.cyl(1, 1, 5), G.MB(V(0, 1.1, 0), V(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), 0.03), C.WOOD_D, 0.04);
    }
    b.add(G.geo.cyl(1, 1, 8), G.M(0, 1.1, 0, 0, 0, 0, 0.07, 0.08, 0.07), C.METAL, 0.03);
    g.add(b.mesh());
    const pivot = new THREE.Group();
    pivot.position.y = 1.16;
    pivot.rotation.order = 'YXZ';
    g.add(pivot);
    const tilt = new THREE.Group();
    pivot.add(tilt);
    const tb = new G.Builder(161);
    tb.add(G.geo.cyl(0.1, 0.075, 10), G.M(0, 0, 0.05, Math.PI / 2, 0, 0, 1, 1.0, 1), 0xc8a046, 0.04);
    for (const z of [-0.38, 0.1, 0.52]) tb.add(G.geo.cyl(1, 1, 10), G.M(0, 0, z, Math.PI / 2, 0, 0, 0.1 + z * 0.03, 0.05, 0.1 + z * 0.03), 0x6e5a2a, 0.03);
    tb.add(G.geo.cyl(1, 1, 8), G.M(0, 0, -0.5, Math.PI / 2, 0, 0, 0.04, 0.12, 0.04), 0x333333, 0.03);
    tb.add(G.geo.cyl(1, 1, 10), G.M(0, 0, 0.56, Math.PI / 2, 0, 0, 0.085, 0.02, 0.085), 0x7fc7ff, 0.02);
    tilt.add(tb.mesh());
    tilt.rotation.x = -0.08;
    dino.scope = { pivot, tilt };
  }

  D.buildPlatform = function (dino) {
    dino.deck = new THREE.Group();
    dino.deck.position.set(0, D.DECK_Y, 0);
    dino.body.add(dino.deck);
    const b = new G.Builder(101), glow = new G.Builder(102);
    deck(b);
    supports(b);
    railing(b);
    hut(b);
    props(b);
    const H = D.HUT;
    lantern(b, glow, 2.55, 2.02, H.zMax + 0.45);
    lantern(b, glow, -2.55, 2.02, H.zMax + 0.45);
    lantern(b, glow, 0, 2.15, (H.zMax + H.zMin) / 2);
    bedroom(b, glow);
    // warm lantern light for the night (the day/night cycle turns it up at dusk)
    const lampOut = new THREE.PointLight(0xffb45e, 0, 16, 1.4);
    lampOut.position.set(0, 2.25, H.zMax + 0.8);
    const lampIn = new THREE.PointLight(0xffb867, 0, 7.5, 1.2);
    lampIn.position.set(0, 1.85, (H.zMax + H.zMin) / 2);
    dino.deck.add(lampOut, lampIn);
    dino.lamps = [{ light: lampOut, max: 1.25 }, { light: lampIn, max: 1.0 }];
    const fy = H.wallH + H.ridge + 0.4, fz = H.zMin - 0.5;
    b.add(G.geo.cyl(1, 1, 5), G.M(0, fy + 0.8, fz, 0, 0, 0, 0.04, 1.6, 0.04), C.WOOD_D, 0.03);
    dino.deck.add(b.mesh());
    dino.deck.add(glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false, false));
    const fb = new G.Builder(9);
    fb.triC(V(0, 0, 0), V(0, -0.55, 0), V(0, -0.27, -1.15), 0xe8453c, 0);
    const flag = new THREE.Mesh(fb.build(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    dino.flag = new THREE.Group();
    dino.flag.position.set(0, fy + 1.58, fz);
    dino.flag.add(flag);
    dino.deck.add(dino.flag);
    helm(dino);
    scope(dino);
    ladder(dino);
  };
})();
