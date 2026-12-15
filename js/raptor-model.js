/* Argentino – Dino Ride · raptor model: a low-poly feathered raptor with big friendly eyes.
   Built at hip height 1 m facing +Z, scaled per raptor (small pack raptors ~0.55, the big one ~1.25).
   Legs: thigh, shin and metatarsus (2-bone IK + a fixed foot angle), so the feet stay on the ground. */
(function () {
  'use strict';
  const G = window.G;
  const V = G.V;

  const R = (G.RAPTOR = {
    HIP: 1.0, HIP_X: 0.15,
    L1: 0.42, L2: 0.46, L3: 0.3, META: 0.35, // thigh, shin, metatarsus length; metatarsus tilt (rad, forward)
    TOE_Y: 0.055,
    SEAT: V(0, 0.33, 0.02), // where the rider sits (body space)
    PALETTES: {
      green: { body: 0x63b06a, belly: 0xf2e3b3, stripe: 0x2f7a46, feather: 0xffa23a, feather2: 0xffd23a, claw: 0xf4ecd8, leg: 0x4f9457 },
      blue: { body: 0x5aa8cc, belly: 0xf4ead0, stripe: 0x2c6f93, feather: 0xffd23a, feather2: 0xff7eb6, claw: 0xf4ecd8, leg: 0x4a8db0 },
      orange: { body: 0xdb8d47, belly: 0xf8e8c8, stripe: 0x9a5528, feather: 0x7fd0ff, feather2: 0x4fd18b, claw: 0xf4ecd8, leg: 0xb8733a },
      purple: { body: 0x8c70cc, belly: 0xf0e1f5, stripe: 0x55399a, feather: 0xff5a8a, feather2: 0xffd23a, claw: 0xfaf3e6, leg: 0x7259b0 },
    },
  });

  // body colour: light belly, darker stripes across the back
  function bodyCol(pal) {
    return function (x, y, z) {
      if (y < -0.05) return G.mix(pal.belly, pal.body, G.smoothstep(-0.2, -0.05, y));
      const stripe = Math.sin(z * 24 + 1) > 0.45 ? G.smoothstep(0.02, 0.13, y) : 0;
      return G.mix(pal.body, pal.stripe, stripe * 0.85);
    };
  }

  R.build = function (r, pal, big) {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    const body = new THREE.Group();
    body.position.set(0, R.HIP, 0);
    root.add(body);
    const col = bodyCol(pal);

    // ---- body, back feathers, little arms ----
    const b = new G.Builder(301);
    b.add(G.geo.sph(12, 9), G.M(0, 0.06, 0.02, 0, 0, 0, 0.2, 0.23, 0.46), col, 0.04);
    b.add(G.geo.sph(10, 8), G.M(0, 0.02, 0.3, 0, 0, 0, 0.17, 0.2, 0.22), col, 0.04);
    for (const sx of [1, -1]) b.add(G.geo.sph(8, 6), G.M(sx * 0.12, -0.04, -0.02, 0, 0, 0, 0.1, 0.17, 0.18), col, 0.04);
    for (let i = 0; i < 7; i++) {
      const z = -0.3 + i * 0.1, k = (z - 0.02) / 0.46, y = 0.06 + 0.23 * Math.sqrt(Math.max(0, 1 - k * k));
      b.add(G.geo.cone(4), G.M(0, y + 0.02, z, -0.9, 0, 0, 0.035, 0.1 - Math.abs(i - 3) * 0.008, 0.02), i % 2 ? pal.feather : pal.feather2, 0.05);
    }
    for (const sx of [1, -1]) {
      const sh = V(sx * 0.14, 0.0, 0.38), el = V(sx * 0.17, -0.1, 0.42), wr = V(sx * 0.15, -0.1, 0.54);
      b.add(G.geo.cyl(1, 1, 5), G.MB(sh, el, 0.035), pal.body, 0.04);
      b.add(G.geo.cyl(1, 1, 5), G.MB(el, wr, 0.03), pal.body, 0.04);
      for (let k = 0; k < 3; k++) b.add(G.geo.cone(3), G.M(wr.x + sx * 0.012 * (k - 1), wr.y - 0.012, wr.z + 0.025, 1.7, 0, 0, 0.012, 0.06, 0.012), pal.claw, 0.03);
      for (let k = 0; k < 3; k++) b.add(G.geo.box(), G.M(sx * 0.168, -0.13 - k * 0.012, 0.41 + k * 0.05, -0.45, 0, 0, 0.012, 0.11 - k * 0.015, 0.05), k % 2 ? pal.feather2 : pal.feather, 0.04);
    }
    body.add(b.mesh());

    // ---- neck and head (big friendly eyes, feather crest, rosy cheeks) ----
    const neck = new THREE.Group();
    neck.position.set(0, 0.1, 0.4);
    body.add(neck);
    const nb = new G.Builder(302);
    nb.add(G.geo.cyl(0.8, 1, 7), G.MB(V(0, -0.04, -0.03), V(0, 0.32, 0.15), 0.08), pal.body, 0.04);
    nb.add(G.geo.cyl(0.8, 1, 6), G.MB(V(0, -0.04, 0.02), V(0, 0.28, 0.2), 0.05), pal.belly, 0.03);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      nb.add(G.geo.cone(4), G.M(Math.sin(a) * 0.07, 0.0, -0.02 + Math.cos(a) * 0.07, 0.4 * Math.cos(a) - 0.3, 0, -0.4 * Math.sin(a), 0.03, 0.09, 0.015), k % 2 ? pal.feather : pal.feather2, 0.05);
    }
    neck.add(nb.mesh());

    const head = new THREE.Group();
    head.position.set(0, 0.33, 0.16);
    head.rotation.order = 'YXZ';
    neck.add(head);
    const hb = new G.Builder(303);
    hb.add(G.geo.sph(9, 7), G.M(0, 0.05, 0.02, 0, 0, 0, 0.085, 0.085, 0.11), pal.body, 0.04);
    hb.add(G.geo.cyl(0.55, 1, 7), G.M(0, 0.035, 0.16, Math.PI / 2, 0, 0, 0.065, 0.2, 0.05), pal.body, 0.04);
    hb.add(G.geo.sph(6, 4), G.M(0, 0.115, 0.03, 0, 0, 0, 0.05, 0.022, 0.08), pal.stripe, 0.04);
    for (let k = 0; k < 3; k++) hb.add(G.geo.cone(4), G.M(0, 0.12, -0.02 - k * 0.045, -1.1 + k * 0.15, 0, 0, 0.026, 0.14 - k * 0.022, 0.012), k % 2 ? pal.feather2 : pal.feather, 0.04);
    for (const sx of [1, -1]) {
      hb.add(G.geo.box(), G.M(sx * 0.022, 0.062, 0.25, 0, 0, 0, 0.012, 0.008, 0.012), 0x3a2a22, 0.02); // nostril
      hb.add(G.geo.sph(6, 4), G.M(sx * 0.072, 0.012, 0.11, 0, 0, 0, 0.012, 0.022, 0.032), 0xff9aa8, 0.02); // cheek
      hb.add(G.geo.sph(8, 6), G.M(sx * 0.068, 0.075, 0.06, 0, 0, 0, 0.04, 0.042, 0.042), 0xffffff, 0.01); // eye
      hb.add(G.geo.sph(8, 6), G.M(sx * 0.092, 0.077, 0.074, 0, 0, 0, 0.022, 0.028, 0.026), 0x1e1a2a, 0.01); // pupil
      hb.add(G.geo.sph(5, 4), G.M(sx * 0.105, 0.091, 0.086, 0, 0, 0, 0.008, 0.008, 0.008), 0xffffff, 0); // sparkle
    }
    head.add(hb.mesh());
    // eyelids, shown while blinking and sleeping
    const lb = new G.Builder(306);
    for (const sx of [1, -1]) lb.add(G.geo.sph(8, 6), G.M(sx * 0.07, 0.076, 0.062, 0, 0, 0, 0.044, 0.046, 0.046), pal.body, 0.02);
    const lids = lb.mesh(G.mat.vc, false, false);
    lids.visible = false;
    head.add(lids);
    const jaw = new THREE.Group();
    jaw.position.set(0, 0.005, 0.07);
    head.add(jaw);
    const jb = new G.Builder(304);
    jb.add(G.geo.cyl(0.55, 1, 6), G.M(0, -0.012, 0.09, Math.PI / 2, 0, 0, 0.055, 0.18, 0.022), pal.belly, 0.04);
    jb.add(G.geo.box(), G.M(0, 0.006, 0.08, 0, 0, 0, 0.035, 0.008, 0.1), 0xf07a8a, 0.03);
    jaw.add(jb.mesh(G.mat.vc, false, false));

    // ---- tail: three segments, feather fan at the tip ----
    const tail = [];
    let parent = body, at = V(0, 0.07, -0.38);
    const segs = [[0.12, 0.42, 0.1], [0.09, 0.4, 0.05], [0.05, 0.36, 0.018]];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.position.copy(at);
      parent.add(g);
      const tb = new G.Builder(310 + i), s = segs[i];
      const tcol = (x, y, z) => G.mix(y < -0.02 ? pal.belly : pal.body, pal.stripe, y > 0.01 && Math.sin(z * 22 + i) > 0.4 ? 0.8 : 0);
      tb.add(G.geo.cyl(+(s[2] / s[0]).toFixed(2), 1, 7), G.M(0, 0, -s[1] / 2, -Math.PI / 2, 0, 0, s[0], s[1] * 1.08, s[0] * 0.95), tcol, 0.04);
      if (i === 2) for (let k = -1; k <= 1; k++) {
        tb.add(G.geo.cone(4), G.M(k * 0.03, 0.01, -s[1] - 0.05, -Math.PI / 2 + 0.15, k * 0.35, 0, 0.035, 0.18, 0.012), k === 0 ? pal.feather2 : pal.feather, 0.04);
      }
      g.add(tb.mesh());
      tail.push(g);
      parent = g;
      at = V(0, 0, -s[1]);
    }

    // ---- legs: hip -> knee -> ankle (metatarsus + toes with the little sickle claw) ----
    const legs = [];
    const cm = Math.cos(R.META), sm = Math.sin(R.META);
    for (const sx of [1, -1]) {
      const hip = new THREE.Group();
      hip.position.set(sx * R.HIP_X, R.HIP, 0);
      root.add(hip);
      const tb = new G.Builder(320);
      tb.add(G.geo.cyl(0.7, 1, 6), G.M(0, -R.L1 / 2, 0, 0, 0, 0, 0.075, R.L1, 0.085), pal.body, 0.04);
      hip.add(tb.mesh());
      const knee = new THREE.Group();
      knee.position.set(0, -R.L1, 0);
      hip.add(knee);
      const kb = new G.Builder(321);
      kb.add(G.geo.cyl(0.65, 1, 6), G.M(0, -R.L2 / 2, 0, 0, 0, 0, 0.045, R.L2, 0.05), pal.leg, 0.04);
      kb.add(G.geo.sph(6, 4), G.M(0, 0, 0, 0, 0, 0, 0.055, 0.055, 0.055), pal.leg, 0.04);
      knee.add(kb.mesh());
      const ankle = new THREE.Group();
      ankle.position.set(0, -R.L2, 0);
      knee.add(ankle);
      const ab = new G.Builder(322);
      ab.add(G.geo.cyl(0.8, 1, 5), G.M(0, -R.L3 / 2, 0, 0, 0, 0, 0.032, R.L3, 0.036), pal.leg, 0.04);
      // toes lie flat on the ground when the metatarsus is tilted by META (see pose)
      const toe = (tx, ty, tz, rx, ry, sx2, sy2, sz2, c) => {
        ab.add(G.geo.box(), G.M(tx, -R.L3 + ty * cm - tz * sm, ty * sm + tz * cm, R.META + rx, ry, 0, sx2, sy2, sz2), c, 0.03);
      };
      for (const k of [-1, 0, 1]) {
        toe(k * 0.032, -0.025, 0.05 - Math.abs(k) * 0.012, 0, k * 0.25, 0.028, 0.028, 0.1, pal.leg);
        toe(k * 0.032 + k * 0.012, -0.03, 0.105 - Math.abs(k) * 0.012, 0.3, k * 0.25, 0.016, 0.018, 0.035, pal.claw);
      }
      toe(-sx * 0.04, 0.03, 0.03, -0.9, 0, 0.02, 0.02, 0.06, pal.claw); // the famous sickle claw (a cute one)
      ankle.add(ab.mesh());
      legs.push({ hip, knee, ankle, sx });
    }

    // ---- saddle for the big raptor (appears once it trusts you) ----
    let saddle = null;
    if (big) {
      const sb = new G.Builder(330), S = R.SEAT;
      sb.add(G.geo.box(), G.M(0, S.y - 0.025, S.z, 0, 0, 0, 0.3, 0.025, 0.36), 0x3b6fd6, 0.04);
      for (const sx of [1, -1]) {
        sb.add(G.geo.box(), G.M(sx * 0.17, S.y - 0.09, S.z, 0, 0, sx * 0.95, 0.15, 0.02, 0.34), 0x3b6fd6, 0.04);
        sb.add(G.geo.box(), G.M(sx * 0.215, S.y - 0.14, S.z, 0, 0, sx * 0.95, 0.04, 0.022, 0.345), 0xffd23a, 0.03);
        sb.add(G.geo.box(), G.M(sx * 0.2, S.y - 0.2, S.z, 0, 0, 0, 0.015, 0.2, 0.025), 0x6a4a2a, 0.03); // stirrup strap
        sb.add(G.geo.torus(0.25, 4, 8), G.M(sx * 0.2, S.y - 0.33, S.z, 0, Math.PI / 2, 0, 0.045, 0.045, 0.045), 0xc9c9c9, 0.03);
      }
      sb.add(G.geo.box(), G.M(0, S.y + 0.01, S.z, 0, 0, 0, 0.2, 0.05, 0.24), 0xa8452e, 0.04);
      sb.add(G.geo.cyl(1, 1, 6), G.M(0, S.y + 0.06, S.z + 0.12, 0, 0, 0, 0.035, 0.09, 0.035), 0x7a3020, 0.03); // handle to hold on to
      sb.add(G.geo.box(), G.M(0, S.y + 0.05, S.z - 0.12, -0.3, 0, 0, 0.19, 0.08, 0.03), 0x7a3020, 0.03);
      saddle = sb.mesh();
      saddle.visible = false;
      body.add(saddle);
    }

    Object.assign(r, { root, body, neck, head, jaw, lids, tail, legs, saddle });
  };

  // 2-bone IK (thigh, shin) to the ankle, metatarsus tilted by META, toes flat. Model units, root space.
  R.solveLeg = function (L, hipY, fz, footY) {
    const ay = footY + R.L3 * Math.cos(R.META), az = fz - R.L3 * Math.sin(R.META);
    const dy = ay - hipY, dz = az;
    const d = G.clamp(Math.hypot(dy, dz), Math.abs(R.L1 - R.L2) + 0.01, R.L1 + R.L2 - 0.001);
    const phi = Math.atan2(dz, -dy);
    const alpha = Math.acos(G.clamp((R.L1 * R.L1 + d * d - R.L2 * R.L2) / (2 * R.L1 * d), -1, 1));
    const kappa = Math.acos(G.clamp((R.L1 * R.L1 + R.L2 * R.L2 - d * d) / (2 * R.L1 * R.L2), -1, 1));
    const at = phi + alpha, bend = Math.PI - kappa, as = at - bend;
    L.hip.position.y = hipY;
    L.hip.rotation.x = -at;
    L.knee.rotation.x = bend;
    L.ankle.rotation.x = as - R.META;
  };
})();
