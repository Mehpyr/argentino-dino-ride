/* Argentino – Dino Ride · dino behaviour: walking physics, terrain following, gait + leg IK, reins */
(function () {
  'use strict';
  const G = window.G;
  const D = G.DINO;
  const W = G.WORLD;

  const REIN_SEGS = 10;
  const UP = new THREE.Vector3(0, 1, 0);
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _ctrl = new THREE.Vector3();
  const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _dir = new THREE.Vector3(), _mid = new THREE.Vector3();
  const _q = new THREE.Quaternion(), _sc = new THREE.Vector3(), _mat = new THREE.Matrix4();
  let seedCounter = 1;

  class Dino {
    constructor(opts) {
      opts = opts || {};
      this.pal = D.PALETTES[opts.palette || 'player'];
      this.s = opts.scale || 1;
      this.hasPlatform = !!opts.platform;
      this.root = new THREE.Group();
      this.root.rotation.order = 'YXZ';
      this.root.scale.setScalar(this.s);
      this.body = new THREE.Group();
      this.root.add(this.body);
      D.buildBody(this);
      D.buildNeckAndHead(this);
      D.buildTail(this);
      D.buildLegs(this);
      if (this.hasPlatform) {
        D.buildPlatform(this);
        this.buildReins();
      }
      this.x = 0; this.z = 0; this.heading = 0; this.sh = 0; this.ch = 1;
      this.speed = 0; this.yawRate = 0; this.groundY = 0; this.pitch = 0;
      this.phase = 0; this.walk = 0; this.stride = 1.4; this.steerVis = 0;
      this.ctl = { steer: 0, targetSpeed: 0, gear: 0 };
      this.roarT = 99; this.roarDur = 1; this.blinkT = 1 + Math.random() * 3; this.shakeT = 0;
      this.sleeping = false; this.sleepAmt = 0; this.zzzT = 0;
      this.inWater = false; this.atEdge = false; this.snap = true;
      this.onStep = null;
      this.noise = G.makeNoise2D(seedCounter++ * 31);
      this.headW = new THREE.Vector3();
      this.neckW = new THREE.Vector3();
      this.ladderTop = new THREE.Vector3(); // world position of the rope ladder's top (deck edge)
      this.ladderOut = new THREE.Vector3(); // world direction away from the dino's side (the climbing side)
      this.res = [0, 0];
      this.colliders = [[0, 0, 3.3], [0, 4.4, 2.7], [0, -4.6, 2.7]];
      this.obstacles = [
        { x: 0, z: 0, r: 4.0 * this.s, rh: 0, owner: this, kind: 'dino' },
        { x: 0, z: 0, r: 3.0 * this.s, rh: 0, owner: this, kind: 'dino' },
      ];
    }

    addTo(scene) {
      scene.add(this.root);
      if (this.reins) scene.add(this.reins);
      if (this.ladder) scene.add(this.ladder.group);
    }
    // the rope ladder hangs straight down from the deck edge and always reaches the ground
    updateLadder(dt, world) {
      const L = this.ladder, LD = D.LADDER, a = this.ladderTop;
      a.set(LD.x, 0.02, LD.z);
      this.deck.localToWorld(a);
      this.ladderOut.set(-this.ch, 0, this.sh);
      L.sway = G.damp(L.sway, G.clamp(Math.abs(this.speed) * 0.045, 0, 0.28), 3, dt); // trails a little behind when walking
      const ground = world.heightAt(a.x + this.ladderOut.x * 0.1, a.z + this.ladderOut.z * 0.1);
      L.len = G.clamp((a.y - ground) / Math.cos(L.sway), 1.5, LD.maxRungs * LD.rung + 0.3);
      L.group.position.copy(a);
      L.group.rotation.set(L.sway * Math.sign(this.speed || 1), this.heading, 0, 'YXZ');
      L.ropes.scale.y = L.len;
      L.rungs.geometry.setDrawRange(0, G.clamp(Math.floor((L.len - 0.35) / LD.rung) + 1, 0, LD.maxRungs) * L.per);
    }
    // leg columns as circles on the ground (for the kid walking around on foot); small dinos also block with their belly
    legCircles(out) {
      const tmp = [0, 0];
      for (const L of this.legs) {
        this.toWorld(L.x, L.z, tmp);
        out.push({ x: tmp[0], z: tmp[1], r: L.rTop * 0.85 * this.s });
      }
      if (this.s < 0.55) for (const C of this.colliders) {
        this.toWorld(C[0], C[1], tmp);
        out.push({ x: tmp[0], z: tmp[1], r: C[2] * 0.85 * this.s });
      }
      return out;
    }
    place(x, z, heading) {
      this.x = x; this.z = z; this.heading = heading;
      this.speed = 0; this.yawRate = 0; this.snap = true;
    }
    roar(pitch) {
      this.roarT = 0;
      this.roarDur = 2.1 / Math.sqrt(pitch || 1);
    }
    get roaring() { return this.roarT < this.roarDur; }
    shakeHead() { this.shakeT = 1.1; } // "eww, what a smell!"
    toWorld(lx, lz, out) {
      out[0] = this.x + (lx * this.ch + lz * this.sh) * this.s;
      out[1] = this.z + (-lx * this.sh + lz * this.ch) * this.s;
      return out;
    }

    update(dt, t, world, obstacles) {
      if (dt <= 0) return;
      const s = this.s, ctl = this.ctl;
      this.speed = G.moveToward(this.speed, ctl.targetSpeed, (this.speed < ctl.targetSpeed ? 1.1 : 2.2) * dt);
      const moveF = G.clamp(this.speed / 4, 0, 1);
      this.yawRate = G.damp(this.yawRate, (-ctl.steer * (0.13 + 0.22 * moveF)) / Math.sqrt(s), 2.5, dt); // small dinos turn quicker
      this.heading = G.wrapAngle(this.heading + this.yawRate * dt);
      this.sh = Math.sin(this.heading);
      this.ch = Math.cos(this.heading);

      const p = this.resolve(this.x + this.sh * this.speed * dt, this.z + this.ch * this.speed * dt, obstacles);
      let nx = p[0], nz = p[1];
      const r = Math.hypot(nx, nz), R = W.BOUND_R;
      this.atEdge = r > R;
      if (this.atEdge) { nx *= R / r; nz *= R / r; }
      const moved = Math.hypot(nx - this.x, nz - this.z);
      this.x = nx;
      this.z = nz;

      // follow the terrain: height from front + hind hips, pitch from their difference
      const tmp = [0, 0];
      this.toWorld(0, 3.6, tmp);
      const hf = world.heightAt(tmp[0], tmp[1]);
      this.toWorld(0, -4.2, tmp);
      const hb = world.heightAt(tmp[0], tmp[1]);
      const gy = (hf + hb) / 2, pitch = G.clamp(-Math.atan2(hf - hb, 7.8 * s), -0.22, 0.22);
      if (this.snap) { this.groundY = gy; this.pitch = pitch; }
      else { this.groundY = G.damp(this.groundY, gy, 8, dt); this.pitch = G.damp(this.pitch, pitch, 5, dt); }
      this.root.position.set(this.x, this.groundY, this.z);
      this.root.rotation.set(this.pitch, this.heading, 0);
      const sp = Math.sin(this.pitch);
      for (const L of this.legs) {
        this.toWorld(L.x, L.z, tmp);
        const plane = this.groundY - sp * L.z * s;
        const off = G.clamp((world.heightAt(tmp[0], tmp[1]) - plane) / s, -0.9, 0.9);
        L.gOff = this.snap ? off : G.damp(L.gOff, off, 10, dt);
      }
      this.inWater = world.heightAt(this.x, this.z) < world.waterLevelAt(this.x, this.z) - 0.3;

      // gait: legs advance with the distance walked (feet stay planted)
      const gait = (moved / dt + Math.abs(this.yawRate) * 5 * s) / s;
      this.walk = G.damp(this.walk, G.clamp(gait / 0.9, 0, 1), 4, dt);
      this.stride = G.clamp(1.4 + 0.25 * gait, 1.4, 3.0);
      this.phase = (this.phase + (gait * dt) / (this.stride / 0.7)) % 1;
      this.animate(dt, t);
      this.root.updateMatrixWorld(true);
      if (this.reins) this.updateReins();
      if (this.ladder) this.updateLadder(dt, world);
      this.head.getWorldPosition(this.headW);
      this.neck[4].getWorldPosition(this.neckW);
      this.obstacles[0].x = this.x;
      this.obstacles[0].z = this.z;
      this.toWorld(0, 4.4, tmp);
      this.obstacles[1].x = tmp[0];
      this.obstacles[1].z = tmp[1];
      this.snap = false;
    }

    // push the dino's circles (body, chest, hips, neck, head) out of trees, rocks and other dinos
    resolve(nx, nz, obstacles) {
      const s = this.s, sh = this.sh, ch = this.ch;
      const nkx = this.neckW.x - this.x, nkz = this.neckW.z - this.z;
      const hx = this.headW.x - this.x, hz = this.headW.z - this.z;
      for (let it = 0; it < 2; it++) {
        for (let c = 0; c < 5; c++) {
          let cx, cz, cr, tall;
          if (c < 3) {
            const C = this.colliders[c];
            cx = nx + (C[0] * ch + C[1] * sh) * s;
            cz = nz + (-C[0] * sh + C[1] * ch) * s;
            cr = C[2] * s;
            tall = false;
          } else {
            if (this.snap) continue;
            cx = nx + (c === 3 ? nkx : hx);
            cz = nz + (c === 3 ? nkz : hz);
            cr = (c === 3 ? 1.7 : 1.3) * s;
            tall = true;
          }
          for (let k = 0; k < obstacles.length; k++) {
            const o = obstacles[k];
            if (o.owner === this) continue;
            if (o.kind === 'kid' && Math.abs(this.speed) < 0.3) continue; // a kid can't push a standing dino
            const orad = tall ? o.rh : o.r;
            if (!orad) continue;
            const dx = cx - o.x, dz = cz - o.z, rr = cr + orad;
            if (dx > rr || dx < -rr || dz > rr || dz < -rr) continue;
            const d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr || d2 < 1e-8) continue;
            const d = Math.sqrt(d2), push = rr - d;
            nx += (dx / d) * push; nz += (dz / d) * push;
            cx += (dx / d) * push; cz += (dz / d) * push;
          }
        }
      }
      this.res[0] = nx;
      this.res[1] = nz;
      return this.res;
    }

    animate(dt, t) {
      this.animateLegs();
      const walk = this.walk, ph = this.phase * Math.PI * 2;
      const idle = 1 - G.clamp(walk * 1.4, 0, 1);
      // sleeping: neck and head sink down, eyes close, slow deep breathing
      this.sleepAmt = G.damp(this.sleepAmt, this.sleeping ? 1 : 0, 1.5, dt);
      const sl = this.sleepAmt, awake = 1 - sl;
      this.body.position.y = Math.cos(ph * 2) * 0.06 * walk + Math.sin(t * 1.4) * 0.03 * idle * awake + Math.sin(t * 0.9) * 0.07 * sl;
      this.body.rotation.z = Math.sin(ph) * 0.008 * walk;

      let roar = 0;
      if (this.roarT < this.roarDur) {
        this.roarT += dt;
        const k = this.roarT / this.roarDur;
        roar = G.smoothstep(0, 0.15, k) * (1 - G.smoothstep(0.7, 1, k));
      }
      this.steerVis = G.damp(this.steerVis, this.ctl.steer, 2.2, dt);
      const look = this.noise(t * 0.09, 3.7) * 0.8 * idle * awake;
      const lookP = this.noise(5.1, t * 0.07) * 0.09 * idle * awake;
      const yawTotal = -this.steerVis * 0.6 + look;
      let shake = 0;
      if (this.shakeT > 0) { this.shakeT -= dt; shake = Math.sin(this.shakeT * 24) * Math.min(1, this.shakeT * 2.5); }
      const nN = this.neck.length;
      for (let i = 0; i < nN; i++) {
        const j = this.neck[i];
        j.rotation.y = yawTotal * D.NECK_W[i] + (i >= nN - 2 ? shake * 0.07 : 0);
        j.rotation.x = G.lerp(j.userData.base, i === 0 ? 0.1 : 0.085, sl) + Math.sin(ph * 2 - i * 0.35) * 0.006 * walk - roar * 0.04 + lookP;
      }
      this.head.rotation.x = this.head.userData.base - roar * 0.5 + Math.sin(ph * 2) * 0.02 * walk + sl * 0.35;
      this.head.rotation.y = yawTotal * 0.1 + shake * 0.32;
      this.jaw.rotation.x = roar * 0.55;
      for (let i = 0; i < this.tail.length; i++) {
        const j = this.tail[i];
        j.rotation.y = j.userData.yaw + Math.sin(ph - i * 0.55) * (0.02 + i * 0.011) * walk + Math.sin(t * 0.8 - i * 0.45) * 0.025 * idle * (0.3 + 0.7 * awake) + this.steerVis * 0.025;
        j.rotation.x = j.userData.base + Math.sin(ph * 2 - i * 0.4) * 0.006 * walk;
      }
      this.blinkT -= dt;
      const ey = sl > 0.5 || this.blinkT < 0.13 ? 0.12 : 1;
      if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 4;
      this.eyes[0].scale.y = this.eyes[1].scale.y = ey;
      if (this.wheel) {
        this.wheel.rotation.z = this.ctl.steer * 2.6;
        this.lever.rotation.x = G.damp(this.lever.rotation.x, -0.55 + this.ctl.gear * 0.367, 10, dt);
        this.flag.rotation.y = Math.sin(t * 5.3) * 0.22 + Math.sin(t * 8.1) * 0.08;
      }
    }

    animateLegs() {
      const S = this.stride, duty = 0.7, lift = 0.55, s = this.s;
      for (const L of this.legs) {
        const u = (this.phase + L.off) % 1;
        let fz, fy = 0;
        if (u < duty) fz = S * (0.5 - u / duty);
        else {
          const k = (u - duty) / (1 - duty);
          fz = S * (-0.5 + G.smoothstep(0, 1, k));
          fy = Math.sin(k * Math.PI) * lift;
        }
        fz *= this.walk;
        fy *= this.walk;
        if (u < L.prevU && this.walk > 0.3 && this.onStep) {
          const lx = L.x, lz = L.z + S * 0.5 * this.walk;
          this.onStep(this, this.x + (lx * this.ch + lz * this.sh) * s, this.z + (-lx * this.sh + lz * this.ch) * s);
        }
        L.prevU = u;
        this.solveLeg(L, fz, -(L.y - D.FOOT_H) + fy + L.gOff, fy);
      }
    }

    // 2-bone IK in the leg's side plane
    solveLeg(L, tz, ty, lift) {
      const L1 = L.L1, L2 = L.L2;
      const d = G.clamp(Math.hypot(tz, ty), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.001);
      const phi = Math.atan2(tz, -ty);
      const alpha = Math.acos(G.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const beta = Math.PI - Math.acos(G.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
      let thigh, shin;
      if (L.front) { thigh = phi - alpha; shin = thigh + beta; }
      else { thigh = phi + alpha; shin = thigh - beta; }
      L.hip.rotation.x = -thigh;
      L.knee.rotation.x = -(shin - thigh);
      L.foot.rotation.x = shin + lift * 0.4;
    }

    buildReins() {
      const geo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
      this.reins = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0x8b6a3e }), 2 * (REIN_SEGS + 1));
      this.reins.frustumCulled = false;
      this.reins.castShadow = true;
    }
    setSeg(i, a, b, r) {
      _dir.subVectors(b, a);
      const len = _dir.length();
      if (len < 1e-5) { _mat.makeScale(0, 0, 0); this.reins.setMatrixAt(i, _mat); return; }
      _q.setFromUnitVectors(UP, _dir.multiplyScalar(1 / len));
      _mid.addVectors(a, b).multiplyScalar(0.5);
      _sc.set(r, len, r);
      _mat.compose(_mid, _q, _sc);
      this.reins.setMatrixAt(i, _mat);
    }
    // two ropes: wheel drum -> pulley on the front rail -> rings of the bridle (the pulled side is tight)
    updateReins() {
      let i = 0;
      for (const side of [1, -1]) {
        _a.set(D.HELM.x + side * 0.22, 0.86, D.HELM.z + 0.2);
        this.deck.localToWorld(_a);
        _b.set(side * 0.45, 1.02, D.DECK.zMax - 0.1);
        this.deck.localToWorld(_b);
        (side > 0 ? this.ringL : this.ringR).getWorldPosition(_c);
        this.setSeg(i++, _a, _b, 0.035);
        const sag = 0.25 + 0.45 * (1 + side * this.ctl.steer);
        _ctrl.addVectors(_b, _c).multiplyScalar(0.5);
        _ctrl.y -= sag * 2;
        _p0.copy(_b);
        for (let k = 1; k <= REIN_SEGS; k++) {
          const tt = k / REIN_SEGS, u = 1 - tt;
          _p1.set(
            u * u * _b.x + 2 * u * tt * _ctrl.x + tt * tt * _c.x,
            u * u * _b.y + 2 * u * tt * _ctrl.y + tt * tt * _c.y,
            u * u * _b.z + 2 * u * tt * _ctrl.z + tt * tt * _c.z
          );
          this.setSeg(i++, _p0, _p1, 0.035);
          _p0.copy(_p1);
        }
      }
      this.reins.instanceMatrix.needsUpdate = true;
    }
  }

  G.Dino = Dino;
})();
