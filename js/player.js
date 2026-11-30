/* Argentino – Dino Ride · the kid on the terrace: walking, jumping, collisions, wheel & telescope */
(function () {
  'use strict';
  const G = window.G;
  const D = G.DINO;

  const EYE = 1.42, LIE_EYE = 0.2, R = 0.28, WALK = 2.8, RUN = 4.6, JUMP_V = 4.8, GRAV = 15;
  const H = D.HUT, B = D.BED, NS = D.NIGHTSTAND;

  // collision shapes in deck space (x, z): walls as segments, props as boxes and circles
  const SEGS = [
    [H.xMin, H.zMax, -H.door, H.zMax], [H.door, H.zMax, H.xMax, H.zMax],
    [H.xMin, H.zMax, H.xMin, H.zMin], [H.xMax, H.zMax, H.xMax, H.zMin], [H.xMin, H.zMin, H.xMax, H.zMin],
  ];
  const BOXES = [
    [D.HELM.x - 0.65, D.HELM.z - 0.3, D.HELM.x + 0.65, D.HELM.z + 0.32], // steering wheel
    [-3.97, 0.3, -3.47, 2.9], // bench
    [3.2, -0.05, 3.9, 1.4], // crates
    [-2.06, -1.68, -1.44, -1.02], // crate in the hut
    [-2.05, -4.45, -1.05, -3.8], // treasure chest
    [B.xMin, B.zMin, B.xMax, B.zMax], // bed
    [NS.x - 0.21, NS.z - 0.2, NS.x + 0.21, NS.z + 0.2], // nightstand
    [-1.98, -0.8, -1.02, -0.5], [1.02, -0.8, 1.98, -0.5], // window boxes
  ];
  const CIRCLES = [
    [1.75, -1.35, 0.36], [3.6, 2.45, 0.36], [3.62, 3.1, 0.36], // barrels
    [1.05, H.zMax + 0.4, 0.26], [-1.05, H.zMax + 0.4, 0.26], // plant pots
    [D.SCOPE.x, D.SCOPE.z, 0.42], // telescope
  ];

  function pushSeg(p, ax, az, bx, bz, r) {
    const abx = bx - ax, abz = bz - az;
    const t = G.clamp(((p.x - ax) * abx + (p.z - az) * abz) / (abx * abx + abz * abz), 0, 1);
    const cx = ax + abx * t, cz = az + abz * t, dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    const d = Math.sqrt(d2) || 1e-4;
    p.x = cx + (dx / d) * r;
    p.z = cz + (dz / d) * r;
  }
  function pushCircle(p, x, z, r) {
    const dx = p.x - x, dz = p.z - z, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    const d = Math.sqrt(d2) || 1e-4;
    p.x = x + (dx / d) * r;
    p.z = z + (dz / d) * r;
  }
  function pushBox(p, b, r) {
    const cx = G.clamp(p.x, b[0], b[2]), cz = G.clamp(p.z, b[1], b[3]);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 > 1e-8) {
      if (d2 >= r * r) return;
      const d = Math.sqrt(d2);
      p.x = cx + (dx / d) * r;
      p.z = cz + (dz / d) * r;
      return;
    }
    const pen = [p.x - b[0], b[2] - p.x, p.z - b[1], b[3] - p.z];
    const m = Math.min.apply(null, pen);
    if (m === pen[0]) p.x = b[0] - r;
    else if (m === pen[1]) p.x = b[2] + r;
    else if (m === pen[2]) p.z = b[1] - r;
    else p.z = b[3] + r;
  }

  function buildAvatar() {
    const g = new THREE.Group();
    const skin = D.COL.SKIN_KID;
    const part = (build, x, y, z) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      const b = new G.Builder(7);
      build(b);
      grp.add(b.mesh());
      g.add(grp);
      return grp;
    };
    const leg = (b) => {
      b.add(G.geo.box(), G.M(0, -0.3, 0, 0, 0, 0, 0.15, 0.6, 0.17), 0x3b5ba5, 0.04);
      b.add(G.geo.box(), G.M(0, -0.63, 0.04, 0, 0, 0, 0.17, 0.1, 0.26), 0x5a3a22, 0.04);
    };
    const arm = (b) => {
      b.add(G.geo.box(), G.M(0, -0.2, 0, 0, 0, 0, 0.12, 0.42, 0.13), 0xe8553b, 0.04);
      b.add(G.geo.box(), G.M(0, -0.45, 0, 0, 0, 0, 0.1, 0.1, 0.1), skin, 0.03);
    };
    const legL = part(leg, 0.1, 0.7, 0), legR = part(leg, -0.1, 0.7, 0);
    part((b) => {
      b.add(G.geo.box(), G.M(0, 0.26, 0, 0, 0, 0, 0.42, 0.52, 0.26), 0xe8553b, 0.04);
      b.add(G.geo.box(), G.M(0, 0.02, 0, 0, 0, 0, 0.44, 0.1, 0.28), 0x6b4a2a, 0.04);
      b.add(G.geo.box(), G.M(0, 0.3, -0.19, 0, 0, 0, 0.3, 0.34, 0.14), 0x4f8f3a, 0.04);
    }, 0, 0.72, 0);
    const armL = part(arm, 0.28, 1.2, 0), armR = part(arm, -0.28, 1.2, 0);
    const head = part((b) => {
      b.add(G.geo.box(), G.M(0, 0.16, 0, 0, 0, 0, 0.3, 0.3, 0.3), skin, 0.03);
      for (const sx of [1, -1]) b.add(G.geo.box(), G.M(sx * 0.07, 0.18, 0.151, 0, 0, 0, 0.045, 0.06, 0.01), 0x222222, 0.02);
      b.add(G.geo.box(), G.M(0, 0.09, 0.151, 0, 0, 0, 0.1, 0.025, 0.01), 0xb5523a, 0.02);
      b.add(G.geo.cyl(1, 1, 10), G.M(0, 0.33, 0, 0, 0, 0, 0.27, 0.03, 0.27), 0xd8c08a, 0.03);
      b.add(G.geo.cyl(0.9, 1, 10), G.M(0, 0.41, 0, 0, 0, 0, 0.17, 0.14, 0.17), 0xd8c08a, 0.03);
      b.add(G.geo.cyl(1, 1, 10), G.M(0, 0.36, 0, 0, 0, 0, 0.175, 0.04, 0.175), 0x8a5a2b, 0.03);
    }, 0, 1.24, 0);
    g.userData = { legL, legR, armL, armR, head };
    return g;
  }

  class Player {
    constructor(dino, camera) {
      this.dino = dino;
      this.rig = new THREE.Group();
      dino.deck.add(this.rig);
      this.camera = camera;
      camera.rotation.order = 'YXZ';
      this.rig.add(camera);
      this.avatar = buildAvatar();
      this.rig.add(this.avatar);
      this.events = [];
      this.reset();
    }
    reset() {
      this.pos = new THREE.Vector3(0, 0, 1.6);
      this.vel = new THREE.Vector3();
      this.yaw = Math.PI; // looking towards the dino's head
      this.pitch = -0.06;
      this.vy = 0;
      this.onGround = true;
      this.mode = 'walk'; // walk | helm | scope | sleep
      this.modeT = 0;
      this.nearest = null;
      this.bobPhase = 0;
      this.moveAmt = 0;
      this.shake = 0;
      this.stepDist = 0;
      this.lie = 0; // 0 = standing, 1 = lying in bed
      this.canGetUp = false; // set by the game once the sleep sequence is over
      this.rising = false;
    }

    // only from inside the hut, so nobody falls asleep through the wall
    nearBed() {
      const p = this.pos;
      if (p.x < H.xMin || p.x > H.xMax || p.z < H.zMin || p.z > H.zMax) return false;
      return Math.hypot(p.x - G.clamp(p.x, B.xMin, B.xMax), p.z - G.clamp(p.z, B.zMin, B.zMax)) < 0.8;
    }

    // inp: {mx, my, lookX, lookY, jump, run, interact}; camYawLocal: orbit-camera yaw in deck space
    update(dt, inp, view, camYawLocal) {
      this.events.length = 0;
      if (view === 'fp') {
        const sens = this.mode === 'scope' ? 0.3 : 1;
        this.yaw -= inp.lookX * sens;
        this.pitch = G.clamp(this.pitch - inp.lookY * sens, -1.35, 1.35);
      }

      this.nearest = null;
      if (this.mode === 'walk') {
        const dh = Math.hypot(this.pos.x - D.HELM.x, this.pos.z - D.HELM.standZ);
        const ds = Math.hypot(this.pos.x - D.SCOPE.standX, this.pos.z - D.SCOPE.standZ);
        if (dh < 1.5 && dh <= ds) this.nearest = 'helm';
        else if (ds < 1.1) this.nearest = 'scope';
        else if (this.nearBed()) this.nearest = 'bed';
        if (inp.interact && this.nearest) {
          this.mode = this.nearest === 'bed' ? 'sleep' : this.nearest;
          this.modeT = 0;
          this.canGetUp = false;
          this.rising = false;
          this.events.push('enter-' + this.nearest);
        }
      } else if (this.mode === 'sleep') {
        if (this.canGetUp && !this.rising && (inp.interact || inp.jump || Math.abs(inp.mx) + Math.abs(inp.my) > 0.5)) {
          this.rising = true;
          this.canGetUp = false;
          this.events.push('leave-bed');
        }
      } else if (inp.interact) {
        this.events.push('leave-' + this.mode);
        this.mode = 'walk';
      }

      if (this.mode === 'walk') {
        const yawRef = view === 'fp' ? this.yaw : camYawLocal;
        const fx = -Math.sin(yawRef), fz = -Math.cos(yawRef);
        let wx = fx * inp.my - fz * inp.mx, wz = fz * inp.my + fx * inp.mx;
        const len = Math.hypot(wx, wz);
        if (len > 1) { wx /= len; wz /= len; }
        const sp = inp.run ? RUN : WALK;
        this.vel.x = G.damp(this.vel.x, wx * sp, 12, dt);
        this.vel.z = G.damp(this.vel.z, wz * sp, 12, dt);
        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
        if (inp.jump && this.onGround) {
          this.vy = JUMP_V;
          this.onGround = false;
          this.events.push('jump');
        }
        if (view !== 'fp' && len > 0.1) this.yaw = G.dampAngle(this.yaw, Math.atan2(-wx, -wz), 10, dt);
      } else if (this.mode === 'sleep') {
        this.vel.set(0, 0, 0);
        this.vy = 0;
        this.modeT += dt;
        if (!this.rising) {
          this.pos.x = G.damp(this.pos.x, (B.xMin + B.xMax) / 2, 6, dt);
          this.pos.z = G.damp(this.pos.z, B.pillowZ, 6, dt);
          this.lie = G.damp(this.lie, 1, 4, dt);
          if (this.modeT < 1.2) {
            this.yaw = G.dampAngle(this.yaw, B.lookYaw, 4, dt);
            this.pitch = G.damp(this.pitch, 0.06, 4, dt);
          }
        } else {
          this.pos.x = G.damp(this.pos.x, B.standX, 7, dt);
          this.pos.z = G.damp(this.pos.z, B.standZ, 7, dt);
          this.lie = G.damp(this.lie, 0, 7, dt);
          if (this.lie < 0.03 && Math.hypot(this.pos.x - B.standX, this.pos.z - B.standZ) < 0.05) {
            this.lie = 0;
            this.rising = false;
            this.mode = 'walk';
          }
        }
        this.pos.y = B.top * this.lie;
      } else {
        const tx = this.mode === 'helm' ? D.HELM.x : D.SCOPE.standX;
        const tz = this.mode === 'helm' ? D.HELM.standZ : D.SCOPE.standZ;
        this.vel.set(0, 0, 0);
        this.pos.x = G.damp(this.pos.x, tx, 10, dt);
        this.pos.z = G.damp(this.pos.z, tz, 10, dt);
        this.modeT += dt;
        if (this.modeT < 0.6) {
          this.yaw = G.dampAngle(this.yaw, Math.PI, 8, dt);
          this.pitch = G.damp(this.pitch, this.mode === 'scope' ? 0.02 : -0.14, 6, dt);
        }
      }

      if (this.mode !== 'sleep') {
        this.vy -= GRAV * dt;
        this.pos.y += this.vy * dt;
        if (this.pos.y <= 0) {
          if (!this.onGround) this.events.push('land');
          this.pos.y = 0;
          this.vy = 0;
          this.onGround = true;
        }
        this.collide();
      }

      const spd = Math.hypot(this.vel.x, this.vel.z);
      this.moveAmt = G.damp(this.moveAmt, this.onGround ? G.clamp(spd / WALK, 0, 1.4) : 0, 8, dt);
      this.bobPhase += spd * dt * 2.2;
      this.stepDist += spd * dt;
      if (this.onGround && this.stepDist > 0.8) {
        this.stepDist = 0;
        this.events.push('step');
      }
      this.shake = Math.max(0, this.shake - dt * 0.4);
      this.rig.position.copy(this.pos);
      const sh = this.shake;
      this.camera.position.set((Math.random() - 0.5) * sh, G.lerp(EYE, LIE_EYE, this.lie) + Math.sin(this.bobPhase * 2) * 0.04 * this.moveAmt + (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      this.animateAvatar(dt);

      const sc = this.dino.scope;
      if (this.mode === 'scope') {
        sc.pivot.rotation.y = this.yaw + Math.PI;
        sc.tilt.rotation.x = -this.pitch;
      } else {
        sc.pivot.rotation.y = G.dampAngle(sc.pivot.rotation.y, 0, 3, dt);
        sc.tilt.rotation.x = G.damp(sc.tilt.rotation.x, -0.08, 3, dt);
      }
    }

    collide() {
      const p = this.pos;
      for (let it = 0; it < 2; it++) {
        for (const s of SEGS) pushSeg(p, s[0], s[1], s[2], s[3], R + 0.12);
        for (const b of BOXES) pushBox(p, b, R);
        for (const c of CIRCLES) pushCircle(p, c[0], c[1], c[2] + R);
        p.x = G.clamp(p.x, D.DECK.xMin + 0.22 + R, D.DECK.xMax - 0.22 - R);
        p.z = G.clamp(p.z, D.DECK.zMin + 0.22 + R, D.DECK.zMax - 0.22 - R);
      }
    }

    animateAvatar(dt) {
      const u = this.avatar.userData, lie = this.lie, turn = this.yaw + Math.PI;
      // lying on the back, head on the pillow (the rig sits at the pillow while in bed)
      this.avatar.rotation.set((-Math.PI / 2) * lie, turn + G.angleDiff(turn, 0) * lie, 0);
      this.avatar.position.set(0, 0.18 * lie, 1.45 * lie);
      const sw = Math.sin(this.bobPhase) * 0.7 * Math.min(1, this.moveAmt);
      u.legL.rotation.x = sw;
      u.legR.rotation.x = -sw;
      let aL = -sw * 0.8, aR = sw * 0.8;
      if (this.mode === 'helm') aL = aR = -1.0;
      else if (this.mode === 'scope') aL = aR = -1.1;
      if (!this.onGround) aL = aR = -2.6;
      u.armL.rotation.x = G.damp(u.armL.rotation.x, aL, 12, dt);
      u.armR.rotation.x = G.damp(u.armR.rotation.x, aR, 12, dt);
      u.head.rotation.x = -this.pitch * 0.5;
    }
  }

  G.Player = Player;
})();
