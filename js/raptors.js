/* Argentino – Dino Ride · the raptor pack: friendly raptors roam the valley and greet the kid.
   The big raptor is shy at first – pet it three times and it trusts you; then you can ride it. */
(function () {
  'use strict';
  const G = window.G;
  const W = G.WORLD;
  const R = G.RAPTOR;
  const KID_BOUND = W.BOUND_R + 12; // same as the kid on foot: the ridden raptor can go to the waterfall
  const TRUST_NEEDED = 3;

  // ---------- floating hearts when you pet a raptor ----------
  class Hearts {
    constructor(scene) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      ctx.beginPath();
      ctx.moveTo(32, 56);
      ctx.bezierCurveTo(10, 40, 2, 26, 12, 14);
      ctx.bezierCurveTo(20, 4, 30, 8, 32, 18);
      ctx.bezierCurveTo(34, 8, 44, 4, 52, 14);
      ctx.bezierCurveTo(62, 26, 54, 40, 32, 56);
      ctx.closePath();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ff4f7a';
      ctx.fill();
      const tex = new THREE.CanvasTexture(c);
      this.items = [];
      for (let i = 0; i < 30; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
        s.visible = false;
        s.renderOrder = 6;
        scene.add(s);
        this.items.push({ s, life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vz: 0, size: 1, ph: 0 });
      }
      this.next = 0;
    }
    emit(x, y, z, n, size) {
      for (let k = 0; k < n; k++) {
        const it = this.items[this.next];
        this.next = (this.next + 1) % this.items.length;
        const a = Math.random() * Math.PI * 2, sp = 0.25 + Math.random() * 0.5;
        Object.assign(it, { life: 1.4 + Math.random() * 0.6, x, y: y + Math.random() * 0.2, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, size: size * (0.7 + Math.random() * 0.5), ph: Math.random() * 6 });
        it.max = it.life;
        it.s.visible = true;
      }
    }
    update(dt) {
      for (const it of this.items) {
        if (it.life <= 0) continue;
        it.life -= dt;
        if (it.life <= 0) { it.s.visible = false; continue; }
        const k = 1 - it.life / it.max;
        it.x += it.vx * dt;
        it.z += it.vz * dt;
        it.s.position.set(it.x + Math.sin(k * 6 + it.ph) * 0.12, it.y + k * 1.3, it.z);
        it.s.scale.setScalar(it.size * (0.5 + Math.min(1, k * 4) * 0.5));
        it.s.material.opacity = Math.min(1, it.life * 2);
      }
    }
  }

  // ---------- one raptor: walking, running, hopping, swimming, little gestures ----------
  class Raptor {
    constructor(o) {
      this.big = !!o.big;
      this.s = o.scale;
      this.pal = R.PALETTES[o.palette];
      this.voice = o.voice || 1;
      R.build(this, this.pal, this.big);
      this.root.scale.setScalar(this.s);
      this.radius = 0.42 * this.s;
      this.walkSpeed = this.big ? 1.9 : 1.5;
      this.runSpeed = this.big ? 6.4 : 6.9; // the little ones are quick: they keep up with the big dino
      this.headW = new THREE.Vector3();
      this.res = [0, 0];
      this.lookObj = { x: 0, y: 0, z: 0 };
      this.goalObj = { x: 0, z: 0, speed: 0, arrive: 0.5, face: null };
      this.reset();
    }
    reset() {
      this.x = 0; this.z = 0; this.heading = 0; this.prevH = 0; this.speed = 0; this.yawRate = 0;
      this.y = 0; this.jy = 0; this.vy = 0; this.snap = true;
      this.goal = null; this.look = null; this.ctl = null;
      this.ridden = false; this.sleeping = false; this.idleT = 0; this.zzzT = Math.random();
      this.swim = 0; this.depth = -Infinity; this.atEdge = false;
      this.mode = 'pack'; this.actT = 1 + Math.random() * 2; this.petCD = 0; this.roarT = -1;
      this.smellT = 0; this.fleeT = 0; this.fleeX = 0; this.fleeZ = 0; this.fleeTX = 0; this.fleeTZ = 0;
      this.greetA = 0; this.play = null; this.playT = Math.random() * 3;
      this.a = { phase: Math.random(), walk: 0, nodT: 0, tiltT: 0, tiltDir: 1, mouthT: 0, wagT: 0, spinT: 0, shakeT: 0, blinkT: 1 + Math.random() * 3, sleep: 0, lookYaw: 0, lookPitch: 0, turn: 0, stepU: [0, 0] };
      this.lids.visible = false;
    }
    place(x, z, h) {
      this.x = x; this.z = z; this.heading = this.prevH = h || 0;
      this.speed = 0; this.jy = 0; this.vy = 0; this.snap = true;
    }
    nod() { this.a.nodT = 0.8; }
    tilt() { this.a.tiltT = 1.3; this.a.tiltDir = Math.random() < 0.5 ? 1 : -1; }
    wag() { this.a.wagT = 1.6; }
    spin() { this.a.spinT = 0.8; }
    shake() { this.a.shakeT = 0.7; } // "eww!" – shaking the head
    chirp(events, pitch) {
      this.a.mouthT = 0.35;
      events.push({ type: 'chirp', r: this, pitch: (pitch || 1) * this.voice });
    }
    hop(h) { if (this.jy <= 0.001 && this.swim < 0.5) this.vy = Math.sqrt(2 * 16 * (h || 0.35) * this.s); }
    seatWorld(out) { return this.body.localToWorld(out.copy(R.SEAT)); }
    goTo(x, z, speed, arrive, face) {
      const g = this.goalObj;
      g.x = x; g.z = z; g.speed = speed; g.arrive = arrive; g.face = face === undefined ? null : face;
      this.goal = g;
    }
    lookAt(x, y, z) {
      const l = this.lookObj;
      l.x = x; l.y = y; l.z = z;
      this.look = l;
    }

    update(dt, t, env, events) {
      const s = this.s;
      let want = 0;
      if (this.ridden) {
        const c = this.ctl;
        if (c) {
          const top = c.sprint ? this.runSpeed * 1.45 : this.runSpeed;
          want = c.throttle > 0.15 ? top * Math.min(1, c.throttle * 1.15) : c.throttle < -0.15 ? -1.8 : 0;
          this.yawRate = G.damp(this.yawRate, -c.turn * (2.7 - Math.min(1.3, Math.abs(this.speed) * 0.13)), 10, dt);
          if (c.jump) this.hop(0.85);
        } else this.yawRate = G.damp(this.yawRate, 0, 10, dt);
        this.heading = G.wrapAngle(this.heading + this.yawRate * dt);
      } else if (this.goal && !this.sleeping) {
        const g = this.goal, dx = g.x - this.x, dz = g.z - this.z, d = Math.hypot(dx, dz);
        let wantH = this.heading;
        if (d > g.arrive) {
          wantH = Math.atan2(dx, dz);
          want = Math.min(g.speed, this.walkSpeed * 0.45 + (d - g.arrive) * 1.6);
        } else if (g.face !== null) wantH = g.face;
        const diff = G.angleDiff(this.heading, wantH), mt = (this.big ? 3.4 : 5) * dt;
        this.heading = G.wrapAngle(this.heading + G.clamp(diff, -mt, mt));
        if (Math.abs(diff) > 1.2) want *= 0.25;
      }
      if (this.swim > 0.5) want *= 0.5;
      const acc = Math.abs(want) > Math.abs(this.speed) ? (this.big ? 6 : 8) : 10;
      this.speed = G.moveToward(this.speed, want, acc * dt);
      const p = this.collide(this.x + Math.sin(this.heading) * this.speed * dt, this.z + Math.cos(this.heading) * this.speed * dt, env);
      const vel = Math.hypot(p[0] - this.x, p[1] - this.z) / dt;
      this.x = p[0];
      this.z = p[1];
      // ground or water (deep water: swim), hops
      const w = env.world, gh = w.heightAt(this.x, this.z), lvl = w.waterLevelAt(this.x, this.z);
      this.depth = lvl - gh;
      const deep = this.depth > 0.7 * s;
      this.swim = G.damp(this.swim, deep ? 1 : 0, 4, dt);
      const floor = deep ? lvl - 0.72 * s : gh;
      this.y = this.snap ? floor : G.damp(this.y, floor, 10, dt);
      if (this.vy !== 0 || this.jy > 0) {
        this.vy -= 16 * dt;
        this.jy += this.vy * dt;
        if (this.jy <= 0) {
          this.jy = 0;
          this.vy = 0;
          if (this.ridden) events.push({ type: 'land', r: this });
        }
      }
      this.idleT = vel < 0.15 && !this.ridden ? this.idleT + dt : 0;
      this.pose(dt, t, vel, events);
      this.snap = false;
    }

    // push out of trees, rocks, the island, dino legs, other raptors and the kid; stay inside the valley
    collide(nx, nz, env) {
      const rad = this.radius, obs = env.obstacles;
      const push = (x, z, rr) => {
        const dx = nx - x, dz = nz - z;
        if (dx > rr || dx < -rr || dz > rr || dz < -rr) return;
        const d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) return;
        const d = Math.sqrt(d2) || 1e-4;
        nx = x + (dx / d) * rr;
        nz = z + (dz / d) * rr;
      };
      for (let it = 0; it < 2; it++) {
        for (let k = 0; k < obs.length; k++) {
          const o = obs[k];
          push(o.x, o.z, (o.kind === 'tree' ? 0.55 : o.r) + rad);
        }
        for (const c of env.legs) push(c.x, c.z, c.r + rad);
        for (const o of env.raptors) if (o !== this) push(o.x, o.z, o.radius + rad);
        if (env.kid && !this.ridden) push(env.kid.x, env.kid.z, 0.3 + rad);
        const B = this.ridden ? KID_BOUND : W.BOUND_R - 2, r = Math.hypot(nx, nz), world = env.world;
        const ok = (x, z) => Math.hypot(x, z) <= B || (this.ridden && !!world && world.inBay(x, z)); // ridden: into the island's bay
        this.atEdge = !ok(nx, nz);
        if (this.atEdge) {
          const pr = Math.hypot(this.x, this.z);
          if (!ok(this.x, this.z)) { if (r > pr) { nx *= pr / r; nz *= pr / r; } } // still out there (you just got off): it walks back by itself
          else if (pr > B) { // in the bay: its sides are walls
            if (ok(nx, this.z)) nz = this.z;
            else if (ok(this.x, nz)) nx = this.x;
            else { nx = this.x; nz = this.z; }
          } else { nx *= B / r; nz *= B / r; }
        }
      }
      this.res[0] = nx;
      this.res[1] = nz;
      return this.res;
    }

    pose(dt, t, vel, events) {
      const a = this.a, s = this.s, v = vel / s; // model units per second
      const run = G.clamp((v - 2.4) / 3, 0, 1);
      a.walk = G.damp(a.walk, G.clamp(v / 0.7, 0, 1), 6, dt);
      a.sleep = G.damp(a.sleep, this.sleeping ? 1 : 0, 2.2, dt);
      a.turn = G.damp(a.turn, G.angleDiff(this.prevH, this.heading) / dt, 8, dt);
      this.prevH = this.heading;
      const stride = 0.42 + 0.5 * run, duty = 0.62 - 0.22 * run;
      a.phase = (a.phase + (v * dt * duty) / stride) % 1;
      const crouch = 0.36 * a.sleep;
      const hipY = R.HIP - crouch - 0.03 * a.walk * (1 + run) + Math.cos(a.phase * Math.PI * 4) * 0.02 * a.walk * (1 + run);
      const tuck = this.jy > 0.01 ? Math.min(0.22, (this.jy / s) * 0.6) : 0;
      for (let i = 0; i < 2; i++) {
        const L = this.legs[i], u = (a.phase + i * 0.5) % 1;
        let fz, lift;
        if (this.swim > 0.5) {
          fz = Math.sin(t * 7 + i * Math.PI) * 0.22;
          lift = 0.15 + Math.cos(t * 7 + i * Math.PI) * 0.1;
        } else if (u < duty) {
          fz = stride * (0.5 - u / duty) * a.walk;
          lift = 0;
        } else {
          const k = (u - duty) / (1 - duty);
          fz = stride * (-0.5 + G.smoothstep(0, 1, k)) * a.walk;
          lift = Math.sin(k * Math.PI) * (0.1 + 0.14 * run) * a.walk;
        }
        R.solveLeg(L, hipY, fz + 0.03, R.TOE_Y + lift + tuck);
        if (this.ridden && u < a.stepU[i] && a.walk > 0.4 && this.swim < 0.5 && this.jy <= 0) events.push({ type: 'step', r: this });
        a.stepU[i] = u;
      }
      this.body.position.y = hipY;
      this.body.rotation.x = 0.04 + 0.13 * run + 0.1 * a.sleep - (this.jy > 0.01 ? 0.12 : 0);
      // look at something (the kid, the big dino's terrace), nod, tilt the head, open the mouth
      let ly = 0, lp = 0;
      if (this.look && a.sleep < 0.5) {
        const dx = this.look.x - this.x, dz = this.look.z - this.z, dy = this.look.y - (this.y + 1.45 * s);
        ly = G.clamp(G.angleDiff(this.heading, Math.atan2(dx, dz)), -1.1, 1.1) * (1 - run);
        lp = G.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.9) * (1 - run);
      }
      a.lookYaw = G.damp(a.lookYaw, ly, 6, dt);
      a.lookPitch = G.damp(a.lookPitch, lp, 6, dt);
      if (a.nodT > 0) a.nodT -= dt;
      const nod = a.nodT > 0 ? Math.abs(Math.sin((1 - a.nodT / 0.8) * Math.PI * 2)) * 0.45 : 0;
      if (a.tiltT > 0) a.tiltT -= dt;
      const tilt = a.tiltT > 0 ? Math.min(1, (1.3 - a.tiltT) / 0.25, a.tiltT / 0.25) * 0.5 * a.tiltDir : 0;
      const idle = 1 - a.walk;
      if (a.shakeT > 0) a.shakeT -= dt;
      const shake = a.shakeT > 0 ? Math.sin(t * 34) * 0.5 * Math.min(1, a.shakeT * 4) : 0;
      this.neck.rotation.x = -0.12 * run + 1.05 * a.sleep - a.lookPitch * 0.35 + nod * 0.45;
      this.head.rotation.set(
        -a.lookPitch * 0.65 + nod * 0.55 + 0.35 * a.sleep + Math.sin(t * 1.7 + this.x) * 0.04 * idle,
        a.lookYaw + Math.sin(t * 0.8 + this.z) * 0.25 * idle * (this.look ? 0.25 : 1) * (1 - a.sleep) + shake,
        tilt);
      if (a.mouthT > 0) a.mouthT -= dt;
      this.jaw.rotation.x = a.mouthT > 0 ? Math.sin((a.mouthT / 0.35) * Math.PI) * 0.5 : run * 0.15;
      if (a.wagT > 0) a.wagT -= dt;
      const wag = a.wagT > 0 ? Math.sin(t * 16) * 0.35 * Math.min(1, a.wagT * 2) : 0;
      for (let i = 0; i < 3; i++) {
        const tg = this.tail[i];
        tg.rotation.y = Math.sin(t * 2.2 - i * 0.8 + this.x) * (0.08 + 0.05 * i) * (1 - run * 0.6) + wag * (0.5 + i * 0.3) + 0.5 * a.sleep - G.clamp(a.turn, -3, 3) * 0.1 * (i + 1);
        tg.rotation.x = -0.06 * run + (i === 0 ? 0.06 : 0.02) * idle + 0.1 * a.sleep;
      }
      a.blinkT -= dt;
      if (a.blinkT < 0) a.blinkT = 2 + Math.random() * 3.5;
      this.lids.visible = a.sleep > 0.5 || a.blinkT < 0.12;
      let spin = 0;
      if (a.spinT > 0) {
        a.spinT -= dt;
        spin = a.spinT > 0 ? (1 - a.spinT / 0.8) * Math.PI * 2 : 0;
      }
      this.root.position.set(this.x, this.y + this.jy, this.z);
      this.root.rotation.set(0, this.heading + spin, 0);
      this.root.updateMatrixWorld(true);
      this.head.getWorldPosition(this.headW);
    }
  }

  // ---------- the pack ----------
  const FOLLOW = [[-1.4, -1.6], [1.4, -1.6], [-0.9, -3.0], [0.9, -3.0], [0, -4.3]]; // behind the leader (side, forward)
  const ALONG_RIDER = [[-1.8, 0.6], [1.8, 0.6], [-2.6, -1.6], [2.6, -1.6], [0, -3.0]];
  const ALONG_DINO = [[-7.5, 3], [7.5, 3], [-8.5, -5], [8.5, -5], [-6.5, -11]];

  class RaptorPack {
    constructor(scene, world) {
      this.world = world;
      this.big = new Raptor({ big: true, palette: 'purple', scale: 1.25, voice: 0.62 });
      this.small = [];
      const pals = ['green', 'blue', 'orange', 'green', 'blue'];
      for (let i = 0; i < 5; i++) this.small.push(new Raptor({ palette: pals[i], scale: 0.52 + (i % 3) * 0.04, voice: 1.05 + (i % 3) * 0.12 }));
      this.raptors = [this.big].concat(this.small);
      for (const r of this.raptors) scene.add(r.root);
      this.hearts = new Hearts(scene);
      this.events = [];
      this.legs = [];
      this.kidC = { x: 0, z: 0 };
      this.env = { world, obstacles: world.obstacles, legs: this.legs, raptors: this.raptors, kid: null };
      this.reset();
    }
    reset() {
      const H = W.RAPTOR_HOME;
      this.trust = 0;
      this.trusted = false;
      this.met = false;
      this.seen = false;
      this.rider = null;
      this.roam = null;
      this.roamWait = 2;
      this.roamStuck = 0;
      for (const r of this.raptors) r.reset();
      this.big.place(H.x, H.z, 0.6);
      this.small.forEach((r, i) => {
        const a = (i / 5) * Math.PI * 2;
        r.place(H.x + Math.cos(a) * 3.2, H.z + Math.sin(a) * 3.2, a);
      });
      if (this.big.saddle) this.big.saddle.visible = false;
    }

    // c: {kid: world position of the kid on foot or null, kidOnDino, dino, dinos, night, rideCtl, zzz}
    update(dt, t, c) {
      const ev = this.events, B = this.big, kid = c.kid, dino = c.dino;
      ev.length = 0;
      // dino legs are in the way; walking dinos push the raptors aside with their whole body
      this.legs.length = 0;
      for (const d of c.dinos) {
        d.legCircles(this.legs);
        if (Math.abs(d.speed) > 0.5) {
          const p = [0, 0];
          for (const C of d.colliders) {
            d.toWorld(C[0], C[1], p);
            this.legs.push({ x: p[0], z: p[1], r: C[2] * 1.15 * d.s });
          }
        }
      }
      if (kid) { this.kidC.x = kid.x; this.kidC.z = kid.z; }
      this.env.kid = kid ? this.kidC : null;
      const night = c.night > 0.7;

      // ---- the big raptor (leader) ----
      if (B.ridden) {
        B.ctl = c.rideCtl;
        B.goal = null;
        B.look = null;
        B.mode = 'ridden';
      } else {
        B.ctl = null;
        const dk = kid ? Math.hypot(B.x - kid.x, B.z - kid.z) : 1e9;
        if (kid && dk < (this.trusted ? 90 : 32) && !(B.sleeping && dk > 3.5)) {
          // curious: comes closer, but keeps a shy distance until it trusts you
          const want = this.trusted ? 2.3 : 3.4 - this.trust * 0.35;
          this.approach(B, kid.x, kid.z, want, dk > 10 ? B.runSpeed * 0.75 : B.walkSpeed * 1.3, 0);
          B.lookAt(kid.x, kid.y + 1.3, kid.z);
          B.mode = 'kid';
        } else if (this.trusted && c.kidOnDino && dino) {
          // your raptor waits next to the rope ladder and keeps up when the big dino walks
          const out = dino.ladderOut, x = dino.x + out.x * 7.5 - dino.sh * 1.5, z = dino.z + out.z * 7.5 - dino.ch * 1.5;
          const d = Math.hypot(x - B.x, z - B.z);
          B.goTo(x, z, Math.min(B.runSpeed, Math.abs(dino.speed) + 1.2 + d * 0.8), 0.8, dino.heading);
          B.lookAt(dino.x, dino.groundY + 11.5, dino.z);
          B.mode = 'dino';
        } else {
          this.roamLeader(dt, c);
          B.mode = 'roam';
        }
      }

      // ---- the little raptors ----
      this.small.forEach((r, i) => {
        const dk = kid ? Math.hypot(r.x - kid.x, r.z - kid.z) : 1e9;
        const dd = dino ? Math.hypot(r.x - dino.x, r.z - dino.z) : 1e9;
        let mode = 'pack';
        if (this.rider) mode = 'ride';
        else if (kid && dk < (r.mode === 'kid' ? 45 : 28) && !(r.sleeping && dk > 3.5)) mode = 'kid'; // sleepers only wake up when you come close
        else if (c.kidOnDino && dino && this.trusted) mode = 'dino';
        else if (c.kidOnDino && dino && dd < 28) mode = 'cheer';
        if (mode === 'kid' && r.mode !== 'kid') r.greetA = Math.atan2(r.x - kid.x, r.z - kid.z) + (i - 2) * 0.55;
        r.mode = mode;
        r.look = null;
        if (mode === 'ride') {
          const S = ALONG_RIDER[i], h = this.rider.heading;
          const x = this.rider.x + Math.cos(h) * S[0] + Math.sin(h) * S[1], z = this.rider.z - Math.sin(h) * S[0] + Math.cos(h) * S[1];
          const d = Math.hypot(x - r.x, z - r.z);
          r.goTo(x, z, Math.min(r.runSpeed * 1.35, Math.abs(this.rider.speed) + d * 1.6 + 0.5), 0.4, h);
          if (Math.abs(this.rider.speed) < 0.5) {
            const seat = this.rider.seatWorld(this.tmp || (this.tmp = new THREE.Vector3()));
            r.lookAt(seat.x, seat.y + 0.8, seat.z); // look up at the kid on the big raptor
          }
        } else if (mode === 'kid') {
          r.greetA += dt * 0.06 * (i % 2 ? 1 : -1);
          // leave a gap in the circle where the big raptor stands, so you can walk up to it
          if (!B.ridden && Math.hypot(B.x - kid.x, B.z - kid.z) < 8) {
            const ab = Math.atan2(B.x - kid.x, B.z - kid.z), diff = G.angleDiff(ab, r.greetA);
            if (Math.abs(diff) < 0.8) r.greetA = ab + (diff < 0 ? -0.8 : 0.8);
          }
          const rad = 1.8 + (i % 2) * 0.8 + r.radius, x = kid.x + Math.sin(r.greetA) * rad, z = kid.z + Math.cos(r.greetA) * rad;
          const d = Math.hypot(x - r.x, z - r.z);
          r.goTo(x, z, d > 6 ? r.runSpeed * 0.8 : d > 1.5 ? r.walkSpeed * 1.7 : r.walkSpeed, 0.35, Math.atan2(kid.x - r.x, kid.z - r.z));
          r.lookAt(kid.x, kid.y + 1.2, kid.z);
          if (!this.met && dk < 4) {
            this.met = true;
            ev.push({ type: 'meet' });
          }
        } else if (mode === 'dino') {
          const S = ALONG_DINO[i], h = dino.heading;
          const x = dino.x + Math.cos(h) * S[0] + Math.sin(h) * S[1], z = dino.z - Math.sin(h) * S[0] + Math.cos(h) * S[1];
          const d = Math.hypot(x - r.x, z - r.z);
          r.goTo(x, z, Math.min(r.runSpeed, Math.abs(dino.speed) + 1 + d * 1.2), 0.8, h);
          if (Math.abs(dino.speed) < 0.5) r.lookAt(dino.x, dino.groundY + 11.5, dino.z);
        } else if (mode === 'cheer') {
          // stop and look up at the big dino's terrace
          r.goTo(r.x, r.z, 0, 0.5, Math.atan2(dino.x - r.x, dino.z - r.z));
          r.lookAt(dino.x, dino.groundY + 11.5, dino.z);
        } else {
          this.packMember(r, i, dt, night);
        }
      });
      if (!this.seen && !this.met && c.kidOnDino && dino && Math.hypot(B.x - dino.x, B.z - dino.z) < 40) {
        this.seen = true;
        ev.push({ type: 'seen' });
      }

      // ---- Rexi tooted: a startled squawk and a hop, a head shake, and off they run for a moment ----
      for (const r of this.raptors) {
        if (r.smellT > 0) {
          r.smellT -= dt;
          if (r.smellT <= 0) {
            r.sleeping = false;
            r.chirp(ev, r.big ? 0.78 : 0.86);
            r.hop(r.big ? 0.4 : 0.5);
            r.shake();
            if (!r.ridden) { // the one you ride only jumps (it does not run off with you)
              const ang = Math.atan2(r.x - r.fleeX, r.z - r.fleeZ) + (Math.random() - 0.5) * 0.9, dist = 8 + Math.random() * 4;
              r.fleeTX = r.x + Math.sin(ang) * dist;
              r.fleeTZ = r.z + Math.cos(ang) * dist;
              r.fleeT = 1.8 + Math.random() * 0.8;
            }
          }
        }
        if (r.fleeT > 0) {
          r.fleeT -= dt;
          r.goTo(r.fleeTX, r.fleeTZ, r.runSpeed, 0.6);
          r.look = null;
          r.sleeping = false;
          if (r.fleeT <= 0) { r.shake(); r.actT = 0.6; } // stop, "eww" – and back to what it was doing
        }
      }

      // ---- little gestures while greeting or cheering, roar answers, sleeping ----
      for (const r of this.raptors) {
        if (r.petCD > 0) r.petCD -= dt;
        if (r.roarT > 0) {
          r.roarT -= dt;
          if (r.roarT <= 0) { r.sleeping = false; r.chirp(ev, 0.9); r.hop(0.4); }
        }
        const nearKid = kid && Math.hypot(r.x - kid.x, r.z - kid.z) < 3.5;
        const g = r.goal, mustMove = g && Math.hypot(g.x - r.x, g.z - r.z) > g.arrive + 2.5;
        if (r.ridden || nearKid || mustMove || c.night < 0.6) r.sleeping = false;
        else if (night && r.idleT > 2.5) r.sleeping = true;
        if (r.sleeping) {
          r.zzzT -= dt;
          if (r.zzzT <= 0 && c.zzz) {
            r.zzzT = 1.4 + Math.random() * 0.6;
            c.zzz.emit(r.headW.x, r.headW.y + 0.25 * r.s, r.headW.z, 0.3 + 0.35 * r.s);
          }
          continue;
        }
        const social = r.mode === 'kid' || r.mode === 'cheer' || (r.mode === 'ride' && !r.big) || (r === B && B.mode === 'kid');
        if (!social || r.ridden || Math.abs(r.speed) > 0.4) continue;
        r.actT -= dt;
        if (r.actT > 0) continue;
        r.actT = (r.mode === 'cheer' ? 0.9 : 1.6) + Math.random() * 2.4;
        const k = Math.random();
        if (r === B && !this.trusted) { if (k < 0.5) r.tilt(); else if (k < 0.8) r.nod(); else r.chirp(ev, 1); continue; }
        if (k < 0.32) r.nod();
        else if (k < 0.58) { r.hop(r.mode === 'cheer' ? 0.5 : 0.35); if (Math.random() < 0.5) r.chirp(ev, 1.15); }
        else if (k < 0.76) r.tilt();
        else if (k < 0.9) r.chirp(ev, 1);
        else r.wag();
      }

      for (const r of this.raptors) r.update(dt, t, this.env, ev);
      this.hearts.update(dt);
    }

    // the leader wanders from place to place; stops to look when the big dino comes by, sleeps at night
    roamLeader(dt, c) {
      const B = this.big, dino = c.dino;
      B.look = null;
      if (c.night > 0.7) { B.goal = null; this.roam = null; return; }
      if (c.kidOnDino && dino && Math.hypot(B.x - dino.x, B.z - dino.z) < 30) {
        B.goTo(B.x, B.z, 0, 0.5, Math.atan2(dino.x - B.x, dino.z - B.z));
        B.lookAt(dino.x, dino.groundY + 11.5, dino.z);
        return;
      }
      if (this.roam) {
        const d = Math.hypot(B.x - this.roam.x, B.z - this.roam.z);
        this.roamStuck = Math.abs(B.speed) < 0.3 ? this.roamStuck + dt : 0;
        if (d < 2.5 || this.roamStuck > 5) {
          this.roam = null;
          this.roamWait = 3 + Math.random() * 6;
          B.goal = null;
        } else B.goTo(this.roam.x, this.roam.z, B.walkSpeed * 1.2, 1.5);
      } else {
        B.goal = null;
        this.roamWait -= dt;
        if (this.roamWait <= 0) {
          this.roam = this.pickRoam(B);
          this.roamStuck = 0;
        }
      }
    }
    pickRoam(B) {
      const w = this.world;
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 125;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr, d = Math.hypot(x - B.x, z - B.z);
        if (d < 25 || d > 90) continue;
        if (w.heightAt(x, z) < Math.max(W.WATER_Y, w.waterLevelAt(x, z)) + 0.4) continue;
        if (w.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < (o.kind === 'tree' ? 3 : o.r + 3))) continue;
        return { x, z };
      }
      return { x: W.RAPTOR_HOME.x, z: W.RAPTOR_HOME.z };
    }
    // little raptors trot behind the leader; when it rests they play around it (or sleep at night)
    packMember(r, i, dt, night) {
      const B = this.big;
      if (Math.abs(B.speed) > 0.5 || night) {
        const S = FOLLOW[i], h = B.heading, k = night ? 0.8 : 1;
        const x = B.x + (Math.cos(h) * S[0] + Math.sin(h) * S[1]) * k * B.s, z = B.z + (-Math.sin(h) * S[0] + Math.cos(h) * S[1]) * k * B.s;
        const d = Math.hypot(x - r.x, z - r.z);
        r.goTo(x, z, Math.min(r.runSpeed, Math.abs(B.speed) + d * 1.4), 0.5, night ? Math.atan2(B.x - r.x, B.z - r.z) : h);
        r.play = null;
        return;
      }
      r.playT -= dt;
      if (r.playT <= 0 || !r.play) {
        r.playT = 3 + Math.random() * 4;
        const a = Math.random() * Math.PI * 2, d = 2.5 + Math.random() * 4.5;
        r.play = { x: B.x + Math.cos(a) * d, z: B.z + Math.sin(a) * d, run: Math.random() < 0.35 };
      }
      r.goTo(r.play.x, r.play.z, r.play.run ? r.runSpeed * 0.7 : r.walkSpeed, 0.5);
      if (Math.hypot(r.play.x - r.x, r.play.z - r.z) < 0.8) r.lookAt(B.headW.x, B.headW.y, B.headW.z);
    }
    approach(r, px, pz, dist, speed) {
      const ang = Math.atan2(r.x - px, r.z - pz);
      r.goTo(px + Math.sin(ang) * dist, pz + Math.cos(ang) * dist, speed, 0.45, Math.atan2(px - r.x, pz - r.z));
    }

    // what the kid on foot can do right now: pet a little raptor, make friends with the big one, or ride it.
    // Among the raptors in reach, the one in front of the kid wins (yaw: the kid's facing, world space).
    pick(px, pz, yaw) {
      let best = null, bestK = Infinity;
      const fx = -Math.sin(yaw || 0), fz = -Math.cos(yaw || 0);
      for (const r of this.raptors) {
        if (r.ridden) continue;
        const dx = r.x - px, dz = r.z - pz, d = Math.hypot(dx, dz);
        const range = r === this.big ? (this.trusted ? 3.0 : 3.7) : 1.6 + r.radius;
        if (d >= range) continue;
        const behind = (1 - (dx * fx + dz * fz) / (d || 1)) / 2; // 0 = straight ahead, 1 = behind
        const k = (d / range) * (0.5 + behind) * (r === this.big ? 0.6 : 1); // the big raptor is what you are here for
        if (k < bestK) {
          bestK = k;
          best = r;
        }
      }
      if (!best) return null;
      const P = this.pickObj || (this.pickObj = {});
      P.r = best;
      P.kind = best === this.big ? (this.trusted ? 'ride' : 'befriend') : 'petRaptor';
      return P;
    }
    pet(r) {
      if (r.petCD > 0) return;
      r.petCD = 0.9;
      r.sleeping = false;
      const ev = this.events;
      if (r === this.big && !this.trusted) {
        this.trust++;
        r.nod();
        r.wag();
        r.chirp(ev, 1.15);
        this.heartsAt(r, this.trust * 2);
        if (this.trust >= TRUST_NEEDED) {
          this.trusted = true;
          r.hop(0.45);
          r.spin();
          this.heartsAt(r, 12);
          if (r.saddle) r.saddle.visible = true;
          ev.push({ type: 'trusted', r });
        } else ev.push({ type: 'trust', r, n: this.trust });
      } else {
        r.hop(r.big ? 0.3 : 0.45);
        if (!r.big) r.spin();
        r.wag();
        r.chirp(ev, 1.25);
        this.heartsAt(r, 4);
        ev.push({ type: 'petted', r });
      }
    }
    heartsAt(r, n) { this.hearts.emit(r.headW.x, r.headW.y + 0.25 * r.s, r.headW.z, n, 0.3 + 0.18 * r.s); }
    heartsText() { return '💛'.repeat(this.trust) + '🤍'.repeat(TRUST_NEEDED - this.trust); }
    mount(r) {
      r.ridden = true;
      r.sleeping = false;
      r.goal = null;
      this.rider = r;
    }
    dismount() {
      if (!this.rider) return;
      this.rider.ridden = false;
      this.rider.ctl = null;
      this.rider = null;
    }
    // the big dino's call: every raptor in earshot answers with a chirp and a hop
    hearRoar(x, z) {
      for (const r of this.raptors) if (Math.hypot(r.x - x, r.z - z) < 150) r.roarT = 0.7 + Math.random() * 1.1;
    }
    // Rexi tooted at (x, z): every raptor close enough smells it a moment later (returns how many)
    smell(x, z, range) {
      let n = 0;
      for (const r of this.raptors) {
        const d = Math.hypot(r.x - x, r.z - z);
        if (d > (range || 30) || r.smellT > 0 || r.fleeT > 0) continue;
        r.smellT = 0.25 + d * 0.02 + Math.random() * 0.25;
        r.fleeX = x;
        r.fleeZ = z;
        n++;
      }
      return n;
    }
    // for the kid's collisions on foot
    circles(out) {
      out.length = 0;
      for (const r of this.raptors) if (!r.ridden) out.push({ x: r.x, z: r.z, r: r.radius });
      return out;
    }
    // minimap dots
    marks(out) {
      out.length = 0;
      for (const r of this.raptors) out.push({ x: r.x, z: r.z, r: r.big ? 6 : 3.5, color: r.big ? (this.trusted ? '#c79bff' : '#8c70cc') : '#6fcf6a' });
      return out;
    }
  }

  G.Raptor = Raptor;
  G.RaptorPack = RaptorPack;
})();
