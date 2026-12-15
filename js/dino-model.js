/* Argentino – Dino Ride · dino creature model (body, harness, neck, head, tail, legs) */
(function () {
  'use strict';
  const G = window.G;
  const V = G.V;

  const D = (G.DINO = {
    DECK_Y: 10.8, // top of the terrace planks (body space)
    DECK: { xMin: -4.2, xMax: 4.2, zMin: -5.8, zMax: 5.6 },
    HUT: { xMin: -2.3, xMax: 2.3, zMin: -4.6, zMax: -0.8, wallH: 2.5, door: 0.62, doorH: 2.15, ridge: 1.45 },
    HELM: { x: 2.2, z: 4.55, standZ: 3.5 }, // front-left corner, like the steering post in the concept art
    SCOPE: { x: -3.2, z: 4.85, standX: -3.2, standZ: 4.05 },
    // kid's bed along the right wall of the hut (head at the back); lookYaw: view from the pillow towards the door
    BED: { xMin: 1.12, xMax: 2.12, zMin: -4.45, zMax: -2.55, top: 0.5, pillowZ: -4.05, standX: 0.6, standZ: -3.35, lookYaw: 2.72 },
    NIGHTSTAND: { x: 0.85, z: -4.25 },
    // rope ladder on the right side, beside the hut: anchor at the deck edge, standX = where you stand on the deck
    LADDER: { x: -4.28, z: -3.4, standX: -3.65, w: 0.36, rung: 0.3, maxRungs: 46 },
    CY: 6.6,
    NECK_N: 8, NECK_SEG: 1.45,
    TAIL_N: 9, TAIL_SEG: 1.55,
    FOOT_H: 0.4,
  });

  D.COL = {
    BAMBOO: 0xc8a258, BAMBOO_D: 0xa98444, BAMBOO_L: 0xdcbb6c, WOOD: 0x93633a, WOOD_D: 0x6e4626, WOOD_L: 0xab7a48,
    ROPE: 0x6a4a2a, LEATHER: 0x7a4724, LEATHER_D: 0x5a3218, METAL: 0x8a8d90, THATCH: [0xd8ac52, 0xc89a44, 0xb98b3a],
    SKIN_KID: 0xf1c27d,
  };

  D.PALETTES = {
    player: { top: 0x80878e, mid: 0xa59a88, belly: 0xd2b58e, leg: 0x938a7d, foot: 0x7a7268, nail: 0xeee2c6 },
    mama: { top: 0x6b7a5b, mid: 0x939070, belly: 0xcab78e, leg: 0x7d7c63, foot: 0x67664f, nail: 0xe9dcc0 },
    baby: { top: 0x8ea47a, mid: 0xb4b38c, belly: 0xe3d3a6, leg: 0x9c9d7e, foot: 0x86876b, nail: 0xf3ead2 },
  };

  // the body is a union of ellipsoids; straps and saddle are draped onto it analytically
  const ELL = (D.ELL = [
    { c: V(0, 6.7, -0.3), r: V(3.3, 3.0, 6.6) }, // torso
    { c: V(0, 6.25, 3.0), r: V(3.05, 2.65, 2.7) }, // chest / shoulders
    { c: V(0, 6.2, -3.9), r: V(3.2, 2.6, 3.0) }, // hips
    { c: V(0, 7.4, 5.8), r: V(2.2, 2.2, 2.2) }, // neck base
    { c: V(0, 7.05, -6.5), r: V(2.0, 1.95, 2.0) }, // tail base
  ]);

  D.skinColor = function (pal, t) {
    if (t > 0.1) return G.mix(pal.mid, pal.top, G.smoothstep(0.1, 0.75, t));
    return G.mix(pal.belly, pal.mid, G.smoothstep(-0.8, 0.1, t));
  };

  // distance from the body axis point (0, cy, z) to the body surface in direction angle a (0 = +X, PI/2 = up)
  D.surfaceDist = function (cy, z, a) {
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = 0;
    for (const e of ELL) {
      const kz = (z - e.c.z) / e.r.z, rest = 1 - kz * kz;
      if (rest <= 0) continue;
      const A = (dx / e.r.x) ** 2 + (dy / e.r.y) ** 2;
      const ox = -e.c.x / e.r.x, oy = (cy - e.c.y) / e.r.y;
      const B = 2 * ((ox * dx) / e.r.x + (oy * dy) / e.r.y);
      const C = ox * ox + oy * oy - rest;
      const disc = B * B - 4 * A * C;
      if (disc < 0) continue;
      const t = (-B + Math.sqrt(disc)) / (2 * A);
      if (t > best) best = t;
    }
    return best;
  };
  D.topY = function (x, z) {
    let best = -Infinity;
    for (const e of ELL) {
      const kx = (x - e.c.x) / e.r.x, kz = (z - e.c.z) / e.r.z, q = 1 - kx * kx - kz * kz;
      if (q > 0) best = Math.max(best, e.c.y + e.r.y * Math.sqrt(q));
    }
    return best;
  };
  // a sheet lying on the body surface (saddle, straps) between z0..z1 and angles a0..a1
  D.drape = function (b, z0, z1, a0, a1, nz, na, off, colFn, jitter) {
    const P = [];
    for (let j = 0; j <= nz; j++) {
      const z = z0 + ((z1 - z0) * j) / nz, row = [];
      for (let i = 0; i <= na; i++) {
        const a = a0 + ((a1 - a0) * i) / na, d = D.surfaceDist(D.CY, z, a) + off;
        row.push(V(Math.cos(a) * d, D.CY + Math.sin(a) * d, z));
      }
      P.push(row);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < na; i++) b.quadC(P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i], colFn(i, j), jitter);
  };

  D.buildBody = function (dino) {
    const pal = dino.pal, L = D.COL;
    const b = new G.Builder(41);
    const sk = (x, y) => D.skinColor(pal, (y - 6.7) / 3.0);
    for (const e of ELL) b.add(G.geo.sph(14, 10), G.M(e.c.x, e.c.y, e.c.z, 0, 0, 0, e.r.x, e.r.y, e.r.z), sk, 0.05);
    if (!dino.hasPlatform) {
      for (let k = 0; k < 9; k++) {
        const z = -5 + k * 1.2;
        b.add(G.geo.cone(4), G.M(0, D.topY(0, z) + 0.05, z, 0, 0.78, 0, 0.35, 0.45, 0.35), pal.top, 0.06);
      }
    } else {
      D.drape(b, -4.4, 4.0, 0.42, Math.PI - 0.42, 10, 12, 0.09, (i, j) => (i === 0 || i === 11 || j === 0 || j === 9 ? L.LEATHER_D : L.LEATHER), 0.05);
      for (const z of [5.0, -0.6, -5.5]) {
        D.drape(b, z - 0.2, z + 0.2, 0, Math.PI * 2, 1, 28, 0.15, () => 0x5e3519, 0.04);
        for (const a of [0.05, Math.PI - 0.05]) {
          const d = D.surfaceDist(D.CY, z, a) + 0.22;
          b.add(G.geo.box(), G.M(Math.cos(a) * d, D.CY + Math.sin(a) * d, z, 0, 0, a, 0.12, 0.42, 0.5), L.METAL, 0.04);
        }
      }
      for (const sx of [1, -1]) {
        const pts = [];
        for (let k = 0; k <= 5; k++) {
          const z = -4.3 + k * 1.64, x = sx * 1.85;
          pts.push(V(x, D.topY(x, z) + 0.2, z));
        }
        for (let k = 0; k < 5; k++) b.add(G.geo.cyl(1, 1, 6), G.MB(pts[k], pts[k + 1], 0.17), L.BAMBOO_D, 0.05);
      }
    }
    dino.body.add(b.mesh());
  };

  function tubeSeg(b, r0, r1, len, pal) {
    const col = (x, y) => D.skinColor(pal, (y / r0) * 0.85);
    b.add(G.geo.cyl(+r1.toFixed(2), +r0.toFixed(2), 9), G.M(0, 0, len * 0.5, Math.PI / 2, 0, 0, 1, len * 1.14, 1), col, 0.05);
    b.add(G.geo.sph(9, 7), G.M(0, 0, 0, 0, 0, 0, r0, r0, r0), col, 0.05);
  }

  D.NECK_W = (function () {
    const w = [];
    let s = 0;
    for (let i = 0; i < 8; i++) { w.push(0.6 + i * 0.1); s += 0.6 + i * 0.1; }
    return w.map((x) => x / s);
  })();

  D.buildNeckAndHead = function (dino) {
    const pal = dino.pal, N = D.NECK_N, seg = D.NECK_SEG;
    const radii = [];
    for (let i = 0; i <= N; i++) radii.push(G.lerp(1.8, 0.6, Math.pow(i / N, 0.8)));
    dino.neck = [];
    let parent = dino.body;
    for (let i = 0; i < N; i++) {
      const j = new THREE.Group();
      j.rotation.order = 'YXZ';
      if (i === 0) j.position.set(0, 7.6, 6.2);
      else j.position.set(0, 0, seg);
      j.userData.base = i === 0 ? -0.68 : 0.04; // first joint points ~39° up, then curves slowly forward
      j.rotation.x = j.userData.base;
      const b = new G.Builder(60 + i);
      tubeSeg(b, radii[i], radii[i + 1], seg, pal);
      j.add(b.mesh());
      parent.add(j);
      parent = j;
      dino.neck.push(j);
    }
    const h = (dino.head = new THREE.Group());
    h.rotation.order = 'YXZ';
    h.position.set(0, 0, seg);
    h.userData.base = 0.42;
    h.rotation.x = 0.42;
    parent.add(h);
    buildHead(dino, h);
  };

  function buildHead(dino, h) {
    const pal = dino.pal, L = D.COL;
    const b = new G.Builder(70);
    const sk = (x, y) => D.skinColor(pal, y / 0.7);
    b.add(G.geo.sph(10, 8), G.M(0, 0.18, 0.3, 0, 0, 0, 0.74, 0.66, 0.9), sk, 0.04);
    b.add(G.geo.sph(10, 8), G.M(0, 0.02, 1.15, 0.08, 0, 0, 0.6, 0.47, 0.95), sk, 0.04);
    b.add(G.geo.sph(8, 6), G.M(0, 0.46, 0.45, 0, 0, 0, 0.5, 0.26, 0.55), pal.top, 0.04);
    for (const sx of [1, -1]) {
      b.add(G.geo.box(), G.M(sx * 0.52, 0.55, 0.62, 0, sx * 0.25, sx * -0.2, 0.34, 0.1, 0.22), pal.top, 0.04); // brow
      b.add(G.geo.sph(6, 4), G.M(sx * 0.17, 0.42, 1.45, 0, 0, 0, 0.08, 0.05, 0.1), 0x2a2622, 0.02); // nostril
      b.add(G.geo.box(), G.M(sx * 0.53, -0.14, 1.25, 0, sx * 0.08, 0, 0.04, 0.035, 0.9), 0x3a302a, 0.02); // mouth line
      b.add(G.geo.box(), G.M(sx * 0.62, -0.07, 0.74, 0, sx * 0.3, sx * 0.4, 0.04, 0.035, 0.24), 0x3a302a, 0.02); // smile corner
    }
    if (dino.hasPlatform) {
      b.add(G.geo.torus(0.1, 4, 14), G.M(0, 0.03, 1.2, 0, 0, 0, 0.64, 0.52, 1.6), L.LEATHER, 0.04); // noseband
      b.add(G.geo.torus(0.1, 4, 14), G.M(0, 0.18, 0.1, 0.2, 0, 0, 0.8, 0.72, 1.6), L.LEATHER, 0.04); // headband
      for (const sx of [1, -1]) {
        b.add(G.geo.cyl(1, 1, 4), G.MB(V(sx * 0.62, 0.02, 1.15), V(sx * 0.79, 0.15, 0.15), 0.05), L.LEATHER_D, 0.04);
        b.add(G.geo.torus(0.25, 4, 10), G.M(sx * 0.67, -0.04, 1.15, 0, Math.PI / 2, 0, 0.13, 0.13, 0.13), L.METAL, 0.03);
      }
    }
    h.add(b.mesh());
    dino.jaw = new THREE.Group();
    dino.jaw.position.set(0, -0.12, 0.45);
    h.add(dino.jaw);
    const jb = new G.Builder(71);
    jb.add(G.geo.sph(8, 6), G.M(0, -0.12, 0.62, 0, 0, 0, 0.52, 0.2, 0.82), pal.belly, 0.04);
    jb.add(G.geo.sph(8, 6), G.M(0, -0.02, 0.62, 0, 0, 0, 0.44, 0.06, 0.7), 0xc85a5a, 0.03);
    dino.jaw.add(jb.mesh());
    dino.eyes = [];
    for (const sx of [1, -1]) {
      const e = new THREE.Group();
      e.position.set(sx * 0.62, 0.36, 0.62);
      h.add(e);
      const eb = new G.Builder(72);
      eb.add(G.geo.sph(8, 6), G.M(0, 0, 0, 0, 0, 0, 0.17, 0.19, 0.17), 0x1d1a18, 0.02);
      eb.add(G.geo.sph(6, 4), G.M(sx * 0.08, 0.07, 0.09, 0, 0, 0, 0.055, 0.055, 0.055), 0xffffff, 0);
      e.add(eb.mesh(G.mat.vc, false, false));
      dino.eyes.push(e);
    }
    dino.ringL = new THREE.Object3D();
    dino.ringL.position.set(0.67, -0.04, 1.15);
    dino.ringR = new THREE.Object3D();
    dino.ringR.position.set(-0.67, -0.04, 1.15);
    h.add(dino.ringL, dino.ringR);
  }

  D.buildTail = function (dino) {
    const pal = dino.pal, N = D.TAIL_N, seg = D.TAIL_SEG;
    const radii = [];
    for (let i = 0; i <= N; i++) radii.push(G.lerp(1.75, 0.1, Math.pow(i / N, 0.9)));
    const pitches = [0.28, 0.05, 0.05, 0.04, 0.02, 0, -0.03, -0.05, -0.06];
    dino.tail = [];
    let parent = dino.body;
    for (let i = 0; i < N; i++) {
      const j = new THREE.Group();
      j.rotation.order = 'YXZ';
      if (i === 0) j.position.set(0, 7.15, -6.6);
      else j.position.set(0, 0, seg);
      j.userData.base = pitches[i];
      j.userData.yaw = i === 0 ? Math.PI : 0;
      j.rotation.set(j.userData.base, j.userData.yaw, 0);
      const b = new G.Builder(90 + i);
      tubeSeg(b, radii[i], radii[i + 1], seg, pal);
      if (i === N - 1) b.add(G.geo.cone(7), G.M(0, 0, seg * 1.3, Math.PI / 2, 0, 0, radii[N], seg * 0.6, radii[N]), pal.mid, 0.05);
      j.add(b.mesh());
      parent.add(j);
      parent = j;
      dino.tail.push(j);
    }
  };

  // four column legs; hind knees bend forward, front elbows backward (solved by 2-bone IK each frame)
  D.LEG_DEFS = [
    { x: 2.05, z: 3.6, y: 6.3, L1: 3.15, L2: 2.9, front: true, off: 0.25, rTop: 1.1 },
    { x: -2.05, z: 3.6, y: 6.3, L1: 3.15, L2: 2.9, front: true, off: 0.75, rTop: 1.1 },
    { x: 2.2, z: -4.2, y: 6.45, L1: 3.25, L2: 2.95, front: false, off: 0.0, rTop: 1.25 },
    { x: -2.2, z: -4.2, y: 6.45, L1: 3.25, L2: 2.95, front: false, off: 0.5, rTop: 1.25 },
  ];
  D.buildLegs = function (dino) {
    const pal = dino.pal;
    dino.legs = D.LEG_DEFS.map((d, i) => {
      const hip = new THREE.Group();
      hip.position.set(d.x, d.y, d.z);
      dino.root.add(hip);
      const upperCol = (x, y) => G.mix(pal.leg, pal.mid, G.smoothstep(-d.L1, 0.8, y));
      const b1 = new G.Builder(80 + i);
      b1.add(G.geo.cyl(d.rTop, 0.88, 9), G.M(0, (0.9 - d.L1) / 2, 0, 0, 0, 0, 1, d.L1 + 0.9, 1), upperCol, 0.05);
      b1.add(G.geo.sph(10, 8), G.M(0, -0.4, d.front ? -0.1 : 0.15, 0, 0, 0, d.rTop * 1.12, 1.6, d.rTop * 1.2), upperCol, 0.05);
      hip.add(b1.mesh());
      const knee = new THREE.Group();
      knee.position.y = -d.L1;
      hip.add(knee);
      const b2 = new G.Builder(85 + i);
      b2.add(G.geo.sph(8, 6), G.M(0, 0, 0, 0, 0, 0, 0.9, 0.9, 0.9), pal.leg, 0.05);
      b2.add(G.geo.cyl(0.86, 0.78, 9), G.M(0, -d.L2 / 2, 0, 0, 0, 0, 1, d.L2 + 0.1, 1), (x, y) => G.mix(pal.foot, pal.leg, G.smoothstep(-d.L2, 0, y)), 0.05);
      knee.add(b2.mesh());
      const foot = new THREE.Group();
      foot.position.y = -d.L2;
      knee.add(foot);
      const b3 = new G.Builder(90 + i);
      b3.add(G.geo.cyl(0.86, 1.0, 9), G.M(0, -D.FOOT_H / 2, 0.08, 0, 0, 0, 1, D.FOOT_H, 1.05), pal.foot, 0.05);
      for (const a of [-0.55, -0.18, 0.18, 0.55]) {
        b3.add(G.geo.sph(6, 4), G.M(Math.sin(a) * 0.92, -D.FOOT_H + 0.14, 0.08 + Math.cos(a) * 0.95, 0, a, 0, 0.2, 0.15, 0.17), pal.nail, 0.03);
      }
      foot.add(b3.mesh());
      return Object.assign({ hip, knee, foot, prevU: 0, gOff: 0 }, d);
    });
  };
})();
