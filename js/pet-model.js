/* Argentino – Dino Ride · Rexi, the baby T-rex (low poly): a chubby pink little dino with a big head, big shiny eyes,
   a wide happy smile (tongue and tiny teeth), tiny arms with white claws and a tuft of autumn leaves on its head.
   Built in metres facing +Z (about 0.75 m tall). Also: the egg in its straw nest (two shell halves that interlock
   with a zigzag edge, spots, cracks that show up while you collect the stars, a soft glow when it is about to hatch). */
(function () {
  'use strict';
  const G = window.G;
  const V = G.V;

  const C = {
    BODY: 0xf2899b, BODY_D: 0xe0627e, BELLY: 0xffc6c6, JAW: 0xf59fae, MOUTH: 0x8c2238, TONGUE: 0xff5d78,
    TOOTH: 0xfffaf0, CLAW: 0xfff4e6, PUPIL: 0x1e1a2a, BLUSH: 0xff6f8a, LEAVES: [0xff8a3a, 0xe8453c, 0xffc83a],
    SHELL: 0xffe9d6, SPOT: 0xff8fa5, SPOT2: 0xffb8c6, CRACK: 0x5a3a28, STRAW: [0xd0a040, 0xb88a38, 0xe0b860],
  };
  const PM = (G.PET_MODEL = { HIP: 0.2, COL: C });

  PM.build = function () {
    const HIP = PM.HIP;
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    const body = new THREE.Group();
    body.position.set(0, HIP, 0);
    root.add(body);

    // ---- body: round belly and hips, a smaller chest, light tummy, soft little spikes on the back ----
    const b = new G.Builder(501);
    b.add(G.geo.sph(12, 9), G.M(0, 0.07, -0.01, 0, 0, 0, 0.13, 0.13, 0.15), C.BODY, 0.04);
    b.add(G.geo.sph(10, 8), G.M(0, 0.17, 0.06, 0, 0, 0, 0.11, 0.12, 0.11), C.BODY, 0.04);
    b.add(G.geo.sph(10, 8), G.M(0, 0.1, 0.075, 0, 0, 0, 0.1, 0.13, 0.085), C.BELLY, 0.03);
    [[0.25, 0.0, 0.03], [0.22, -0.06, 0.028], [0.17, -0.11, 0.024]].forEach((s) => {
      b.add(G.geo.cone(4), G.M(0, s[0], s[1], -0.5, 0, 0, s[2], 0.05, s[2] * 0.7), C.BODY_D, 0.04);
    });
    body.add(b.mesh());

    // ---- tiny arms (they wave, flap and climb) ----
    const arms = [];
    for (const sx of [1, -1]) {
      const sh = new THREE.Group();
      sh.position.set(sx * 0.085, 0.16, 0.12);
      body.add(sh);
      const ab = new G.Builder(502);
      const el = V(sx * 0.012, -0.045, 0.03), wr = V(sx * 0.014, -0.05, 0.075);
      ab.add(G.geo.sph(6, 5), G.M(0, 0, 0, 0, 0, 0, 0.026, 0.026, 0.026), C.BODY, 0.03);
      ab.add(G.geo.cyl(1, 1, 5), G.MB(V(0, 0, 0), el, 0.022), C.BODY, 0.03);
      ab.add(G.geo.cyl(1, 1, 5), G.MB(el, wr, 0.019), C.BODY, 0.03);
      for (const k of [-1, 1]) ab.add(G.geo.cone(4), G.M(wr.x + k * 0.008, wr.y - 0.006, wr.z + 0.015, 1.9, 0, 0, 0.007, 0.028, 0.007), C.CLAW, 0.02);
      sh.add(ab.mesh());
      arms.push(sh);
    }

    // ---- neck and the big head ----
    const neck = new THREE.Group();
    neck.position.set(0, 0.24, 0.07);
    body.add(neck);
    const nb = new G.Builder(503);
    nb.add(G.geo.cyl(0.85, 1, 8), G.MB(V(0, -0.05, -0.01), V(0, 0.07, 0.02), 0.075), C.BODY, 0.03);
    nb.add(G.geo.sph(8, 6), G.M(0, 0.0, 0.035, 0, 0, 0, 0.055, 0.06, 0.04), C.BELLY, 0.03);
    neck.add(nb.mesh());

    const head = new THREE.Group();
    head.rotation.order = 'YXZ';
    head.position.set(0, 0.06, 0.02);
    neck.add(head);
    const hb = new G.Builder(504);
    hb.add(G.geo.sph(12, 9), G.M(0, 0.07, 0, 0, 0, 0, 0.115, 0.105, 0.12), C.BODY, 0.04); // round head
    hb.add(G.geo.sph(10, 8), G.M(0, 0.035, 0.1, 0, 0, 0, 0.09, 0.06, 0.1), C.BODY, 0.04); // snout
    hb.add(G.geo.sph(10, 6), G.M(0, -0.012, 0.085, 0, 0, 0, 0.068, 0.014, 0.085), C.MOUTH, 0.02); // inside of the mouth
    hb.add(G.geo.box(), G.M(0, -0.03, 0.035, 0, 0, 0, 0.1, 0.05, 0.012), C.MOUTH, 0.02); // throat at the back of the mouth
    for (const k of [0, 1]) hb.add(G.geo.cone(4), G.M(0, 0.13 - k * 0.065, -0.085 - k * 0.03, -1.1 - k * 0.35, 0, 0, 0.02, 0.045, 0.015), C.BODY_D, 0.04); // spikes on the back of the head
    for (const sx of [1, -1]) {
      hb.add(G.geo.sph(8, 6), G.M(sx * 0.056, 0.125, 0.07, 0, 0, sx * 0.25, 0.045, 0.024, 0.04), C.BODY_D, 0.03); // brow
      hb.add(G.geo.sph(10, 8), G.M(sx * 0.06, 0.1, 0.087, 0, 0, 0, 0.042, 0.044, 0.034), 0xffffff, 0.01); // big eye
      hb.add(G.geo.sph(8, 6), G.M(sx * 0.064, 0.102, 0.114, 0, 0, 0, 0.025, 0.029, 0.013), C.PUPIL, 0.01);
      hb.add(G.geo.sph(5, 4), G.M(sx * 0.072, 0.116, 0.126, 0, 0, 0, 0.009, 0.009, 0.006), 0xffffff, 0); // sparkles
      hb.add(G.geo.sph(5, 4), G.M(sx * 0.057, 0.092, 0.126, 0, 0, 0, 0.005, 0.005, 0.004), 0xffffff, 0);
      hb.add(G.geo.box(), G.M(sx * 0.024, 0.076, 0.183, -0.3, 0, 0, 0.014, 0.008, 0.014), 0x7a2a3a, 0.02); // nostril
      hb.add(G.geo.sph(6, 4), G.M(sx * 0.078, 0.032, 0.1, 0, 0, 0, 0.02, 0.014, 0.026), C.BLUSH, 0.02); // rosy cheek
    }
    for (const x of [-0.052, -0.02, 0.02, 0.052]) { // a few tiny teeth in the top jaw
      hb.add(G.geo.cone(4), G.M(x, -0.012, 0.175 - Math.abs(x) * 0.6, Math.PI, 0, 0, 0.009, 0.022, 0.009), C.TOOTH, 0.01);
    }
    // a tuft of autumn leaves on top of the head (a little fan)
    [[0, 0.2, -0.025, -0.3, 0, 0], [-0.036, 0.185, -0.03, -0.35, 0, 0.6], [0.036, 0.185, -0.02, -0.25, 0, -0.6]].forEach((l, i) => {
      hb.add(G.geo.sph(6, 4), G.M(l[0], l[1], l[2], l[3], l[4], l[5], 0.034, 0.068, 0.009), C.LEAVES[i], 0.04);
      hb.add(G.geo.box(), G.M(l[0], l[1], l[2] + 0.004, l[3], l[4], l[5], 0.004, 0.11, 0.012), 0xa8452e, 0.02); // midrib
    });
    head.add(hb.mesh());
    // eyelids (blinking, sleeping, giggling)
    const lb = new G.Builder(505);
    for (const sx of [1, -1]) lb.add(G.geo.sph(10, 8), G.M(sx * 0.06, 0.1, 0.088, 0, 0, 0, 0.046, 0.048, 0.038), C.BODY, 0.02);
    const lids = lb.mesh(G.mat.vc, false, false);
    lids.visible = false;
    head.add(lids);
    // lower jaw with tongue and two little teeth (open = a big smile)
    const jaw = new THREE.Group();
    jaw.position.set(0, 0.0, 0.03);
    head.add(jaw);
    const jb = new G.Builder(506);
    jb.add(G.geo.sph(10, 6), G.M(0, -0.024, 0.072, 0, 0, 0, 0.074, 0.03, 0.09), C.JAW, 0.03);
    jb.add(G.geo.sph(8, 6), G.M(0, -0.004, 0.072, 0, 0, 0, 0.048, 0.014, 0.06), C.TONGUE, 0.02);
    for (const sx of [1, -1]) jb.add(G.geo.cone(4), G.M(sx * 0.036, 0.0, 0.142, 0, 0, 0, 0.008, 0.02, 0.008), C.TOOTH, 0.01);
    jaw.add(jb.mesh(G.mat.vc, false, false));

    // ---- tail: three segments, droopy, with soft spikes ----
    const tail = [];
    let parent = body, at = V(0, 0.06, -0.13);
    const segs = [[0.08, 0.06, 0.14], [0.06, 0.035, 0.13], [0.035, 0.008, 0.12]];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.position.copy(at);
      parent.add(g);
      const s = segs[i], tb = new G.Builder(510 + i);
      tb.add(G.geo.cyl(+(s[1] / s[0]).toFixed(2), 1, 8), G.M(0, 0, -s[2] / 2, -Math.PI / 2, 0, 0, s[0], s[2] * 1.12, s[0] * 0.92), C.BODY, 0.04);
      if (i < 2) tb.add(G.geo.cone(4), G.M(0, s[0] * 0.85, -s[2] * 0.45, -0.75, 0, 0, 0.02, 0.045, 0.014), C.BODY_D, 0.04);
      g.add(tb.mesh());
      tail.push(g);
      parent = g;
      at = V(0, 0, -s[2]);
    }

    // ---- legs: chubby thighs, short shins, round feet with three white claws ----
    const legs = [];
    for (const sx of [1, -1]) {
      const hip = new THREE.Group();
      hip.position.set(sx * 0.078, HIP, -0.02);
      root.add(hip);
      const tb = new G.Builder(520);
      tb.add(G.geo.sph(9, 7), G.M(0, -0.03, 0.0, 0, 0, 0, 0.07, 0.085, 0.085), C.BODY, 0.04);
      hip.add(tb.mesh());
      const knee = new THREE.Group();
      knee.position.set(0, -0.1, 0);
      hip.add(knee);
      const kb = new G.Builder(521);
      kb.add(G.geo.cyl(0.85, 1, 6), G.M(0, -0.05, 0, 0, 0, 0, 0.04, 0.1, 0.045), C.BODY, 0.04);
      kb.add(G.geo.sph(8, 5), G.M(0, -0.088, 0.025, 0, 0, 0, 0.05, 0.026, 0.075), C.BODY, 0.04);
      for (const k of [-1, 0, 1]) kb.add(G.geo.cone(4), G.M(k * 0.026, -0.094, 0.098 - Math.abs(k) * 0.012, 1.45, k * 0.25, 0, 0.011, 0.03, 0.011), C.CLAW, 0.02);
      knee.add(kb.mesh());
      legs.push({ hip, knee, sx });
    }
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    lids.castShadow = false;
    return { root, body, neck, head, jaw, lids, arms, tail, legs };
  };

  // ---------- the egg ----------
  const SHELL_R = 0.15, SHELL_H = 0.21, SEAM = 0.45 * Math.PI, TEETH = 12;
  // point on the egg's surface (egg centre at the origin); theta from the top
  function onEgg(theta, a, out, lift) {
    const k = lift || 1;
    return out.set(Math.sin(theta) * Math.cos(a) * SHELL_R * k, Math.cos(theta) * SHELL_H * k, Math.sin(theta) * Math.sin(a) * SHELL_R * k);
  }
  function shellPart(top) {
    const b = new G.Builder(top ? 531 : 532), t0 = top ? 0 : SEAM, t1 = top ? SEAM : Math.PI;
    b.add(new THREE.SphereGeometry(1, 14, top ? 6 : 9, 0, Math.PI * 2, t0, t1 - t0), G.M(0, 0, 0, 0, 0, 0, SHELL_R, SHELL_H, SHELL_R), C.SHELL, 0.012);
    // zigzag edge: the teeth of both halves interlock
    const p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3();
    for (let i = 0; i < TEETH; i++) {
      const off = top ? 0.5 : 0, a0 = ((i + off) / TEETH) * Math.PI * 2, a1 = ((i + off + 0.5) / TEETH) * Math.PI * 2, a2 = ((i + off + 1) / TEETH) * Math.PI * 2;
      onEgg(SEAM, a0, p);
      onEgg(SEAM, a2, q);
      onEgg(SEAM + (top ? 0.2 : -0.2), a1, r);
      b.triC(p.clone(), r.clone(), q.clone(), C.SHELL, 0.03);
      b.triC(p.clone(), q.clone(), r.clone(), C.SHELL, 0.03);
    }
    // spots
    const rnd = G.mulberry32(top ? 77 : 78);
    for (let i = 0; i < (top ? 5 : 8); i++) {
      const th = top ? 0.12 + rnd() * (SEAM - 0.3) : SEAM + 0.15 + rnd() * 1.1, a = rnd() * Math.PI * 2;
      onEgg(th, a, p, 1.005);
      const s = 0.016 + rnd() * 0.018;
      b.add(G.geo.sph(6, 4), G.M(p.x, p.y, p.z, th, -a + Math.PI / 2, 0, s, s * 0.35, s), i % 3 ? C.SPOT : C.SPOT2, 0.03);
    }
    return b;
  }
  // a crack: a little zigzag line on the shell
  function crack(b, a, th0, th1, n, seed) {
    const rnd = G.mulberry32(seed), p = new THREE.Vector3(), q = new THREE.Vector3();
    let prev = onEgg(th0, a, new THREE.Vector3(), 1.012);
    for (let i = 1; i <= n; i++) {
      const th = th0 + ((th1 - th0) * i) / n, aa = a + (i % 2 ? 1 : -1) * (0.12 + rnd() * 0.1);
      onEgg(th, aa, p, 1.012);
      q.copy(prev);
      b.add(G.geo.cyl(1, 1, 4), G.MB(q, p, 0.003), C.CRACK, 0.02);
      prev = p.clone();
    }
  }

  PM.buildEgg = function () {
    const group = new THREE.Group();
    // straw nest
    const nb = new G.Builder(540);
    nb.add(G.geo.cyl(1, 0.9, 10), G.M(0, 0.015, 0, 0, 0, 0, 0.17, 0.03, 0.17), C.STRAW[1], 0.06);
    nb.add(G.geo.torus(0.32, 5, 12), G.M(0, 0.05, 0, Math.PI / 2, 0, 0, 0.17, 0.17, 0.16), C.STRAW[0], 0.08);
    const rnd = G.mulberry32(41);
    for (let i = 0; i < 18; i++) {
      const a = rnd() * Math.PI * 2, r = 0.15 + rnd() * 0.05;
      nb.add(G.geo.box(), G.M(Math.cos(a) * r, 0.05 + rnd() * 0.04, Math.sin(a) * r, (rnd() - 0.5) * 0.8, -a + (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.5, 0.008, 0.008, 0.11 + rnd() * 0.06), C.STRAW[i % 3], 0.08);
    }
    const nest = nb.mesh();
    group.add(nest);
    // the egg wobbles round a point at its bottom
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.04, 0);
    group.add(pivot);
    const eggC = new THREE.Group();
    eggC.position.set(0, SHELL_H - 0.012, 0);
    pivot.add(eggC);
    const shellMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a2a1c }); // a warm cream, also in the shade of the hut
    const bottom = shellPart(false).mesh(shellMat);
    const top = shellPart(true).mesh(shellMat);
    eggC.add(bottom, top);
    const cracks = [];
    [[0.6, 1.05, 1.7, 4, 11], [2.5, 0.85, 1.75, 5, 12], [4.4, 0.95, 1.65, 4, 13]].forEach((c) => {
      const cb = new G.Builder(550 + c[4]);
      crack(cb, c[0], c[1], c[2], c[3], c[4]);
      crack(cb, c[0] + 0.35, c[2] - 0.25, c[2] + 0.2, 2, c[4] + 20);
      const m = cb.mesh(G.mat.vc, false, false);
      m.visible = false;
      eggC.add(m);
      cracks.push(m);
    });
    // a soft glow when it is about to hatch
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.glowTexture('rgba(255,246,200,1)', 'rgba(255,205,110,0.45)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.scale.setScalar(0.85);
    glow.visible = false;
    eggC.add(glow);
    return { group, nest, pivot, center: eggC, bottom, top, cracks, glow, height: SHELL_H * 2 };
  };
})();
