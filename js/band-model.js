/* Argentino – Dino Ride · the hill band's models:
   Paula the Parasaurolophus (sits on her haunches and toots through her crest, which ends in a little trumpet bell)
   and Anton the Ankylosaurus (lies on his belly and drums with his tail club on a big rock and on a tree).
   Built at scale 1 facing +Z (local +X is the animal's left side), scaled in band.js. */
(function () {
  'use strict';
  const G = window.G;
  const V = G.V;
  const _c = new THREE.Color();
  const hex = (h) => _c.set(h); // colour functions for the Builder must return a THREE.Color

  const B = (G.BAND_MODEL = {
    PARA: { body: 0x56b49c, belly: 0xf3e7bd, stripe: 0x2f8272, crest: 0xff7a45, crest2: 0xffd23a, bell: 0xffc23a, bill: 0xf2c879, claw: 0xf4ecd8 },
    ANKY: { body: 0xc99b5d, belly: 0xf0dcae, plate: 0x8b6239, spike: 0xf4e6c4, club: 0x9c6f42, knob: 0xe8d2a0 },
    // Anton's tail: [yaw, pitch] for each of the three tail segments. yaw < 0 swings the club to his left side (the rock),
    // yaw > 0 to his right side (the tree); pitch > 0 lifts it.
    TAIL: {
      rest: [0, -0.03, 0, -0.05, 0, -0.06],
      rockWind: [-0.3, 0.42, -0.22, 0.34, -0.12, 0.28],
      rockHit: [-0.4, 0.14, -0.3, 0.06, -0.2, -0.02],
      treeWind: [0.06, 0.18, -0.14, 0.1, -0.28, 0.06],
      treeHit: [0.42, 0.14, 0.32, 0.06, 0.22, 0.0],
    },
  });

  // big friendly eyes: white, pupil, sparkle (sx: side), looking forward and a little outward
  function eye(b, sx, x, y, z, r) {
    b.add(G.geo.sph(8, 6), G.M(sx * x, y, z, 0, 0, 0, r, r * 1.05, r), 0xffffff, 0.01);
    b.add(G.geo.sph(8, 6), G.M(sx * (x + r * 0.5), y + r * 0.08, z + r * 0.45, 0, 0, 0, r * 0.52, r * 0.62, r * 0.55), 0x1e1a2a, 0.01);
    b.add(G.geo.sph(5, 4), G.M(sx * (x + r * 0.72), y + r * 0.32, z + r * 0.62, 0, 0, 0, r * 0.16, r * 0.16, r * 0.16), 0xffffff, 0);
  }

  // ---------- Paula the Parasaurolophus ----------
  B.buildPara = function () {
    const P = B.PARA;
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const col = (x, y, z) => hex(z < 0.25 && Math.sin(y * 9 + 0.6) > 0.55 ? P.stripe : P.body); // stripes across the back

    const b = new G.Builder(401);
    b.add(G.geo.sph(12, 9), G.M(0, 0.78, -0.08, 0, 0, 0, 0.64, 0.56, 0.74), col, 0.03); // haunches
    b.add(G.geo.sph(12, 9), G.M(0, 1.42, 0.22, 0.42, 0, 0, 0.56, 0.86, 0.6), col, 0.03); // torso, leaning forward
    b.add(G.geo.sph(10, 8), G.M(0, 1.3, 0.56, 0.42, 0, 0, 0.42, 0.7, 0.3), P.belly, 0.03); // belly
    for (const sx of [1, -1]) {
      b.add(G.geo.sph(10, 8), G.M(sx * 0.5, 0.6, 0.22, -0.2, 0, 0, 0.3, 0.36, 0.6), P.body, 0.03); // folded thigh
      b.add(G.geo.cyl(0.8, 1, 7), G.MB(V(sx * 0.56, 0.52, 0.7), V(sx * 0.6, 0.16, 0.3), 0.13), P.body, 0.03); // shin
      b.add(G.geo.sph(8, 6), G.M(sx * 0.62, 0.09, 0.62, 0, 0, 0, 0.17, 0.09, 0.38), P.body, 0.03); // foot
      for (let k = -1; k <= 1; k++) b.add(G.geo.cone(4), G.M(sx * 0.62 + k * 0.09, 0.07, 1.0, Math.PI / 2, 0, 0, 0.045, 0.12, 0.035), P.claw, 0.02);
    }
    body.add(b.mesh());

    // tail lies on the ground and curls to the side (two segments, so it can sway)
    const tailA = new THREE.Group();
    tailA.position.set(0, 0.62, -0.62);
    tailA.rotation.order = 'YXZ';
    body.add(tailA);
    const tcol = (x, y, z) => hex(y > -0.05 && Math.sin(z * 9) > 0.5 ? P.stripe : P.body);
    const ta = new G.Builder(402);
    ta.add(G.geo.cyl(0.7, 1, 8), G.MB(V(0, 0, 0), V(0.12, -0.34, -0.95), 0.3), tcol, 0.03);
    ta.add(G.geo.sph(8, 6), G.M(0.12, -0.34, -0.95, 0, 0, 0, 0.21, 0.21, 0.21), P.body, 0.03);
    tailA.add(ta.mesh());
    const tailB = new THREE.Group();
    tailB.position.set(0.12, -0.34, -0.95);
    tailB.rotation.order = 'YXZ';
    tailA.add(tailB);
    const tb = new G.Builder(403);
    tb.add(G.geo.cyl(0.45, 1, 7), G.MB(V(0, 0, 0), V(0.45, -0.17, -0.85), 0.21), tcol, 0.03);
    tb.add(G.geo.sph(6, 5), G.M(0.45, -0.17, -0.85, 0, 0, 0, 0.095, 0.095, 0.095), P.body, 0.03);
    tailB.add(tb.mesh());

    // little arms (they clap!)
    const arms = [];
    for (const sx of [1, -1]) {
      const arm = new THREE.Group();
      arm.position.set(sx * 0.4, 1.8, 0.55);
      arm.rotation.order = 'YXZ';
      body.add(arm);
      const ab = new G.Builder(404);
      const el = V(sx * 0.1, -0.3, 0.2), wr = V(sx * 0.02, -0.32, 0.5);
      ab.add(G.geo.cyl(0.85, 1, 6), G.MB(V(0, 0, 0), el, 0.085), P.body, 0.03);
      ab.add(G.geo.sph(6, 5), G.M(el.x, el.y, el.z, 0, 0, 0, 0.075, 0.075, 0.075), P.body, 0.03);
      ab.add(G.geo.cyl(0.85, 1, 6), G.MB(el, wr, 0.07), P.body, 0.03);
      ab.add(G.geo.sph(8, 6), G.M(sx * 0.01, -0.32, 0.56, 0, 0, 0, 0.09, 0.075, 0.1), P.body, 0.03); // hand
      for (let k = -1; k <= 1; k++) ab.add(G.geo.cone(4), G.M(sx * 0.01 + k * 0.05, -0.31, 0.66, Math.PI / 2 - 0.3, 0, 0, 0.025, 0.08, 0.02), P.claw, 0.02);
      arm.add(ab.mesh());
      arms.push(arm);
    }

    // neck, head, crest with the trumpet bell, throat pouch that puffs up when she toots
    const neck = new THREE.Group();
    neck.position.set(0, 1.98, 0.42);
    neck.rotation.order = 'YXZ';
    body.add(neck);
    const nb = new G.Builder(405);
    nb.add(G.geo.cyl(0.72, 1, 8), G.MB(V(0, -0.12, -0.06), V(0, 0.52, 0.3), 0.21), P.body, 0.03);
    nb.add(G.geo.cyl(0.72, 1, 7), G.MB(V(0, -0.12, 0.03), V(0, 0.46, 0.38), 0.15), P.belly, 0.03);
    neck.add(nb.mesh());

    const head = new THREE.Group();
    head.position.set(0, 0.58, 0.32);
    head.rotation.order = 'YXZ';
    neck.add(head);
    const hb = new G.Builder(406);
    hb.add(G.geo.sph(10, 8), G.M(0, 0.04, 0, 0, 0, 0, 0.22, 0.21, 0.25), P.body, 0.03); // cranium
    hb.add(G.geo.sph(10, 8), G.M(0, -0.04, 0.3, 0, 0, 0, 0.17, 0.12, 0.3), P.body, 0.03); // snout
    hb.add(G.geo.sph(10, 6), G.M(0, -0.085, 0.56, 0, 0, 0, 0.185, 0.06, 0.14), P.bill, 0.03); // duck bill
    for (const sx of [1, -1]) {
      hb.add(G.geo.box(), G.M(sx * 0.06, -0.035, 0.52, 0, 0, 0, 0.03, 0.012, 0.04), 0x5a3a22, 0.02); // nostril
      hb.add(G.geo.sph(6, 4), G.M(sx * 0.165, -0.045, 0.24, 0, 0, 0, 0.035, 0.028, 0.05), 0xff9aa8, 0.02); // cheek
      eye(hb, sx, 0.15, 0.1, 0.1, 0.075);
    }
    // the crest: a long tube curving back from the head, ending in a golden trumpet bell
    const C = [V(0, 0.15, 0.06), V(0, 0.34, -0.16), V(0, 0.5, -0.46), V(0, 0.6, -0.8), V(0, 0.62, -1.0)];
    for (let i = 0; i < 3; i++) {
      hb.add(G.geo.cyl(0.92, 1, 8), G.MB(C[i], C[i + 1], 0.095 - i * 0.006), i === 1 ? P.crest2 : P.crest, 0.03);
      hb.add(G.geo.sph(8, 6), G.M(C[i + 1].x, C[i + 1].y, C[i + 1].z, 0, 0, 0, 0.088 - i * 0.006, 0.088 - i * 0.006, 0.088 - i * 0.006), P.crest, 0.03);
    }
    const dir = C[4].clone().sub(C[3]).normalize(), bellEnd = C[4].clone().addScaledVector(dir, 0.12);
    hb.add(G.geo.cyl(1, 0.38, 10), G.MB(C[3], bellEnd, 0.2), P.bell, 0.02);
    hb.add(G.geo.cyl(1, 1, 10), G.MB(bellEnd.clone().addScaledVector(dir, -0.012), bellEnd.clone().addScaledVector(dir, 0.004), 0.165), 0x6a4410, 0.02);
    head.add(hb.mesh());
    const bell = new THREE.Object3D(); // where the notes come out
    bell.position.copy(bellEnd).addScaledVector(dir, 0.15);
    head.add(bell);
    const lb = new G.Builder(407);
    for (const sx of [1, -1]) lb.add(G.geo.sph(8, 6), G.M(sx * 0.152, 0.101, 0.102, 0, 0, 0, 0.079, 0.083, 0.079), P.body, 0.02);
    const lids = lb.mesh(G.mat.vc, false, false);
    lids.visible = false;
    head.add(lids);
    const throat = new THREE.Group();
    throat.position.set(0, -0.15, 0.14);
    head.add(throat);
    const thb = new G.Builder(408);
    thb.add(G.geo.sph(8, 6), G.M(0, 0, 0, 0, 0, 0, 0.13, 0.1, 0.15), P.belly, 0.03);
    throat.add(thb.mesh(G.mat.vc, false, false));

    return { root, body, neck, head, lids, throat, bell, arms, tail: [tailA, tailB] };
  };

  // ---------- Anton the Ankylosaurus ----------
  B.buildAnky = function () {
    const A = B.ANKY;
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const RX = 0.98, RY = 0.62, RZ = 1.42, CY = 0.56; // the armoured dome
    const surf = (phi, z, out) => { // point on the dome and its normal
      const k = Math.sqrt(Math.max(0, 1 - (z / RZ) * (z / RZ)));
      const p = V(RX * Math.sin(phi) * k, CY + RY * Math.cos(phi) * k, z);
      const n = V(p.x / (RX * RX), (p.y - CY) / (RY * RY), p.z / (RZ * RZ)).normalize();
      return out ? n : p;
    };

    const b = new G.Builder(411);
    b.add(G.geo.sph(14, 10), G.M(0, CY, 0, 0, 0, 0, RX, RY, RZ), (x, y) => hex(y < 0.32 ? A.belly : A.body), 0.03);
    b.add(G.geo.sph(12, 6), G.M(0, 0.26, 0, 0, 0, 0, RX * 1.05, 0.24, RZ * 1.04), A.belly, 0.03);
    // studs on the back, spikes along the sides, two big shoulder spikes
    for (const phi of [-0.92, -0.46, 0, 0.46, 0.92]) {
      for (let z = -1.08; z <= 1.1; z += 0.36) {
        const p = surf(phi, z), n = surf(phi, z, true);
        b.add(G.geo.cyl(0.62, 1, 6), G.MB(p.clone().addScaledVector(n, -0.03), p.clone().addScaledVector(n, 0.09), 0.12), A.plate, 0.05);
      }
    }
    for (const sx of [1, -1]) {
      for (let z = -1.0; z <= 0.85; z += 0.37) {
        const p = surf(sx * 1.3, z), n = surf(sx * 1.3, z, true);
        b.add(G.geo.cone(5), G.MB(p.clone().addScaledVector(n, -0.05), p.clone().addScaledVector(n, 0.27), 0.085), A.spike, 0.04);
      }
      const p = surf(sx * 0.95, 1.05), n = surf(sx * 0.95, 1.05, true).add(V(0, 0.1, 0.35)).normalize();
      b.add(G.geo.cone(5), G.MB(p.clone().addScaledVector(n, -0.05), p.clone().addScaledVector(n, 0.42), 0.12), A.spike, 0.04);
    }
    // legs folded at the sides (the front-left one is separate: it taps the beat)
    b.add(G.geo.cyl(0.8, 1, 7), G.MB(V(-0.66, 0.42, 0.95), V(-0.92, 0.1, 1.15), 0.17), A.body, 0.03);
    b.add(G.geo.sph(8, 6), G.M(-0.94, 0.07, 1.24, 0, 0, 0, 0.2, 0.08, 0.24), A.body, 0.03);
    for (const sx of [1, -1]) {
      b.add(G.geo.cyl(0.8, 1, 7), G.MB(V(sx * 0.72, 0.38, -0.85), V(sx * 0.98, 0.1, -0.7), 0.19), A.body, 0.03);
      b.add(G.geo.sph(8, 6), G.M(sx * 1.0, 0.07, -0.62, 0, 0, 0, 0.21, 0.08, 0.26), A.body, 0.03);
      for (let k = -1; k <= 1; k++) b.add(G.geo.sph(5, 4), G.M(sx * 1.0 + k * 0.08, 0.07, -0.38, 0, 0, 0, 0.045, 0.04, 0.05), A.spike, 0.02);
    }
    for (let k = -1; k <= 1; k++) b.add(G.geo.sph(5, 4), G.M(-0.94 + k * 0.08, 0.07, 1.47, 0, 0, 0, 0.045, 0.04, 0.05), A.spike, 0.02);
    body.add(b.mesh());

    const legFL = new THREE.Group();
    legFL.position.set(0.66, 0.42, 0.95);
    legFL.rotation.order = 'YXZ';
    body.add(legFL);
    const lfb = new G.Builder(412);
    lfb.add(G.geo.cyl(0.8, 1, 7), G.MB(V(0, 0, 0), V(0.26, -0.32, 0.2), 0.17), A.body, 0.03);
    lfb.add(G.geo.sph(8, 6), G.M(0.28, -0.35, 0.29, 0, 0, 0, 0.2, 0.08, 0.24), A.body, 0.03);
    for (let k = -1; k <= 1; k++) lfb.add(G.geo.sph(5, 4), G.M(0.28 + k * 0.08, -0.35, 0.52, 0, 0, 0, 0.045, 0.04, 0.05), A.spike, 0.02);
    legFL.add(lfb.mesh());

    // head: wide, with little horns, a beak and big friendly eyes
    const head = new THREE.Group();
    head.position.set(0, 0.48, 1.36);
    head.rotation.order = 'YXZ';
    body.add(head);
    const hb = new G.Builder(413);
    hb.add(G.geo.sph(10, 8), G.M(0, 0.04, 0.22, 0, 0, 0, 0.42, 0.3, 0.42), A.body, 0.03);
    hb.add(G.geo.sph(8, 6), G.M(0, -0.08, 0.58, 0, 0, 0, 0.25, 0.14, 0.17), A.belly, 0.03); // beak
    hb.add(G.geo.box(), G.M(0, -0.1, 0.71, 0, 0, 0, 0.3, 0.015, 0.04), 0x6a4426, 0.02); // smile
    for (const sx of [1, -1]) {
      hb.add(G.geo.cone(5), G.MB(V(sx * 0.3, 0.16, 0.05), V(sx * 0.52, 0.22, -0.2), 0.08), A.spike, 0.03); // back horns
      hb.add(G.geo.cone(5), G.MB(V(sx * 0.34, -0.06, 0.14), V(sx * 0.56, -0.13, -0.02), 0.07), A.spike, 0.03); // cheek horns
      hb.add(G.geo.cyl(0.62, 1, 6), G.MB(V(sx * 0.24, 0.24, 0.36), V(sx * 0.26, 0.31, 0.38), 0.07), A.plate, 0.03); // brow
      hb.add(G.geo.box(), G.M(sx * 0.08, -0.02, 0.69, 0, 0, 0, 0.035, 0.015, 0.03), 0x5a3a22, 0.02); // nostril
      hb.add(G.geo.sph(6, 4), G.M(sx * 0.3, -0.03, 0.47, 0, 0, 0, 0.05, 0.035, 0.05), 0xff9aa8, 0.02); // cheek
      eye(hb, sx, 0.27, 0.14, 0.4, 0.085);
    }
    head.add(hb.mesh());
    const lb = new G.Builder(414);
    for (const sx of [1, -1]) lb.add(G.geo.sph(8, 6), G.M(sx * 0.27, 0.141, 0.402, 0, 0, 0, 0.089, 0.093, 0.089), A.body, 0.02);
    const lids = lb.mesh(G.mat.vc, false, false);
    lids.visible = false;
    head.add(lids);

    // tail: three segments and the famous club
    const tail = [];
    const segs = [[0.9, 0.3, 0.72], [0.85, 0.22, 0.65], [0.72, 0.15, 0.68]];
    let parent = body, at = V(0, 0.5, -1.32);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.position.copy(at);
      g.rotation.order = 'YXZ';
      parent.add(g);
      const s = segs[i], tb = new G.Builder(415 + i);
      tb.add(G.geo.cyl(s[2], 1, 8), G.MB(V(0, 0, 0.08), V(0, 0, -s[0]), s[1]), (x, y) => hex(y < -s[1] * 0.45 ? A.belly : A.body), 0.03);
      if (i < 2) for (const sx of [1, -1]) {
        for (const f of [0.3, 0.68]) {
          const r = s[1] * (1 - f * (1 - s[2])), z = -s[0] * f;
          tb.add(G.geo.cone(5), G.MB(V(sx * r * 0.8, 0.02, z), V(sx * (r + 0.2 - i * 0.05), 0.05, z - 0.08), 0.07 - i * 0.015), A.spike, 0.04);
        }
        tb.add(G.geo.cyl(0.62, 1, 6), G.MB(V(0, s[1] * 0.8, -s[0] * 0.5), V(0, s[1] + 0.06, -s[0] * 0.5), 0.09 - i * 0.02), A.plate, 0.04);
      }
      g.add(tb.mesh());
      tail.push(g);
      parent = g;
      at = V(0, 0, -s[0]);
    }
    const club = new THREE.Group();
    club.position.set(0, 0, -0.8);
    tail[2].add(club);
    const cb = new G.Builder(418);
    for (const sx of [1, -1]) {
      cb.add(G.geo.sph(10, 8), G.M(sx * 0.17, 0, -0.04, 0, 0, 0, 0.22, 0.17, 0.26), A.club, 0.04);
      cb.add(G.geo.sph(6, 5), G.M(sx * 0.3, 0.07, -0.08, 0, 0, 0, 0.07, 0.06, 0.08), A.knob, 0.03);
      cb.add(G.geo.sph(6, 5), G.M(sx * 0.2, 0.13, 0.06, 0, 0, 0, 0.06, 0.05, 0.07), A.knob, 0.03);
    }
    cb.add(G.geo.sph(8, 6), G.M(0, 0.02, 0.06, 0, 0, 0, 0.15, 0.14, 0.2), A.club, 0.04);
    club.add(cb.mesh());

    return { root, body, head, lids, legFL, tail, club };
  };

  // ---------- the instruments ----------
  // the big drum rock: a round boulder with a flat top and painted dots, so you can see it is a drum
  B.buildDrumRock = function (h, r) {
    const g = new THREE.Group();
    const b = new G.Builder(421);
    b.add(G.jitterGeometry(G.geo.cyl(0.86, 1, 10), 0.04, 7), G.M(0, h / 2, 0, 0, 0, 0, r, h, r), (x, y) => hex(y > h * 0.44 && y < h * 0.62 ? 0xc9a25a : 0x9b928a), 0.06);
    b.add(G.geo.cyl(1, 1, 10), G.M(0, h - 0.002, 0, 0, 0, 0, r * 0.86, 0.02, r * 0.86), 0xb5ada4, 0.02);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      b.add(G.geo.cyl(1, 1, 6), G.M(Math.cos(a) * r * 0.58, h + 0.012, Math.sin(a) * r * 0.58, 0, 0, 0, 0.065, 0.02, 0.065), i % 2 ? 0xffffff : 0xffd23a, 0.02);
    }
    b.add(G.geo.cyl(1, 1, 8), G.M(0, h + 0.014, 0, 0, 0, 0, r * 0.24, 0.02, r * 0.24), 0xff6f61, 0.02);
    g.add(b.mesh());
    return g;
  };
  // the drum tree: thick trunk with a knot hole where the club knocks, a round crown that shakes
  B.buildTree = function () {
    const root = new THREE.Group();
    const b = new G.Builder(422);
    b.add(G.geo.cyl(0.72, 1, 8), G.MB(V(0, -0.2, 0), V(0.06, 3.0, 0.04), 0.27), 0x8a5a34, 0.05);
    b.add(G.geo.cyl(0.6, 1, 6), G.MB(V(0.04, 2.1, 0.02), V(0.7, 2.9, 0.2), 0.1), 0x8a5a34, 0.05);
    for (let k = 0; k < 5; k++) { // roots
      const a = (k / 5) * Math.PI * 2 + 0.3;
      b.add(G.geo.cone(4), G.MB(V(Math.cos(a) * 0.2, 0.15, Math.sin(a) * 0.2), V(Math.cos(a) * 0.55, -0.05, Math.sin(a) * 0.55), 0.1), 0x7a4e2c, 0.05);
    }
    root.add(b.mesh());
    const hole = new THREE.Group(); // turned towards the tail club in band.js
    root.add(hole);
    const hb = new G.Builder(423);
    hb.add(G.geo.sph(8, 6), G.M(0, 0.62, 0.235, 0, 0, 0, 0.09, 0.13, 0.06), 0x3a2414, 0.02);
    hb.add(G.geo.torus(0.35, 5, 10), G.M(0, 0.62, 0.235, 0, 0, 0, 0.1, 0.14, 0.1), 0x6e4426, 0.03);
    hole.add(hb.mesh());
    const crown = new THREE.Group();
    crown.position.set(0, 3.0, 0);
    root.add(crown);
    const cb = new G.Builder(424);
    cb.add(G.geo.ico(1), G.M(0, 0.6, 0, 0.3, 0.2, 0, 1.35, 1.1, 1.35), 0x4f9a3f, 0.08);
    cb.add(G.geo.ico(1), G.M(0.85, 0.15, 0.3, 0.5, 0.1, 0.2, 0.85, 0.75, 0.85), 0x5fae4a, 0.08);
    cb.add(G.geo.ico(1), G.M(-0.75, 0.25, -0.3, 0.1, 0.4, 0, 0.95, 0.8, 0.95), 0x46903a, 0.08);
    cb.add(G.geo.ico(1), G.M(0.1, 1.25, -0.2, 0.2, 0.3, 0.1, 0.8, 0.7, 0.8), 0x67b84f, 0.08);
    for (let k = 0; k < 6; k++) { // little red fruits
      const a = k * 1.9;
      cb.add(G.geo.sph(6, 4), G.M(Math.cos(a) * 1.1, 0.1 + (k % 3) * 0.35, Math.sin(a) * 1.1, 0, 0, 0, 0.11, 0.11, 0.11), 0xff5a4a, 0.04);
    }
    crown.add(cb.mesh());
    return { root, crown, hole };
  };
  // the little stone Anton taps the beat on with his front foot
  B.buildStone = function () {
    const g = new THREE.Group();
    const b = new G.Builder(425);
    b.add(G.jitterGeometry(G.geo.ico(0), 0.05, 9), G.M(0, 0.1, 0, 0, 0, 0, 0.26, 0.16, 0.24), 0xa59c92, 0.06);
    b.add(G.geo.cyl(1, 1, 6), G.M(0, 0.235, 0, 0, 0, 0, 0.06, 0.012, 0.06), 0xffd23a, 0.02);
    g.add(b.mesh());
    return g;
  };

  // ♪ and ♫ sprites (white, tinted per sprite)
  B.noteTextures = function () {
    return ['♪', '♫'].map((ch) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      ctx.font = 'bold 52px "Segoe UI Symbol", "Apple Symbols", "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(40,30,60,0.75)';
      ctx.strokeText(ch, 32, 34);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ch, 32, 34);
      return new THREE.CanvasTexture(c);
    });
  };
})();
