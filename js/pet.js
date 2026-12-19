/* Argentino – Dino Ride · Rexi, the baby T-rex. An egg waits in a straw nest on the crate by the hut's front window.
   It wiggles with every star you find and gets little cracks; once all stars are found it glows and hatches as soon
   as you come to look. Then Rexi follows you everywhere: on the terrace, down and up the rope ladder, through the
   valley, up the stairs and the spiral staircase of Treetop Island, and it rides along on the big raptor.
   F (💨) makes Rexi toot – every dino nearby squeals and runs off for a moment (the game handles the reactions).
   Rexi is remembered on the device (localStorage), also after "Play again".
   Positions: on the terrace and the ladder Rexi lives in deck space (it moves with the big dino), on foot in world space,
   like the kid. It walks along the kid's own way (a trail of points), so it gets everywhere the kid got. */
(function () {
  'use strict';
  const G = window.G;
  const PM = G.PET_MODEL;
  const KEY = 'argentino-rexi';
  const NEST = { x: -1.75, y: 0.62, z: -1.35 }; // on the crate by the hut's front window (deck space)
  const BED_SPOT = { x: 0.45, z: -3.05 }; // Rexi's sleeping place: on the floor beside your bed (deck space)
  const START = { x: 0.95, z: 0.75 }; // where Rexi waits on the terrace when a game starts (deck space)
  const FOLLOW = 1.4; // m behind you, along the way you walked
  const GAP = 0.25; // m between two trail points
  const WALK = 2.7, RUN = 5.3, DASH = 7.5, CLIMB_UP = 1.8, CLIMB_DOWN = 3.0;
  const RAD = 0.2; // body radius (terrace walls and props)
  const SWIM_D = 0.34; // water deeper than this: Rexi swims
  const SHOW_AFTER = 1.0; // s you stand still before Rexi trots round to where you can see it
  const TOOT_CD = 1.6;
  const RIDE_SEAT = new THREE.Vector3(0, 0.12, -0.3); // on the big raptor, behind the saddle (raptor body space)
  const HATCH = { cracks: [0.25, 0.85, 1.4], peep: 1.8, pop: 2.3, giggle: 3.8, jump: 4.5, jumpDur: 0.7 };
  const SHELL_REST = { p: new THREE.Vector3(0.58, -0.42, -0.12), r: new THREE.Euler(Math.PI - 0.3, 0.7, 0.25) }; // the lid on the floor (nest space)
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();

  function load() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function save(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  // ---------- a green little toot cloud (world space: it stays where it happened) ----------
  class Stink {
    constructor(scene) {
      const mats = [0xbfe58a, 0xa6d870, 0xdcef9a, 0xc9df7c].map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: 0x24300c, transparent: true, opacity: 0.6, depthWrite: false }));
      this.items = [];
      for (let i = 0; i < 40; i++) {
        const m = new THREE.Mesh(G.geo.ico(0), mats[i % mats.length]);
        m.visible = false;
        m.renderOrder = 4;
        scene.add(m);
        this.items.push({ m, life: 0, max: 1, size: 1, v: new THREE.Vector3(), spin: 0 });
      }
      this.next = 0;
      this.left = 0;
      this.emitT = 0;
      this.src = new THREE.Vector3();
      this.dir = new THREE.Vector3();
    }
    burst(src, dir) {
      this.src.copy(src);
      this.dir.copy(dir);
      this.left = 0.5;
      this.emitT = 0;
    }
    update(dt) {
      if (this.left > 0) {
        this.left -= dt;
        this.emitT -= dt;
        while (this.emitT <= 0) {
          this.emitT += 0.022;
          const it = this.items[this.next];
          this.next = (this.next + 1) % this.items.length;
          const sp = 0.4 + Math.random() * 0.8;
          it.m.position.copy(this.src);
          it.v.set(this.dir.x * sp + (Math.random() - 0.5) * 1.1, 0.3 + Math.random() * 0.5, this.dir.z * sp + (Math.random() - 0.5) * 1.1);
          it.size = 0.055 + Math.random() * 0.055;
          it.life = it.max = 1.3 + Math.random() * 0.7;
          it.spin = (Math.random() - 0.5) * 3;
          it.m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
          it.m.visible = true;
        }
      }
      for (const it of this.items) {
        if (it.life <= 0) continue;
        it.life -= dt;
        if (it.life <= 0) { it.m.visible = false; continue; }
        const k = 1 - it.life / it.max;
        it.v.multiplyScalar(Math.exp(-1.5 * dt));
        it.v.y += 0.18 * dt;
        it.m.position.addScaledVector(it.v, dt);
        it.m.rotation.y += it.spin * dt;
        it.m.scale.setScalar(Math.max(0.001, it.size * (0.6 + 2.6 * Math.sqrt(k)) * Math.min(1, (1 - k) * 2.5)));
      }
    }
  }

  class Pet {
    // opts: {force: 'egg' | 'ready' | 'hatched' (URL ?rexi=..., saved too)}
    constructor(scene, world, dino, opts) {
      opts = opts || {};
      this.scene = scene;
      this.world = world;
      this.dino = dino;
      this.m = PM.build();
      this.m.root.visible = false;
      scene.add(this.m.root);
      this.egg = PM.buildEgg();
      this.egg.group.position.set(NEST.x, NEST.y, NEST.z);
      dino.deck.add(this.egg.group);
      this.stink = new Stink(scene);
      this.events = [];
      this.trail = [];
      this.pos = new THREE.Vector3();
      this.prevPos = new THREE.Vector3();
      this.kid = { x: 0, y: 0, z: 0, deck: true, climb: false, g: false, rec: false, yaw: 0 };
      this.kidPrev = { x: 0, y: 0, z: 0, deck: true };
      this.showAt = new THREE.Vector3();
      const f = opts.force;
      if (f === 'egg' || f === 'ready' || f === 'hatched') save(f === 'egg' ? '' : f);
      this.saved = load();
      this.reset();
    }

    get hatched() { return this.state === 'pet'; }
    get canToot() { return this.state === 'pet' && this.tootCD <= 0; }

    reset() {
      this.trail.length = 0;
      this.idx = 0;
      this.mode = 'follow'; // follow | show | bed | ride | hop
      this.hop = null;
      this.ride = null;
      this.speed = 0;
      this.moveSpeed = 0;
      this.heading = 0;
      this.kidIdle = 0;
      this.noShowT = 0;
      this.atBed = false;
      this.climbing = false;
      this.lookYaw = 0;
      this.lookPitch = 0;
      this.stuckT = 0;
      this.boardT = 0;
      this.tootT = 0;
      this.tootCD = 0;
      this.tootDone = false;
      this.tootLift = 0;
      this.hatchT = 0;
      this.hatchEv = 0;
      this.wobA = 0;
      this.peepT = 2;
      this.zzzT = 1;
      this.gestT = 2;
      this.scale = 1;
      this.jy = 0;
      this.vy = 0;
      this.depth = 0;
      this.lastG = true;
      this.climbPh = 0;
      this.shellFly = null;
      this.a = { walk: 0, phase: 0, sit: 0, sleep: 0, climb: 0, swim: 0, ride: 0, dance: 0, lookYaw: 0, lookPitch: 0, tilt: 0, tiltT: 0, tiltDir: 1, wagT: 0, waveT: 0, mouthT: 0, giggleT: 0, blinkT: 2, lookAround: 0 };
      const E = this.egg;
      E.pivot.rotation.set(0, 0, 0);
      E.glow.visible = false;
      if (this.saved === 'hatched') {
        this.state = 'pet';
        this.showShells(true);
        this.setSpace(true);
        this.pos.set(START.x, 0, START.z);
        this.heading = Math.PI;
        this.visY = 0;
        this.m.root.visible = true;
      } else {
        this.state = this.saved === 'ready' ? 'ready' : 'egg';
        this.showShells(false);
        this.m.root.visible = false;
        this.setCracks(this.state === 'ready' ? 3 : 0);
      }
      this.prevPos.copy(this.pos);
      this.pose(1 / 60, 0);
    }
    // the egg in one piece, or the two halves after hatching (bottom in the nest, the lid on the floor beside the crate)
    showShells(open) {
      const E = this.egg;
      if (open) {
        E.group.attach(E.top);
        E.top.position.copy(SHELL_REST.p);
        E.top.rotation.copy(SHELL_REST.r);
      } else {
        E.center.add(E.top);
        E.top.position.set(0, 0, 0);
        E.top.rotation.set(0, 0, 0);
      }
      this.setCracks(0);
    }
    setCracks(n) { this.egg.cracks.forEach((m, i) => { m.visible = i < n; }); }

    // ---------- the egg: a wiggle for every star, cracks, then all stars: it glows and waits for you ----------
    setStars(n, total) {
      if (this.state !== 'egg') return;
      this.setCracks(n >= total ? 3 : n >= 0.9 * total ? 3 : n >= 0.6 * total ? 2 : n >= 0.3 * total ? 1 : 0);
      if (n > 0) this.wobA = 1;
    }
    // all stars found: the egg is about to hatch (returns true if there is an egg waiting for you)
    allStars() {
      if (this.state === 'egg') {
        this.state = 'ready';
        this.saved = 'ready';
        save('ready');
        this.setCracks(3);
        this.wobA = 1.4;
        this.peepT = 1.5;
      }
      return this.state === 'ready';
    }

    // ---------- Rexi's space: deck (on the terrace and the ladder) or world (on foot) ----------
    setSpace(deck) {
      this.deck = deck;
      (deck ? this.dino.deck : this.scene).add(this.m.root);
    }
    switchSpace(deck) {
      if (deck === this.deck) return;
      if (deck) { this.dino.deck.worldToLocal(this.pos); this.heading -= this.dino.heading; }
      else { this.dino.deck.localToWorld(this.pos); this.heading += this.dino.heading; }
      this.setSpace(deck);
      this.visY = this.pos.y;
      this.prevPos.copy(this.pos);
    }
    // a point (in deck or world space) in Rexi's current space
    toMine(x, y, z, deck, out) {
      out.set(x, y, z);
      if (deck !== this.deck) { if (deck) this.dino.deck.localToWorld(out); else this.dino.deck.worldToLocal(out); }
      return out;
    }
    worldPos(out) {
      out.copy(this.pos);
      if (this.deck) this.dino.deck.localToWorld(out);
      return out;
    }
    // ground under Rexi on foot, or the water surface minus SWIM_D in deeper water
    groundY(x, z) {
      const w = this.world, g = w.heightAt(x, z), lvl = w.waterLevelAt(x, z);
      this.depth = lvl - g;
      return this.depth > SWIM_D ? lvl - SWIM_D : g;
    }

    // where the kid is: deck space on the terrace and on the ladder, world space on foot; rec: a point for the trail
    readKid(p) {
      const k = this.kid, m = p.mode;
      k.climb = false;
      k.g = false;
      k.rec = false;
      k.yaw = p.yaw;
      if (m === 'walk' || m === 'helm' || m === 'scope' || m === 'sleep') {
        k.deck = true;
        k.x = p.pos.x; k.y = m === 'sleep' ? 0 : p.pos.y; k.z = p.pos.z;
        k.rec = m !== 'sleep' && p.onGround;
      } else if (m === 'climb') {
        tmp.copy(p.pos);
        this.dino.deck.worldToLocal(tmp);
        k.deck = true; k.climb = true;
        k.x = tmp.x; k.y = tmp.y; k.z = tmp.z;
        k.rec = true;
        k.yaw = p.yaw - this.dino.heading;
      } else if (m === 'ride' && p.mount) {
        k.deck = false;
        k.x = p.mount.x; k.z = p.mount.z; k.y = this.world.heightAt(k.x, k.z);
      } else {
        k.deck = false;
        k.x = p.pos.x; k.y = p.pos.y; k.z = p.pos.z;
        k.g = p.isleFloor === undefined; // on the valley's ground (or in the water), not on the island's paths and decks
        k.rec = p.onGround;
      }
      return k;
    }
    record(k) {
      const T = this.trail, L = T[T.length - 1];
      let cum = 0;
      if (L) {
        let d;
        if (L.deck === k.deck) d = Math.hypot(k.x - L.x, k.y - L.y, k.z - L.z);
        else { // onto or off the terrace: the real distance (both in world space)
          tmp.set(L.x, L.y, L.z);
          tmp2.set(k.x, k.y, k.z);
          this.dino.deck.localToWorld(L.deck ? tmp : tmp2);
          d = tmp.distanceTo(tmp2);
        }
        if (d < GAP && L.deck === k.deck) return;
        cum = L.cum + d;
      }
      T.push({ x: k.x, y: k.y, z: k.z, deck: k.deck, climb: k.climb, g: k.g, cum });
      if (T.length > 500) { T.shift(); this.idx = Math.max(0, this.idx - 1); }
    }
    // how far Rexi still has to walk to be right behind you (along your way)
    remaining(k) {
      const T = this.trail, n = T.length;
      if (this.idx >= n) return this.toMine(k.x, k.y, k.z, k.deck, tmp).distanceTo(this.pos);
      const a = T[this.idx], L = T[n - 1];
      const da = this.toMine(a.x, a.y, a.z, a.deck, tmp).distanceTo(this.pos);
      return da + (L.cum - a.cum) + (L.deck === k.deck ? Math.hypot(k.x - L.x, k.y - L.y, k.z - L.z) : 0);
    }

    // ---------- per frame ----------
    // c: {player, playing, jam, beat, zzz, hearts, sparkles, puffs, island (kid near Treetop Island), raptors}
    update(dt, t, c) {
      this.events.length = 0;
      this.beat = c.beat || 0;
      this.stink.update(dt);
      if (this.state === 'egg' || this.state === 'ready') { this.updateEgg(dt, t, c); return; }
      if (this.state === 'hatching') this.updateHatch(dt, t, c);
      else this.updatePet(dt, t, c);
      this.updateToot(dt, t, c);
      this.pose(dt, t, c);
    }

    updateEgg(dt, t, c) {
      const E = this.egg, p = c.player, ready = this.state === 'ready';
      this.wobA = Math.max(0, this.wobA - dt * 0.9);
      if (ready) {
        this.peepT -= dt;
        if (this.peepT <= 0) { // a wiggle and a little peep from inside
          this.peepT = 2.2 + Math.random() * 1.8;
          this.wobA = 1;
          this.events.push({ type: 'peep', at: E.center.getWorldPosition(new THREE.Vector3()) });
        }
        E.glow.visible = true;
        E.glow.material.opacity = 0.35 + 0.25 * Math.sin(t * 3.2);
        // you come to look: it hatches
        if (c.playing && p.mode === 'walk' && Math.hypot(p.pos.x - NEST.x, p.pos.z - NEST.z) < 1.9) this.startHatch();
      }
      const w = this.wobA * this.wobA;
      E.pivot.rotation.set(Math.cos(t * 23) * 0.07 * w, 0, Math.sin(t * 29) * 0.11 * w + (ready ? Math.sin(t * 2.1) * 0.015 : 0));
    }

    // ---------- hatching: cracks, a peep, the lid pops off, Rexi looks around, giggles and hops down to you ----------
    startHatch() {
      this.state = 'hatching';
      this.hatchT = 0;
      this.hatchEv = 0;
      this.events.push({ type: 'hatch-start' });
    }
    updateHatch(dt, t, c) {
      const E = this.egg, m = this.m, A = this.a, p = c.player, H0 = this.hatchT, H = (this.hatchT += dt);
      const at = (x) => H0 < x && H >= x;
      for (const x of HATCH.cracks) if (at(x)) { this.wobA = 1.3; this.events.push({ type: 'crack', at: E.center.getWorldPosition(new THREE.Vector3()) }); }
      if (at(HATCH.peep)) { this.wobA = 1.6; this.events.push({ type: 'peep', at: E.center.getWorldPosition(new THREE.Vector3()) }); }
      if (H < HATCH.pop) {
        this.wobA = Math.max(0, this.wobA - dt * 1.6);
        const w = 0.25 + this.wobA;
        E.pivot.rotation.set(Math.cos(t * 27) * 0.06 * w, 0, Math.sin(t * 33) * 0.1 * w);
        E.glow.material.opacity = 0.5 + 0.3 * Math.sin(t * 9);
        return;
      }
      if (at(HATCH.pop)) {
        // pop! the lid flies off, Rexi is there
        E.pivot.rotation.set(0, 0, 0);
        E.glow.visible = false;
        this.setCracks(0);
        E.group.attach(E.top);
        this.shellFly = { t: 0, p0: E.top.position.clone(), r0: E.top.rotation.clone() };
        this.state = 'hatching';
        this.saved = 'hatched';
        save('hatched');
        this.setSpace(true);
        this.pos.set(NEST.x, NEST.y + 0.09, NEST.z);
        this.visY = this.pos.y;
        this.prevPos.copy(this.pos);
        tmp.set(p.pos.x - NEST.x, 0, p.pos.z - NEST.z);
        this.heading = Math.atan2(tmp.x, tmp.z) + 0.9; // looking a little away first
        this.scale = 0.55;
        this.jy = 0;
        this.vy = 2.2; // boing, up out of the shell
        m.root.visible = true;
        A.sit = 0.6;
        A.mouthT = 0.6;
        E.center.getWorldPosition(tmp2);
        this.events.push({ type: 'pop', at: tmp2.clone() });
        this.events.push({ type: 'squeak', pitch: 1.05, long: true, at: tmp2.clone(), delay: 0.25 });
      }
      // the lid: up, over and down onto the floor beside the crate
      const S = this.shellFly;
      if (S && S.t < 1) {
        S.t = Math.min(1, S.t + dt / 0.85);
        const k = S.t;
        E.top.position.lerpVectors(S.p0, SHELL_REST.p, k);
        E.top.position.y += Math.sin(k * Math.PI) * 0.75;
        E.top.rotation.set(G.lerp(S.r0.x, SHELL_REST.r.x + Math.PI * 2, k), G.lerp(S.r0.y, SHELL_REST.r.y, k), G.lerp(S.r0.z, SHELL_REST.r.z, k));
      }
      const since = H - HATCH.pop;
      // look around (where am I?), then at you
      tmp.set(p.pos.x - this.pos.x, 0, p.pos.z - this.pos.z);
      const toKid = Math.atan2(tmp.x, tmp.z);
      if (since < 1.3) A.lookAround = 1;
      else {
        A.lookAround = 0;
        this.heading = G.dampAngle(this.heading, toKid, 4, dt);
      }
      if (at(HATCH.giggle)) {
        A.giggleT = 0.9;
        A.waveT = 1.4;
        this.vy = 2.4;
        this.events.push({ type: 'giggle', at: this.worldPos(new THREE.Vector3()) });
        if (c.hearts) { m.head.getWorldPosition(tmp2); c.hearts.emit(tmp2.x, tmp2.y + 0.1, tmp2.z, 5, 0.17); }
      }
      if (at(HATCH.jump)) {
        // hop down to the floor, towards you (growing to full size on the way)
        tmp.set(p.pos.x - NEST.x, 0, p.pos.z - NEST.z).normalize();
        tmp2.set(NEST.x + tmp.x * 0.8, 0, NEST.z + tmp.z * 0.8);
        G.deckCollide(tmp2, RAD);
        this.startHop(tmp2, HATCH.jumpDur, 0.45, () => {
          this.state = 'pet';
          this.mode = 'follow';
          this.trail.length = 0;
          this.idx = 0;
          this.kidIdle = 0;
          this.events.push({ type: 'hatched' });
          this.land(c);
        });
      }
      if (this.hop) {
        this.updateHop(dt);
        this.scale = G.lerp(0.55, 1, G.smoothstep(0, 1, this.hop ? this.hop.t : 1));
      } else if (H < HATCH.jump) {
        this.scale = 0.55;
        this.pos.set(NEST.x, NEST.y + 0.09, NEST.z); // standing in the bottom half of the shell
        this.visY = this.pos.y;
      }
      this.moveSpeed = 0;
      this.a.wantSit = this.hop ? 0 : 0.6;
    }

    // ---------- every frame once hatched ----------
    updatePet(dt, t, c) {
      const p = c.player, k = this.readKid(p), K = this.kidPrev, A = this.a;
      this.tootCD -= dt;
      // you stand still? (on the terrace while the dino walks, too)
      const kidMoved = K.deck === k.deck ? Math.hypot(k.x - K.x, k.z - K.z) / dt : 9;
      K.x = k.x; K.y = k.y; K.z = k.z; K.deck = k.deck;
      this.kidIdle = kidMoved > 0.3 || p.mode === 'climb' ? 0 : this.kidIdle + dt;
      if (this.noShowT > 0) this.noShowT -= dt;
      this.prevPos.copy(this.pos);
      this.climbing = false;
      const wasDeck = this.deck;

      if (this.hop) this.updateHop(dt);
      else if (this.ride || (p.mode === 'ride' && p.mount && !(p.ride && p.ride.off))) this.updateRide(dt, p, c);
      else {
        if (k.rec) this.record(k);
        if (p.mode === 'sleep') this.toBed(dt, k, c);
        else if (this.canShow(p, k, c)) this.show(dt, k, c);
        else this.follow(dt, k, c);
      }
      // how fast Rexi really moved (for the legs)
      const moved = wasDeck === this.deck ? Math.hypot(this.pos.x - this.prevPos.x, this.pos.z - this.prevPos.z) : 0;
      this.moveSpeed = G.damp(this.moveSpeed, this.hop || this.ride ? 0 : moved / dt, 12, dt);
      // stepping up or down: smooth, like the kid
      if (!this.deck && !this.hop && Math.abs(this.pos.y - this.visY) < 0.8) this.visY = G.damp(this.visY, this.pos.y, 14, dt);
      else this.visY = this.pos.y;

      // what Rexi looks at: you (when standing around), where it goes (when walking)
      this.toMine(k.x, k.y + (p.mode === 'sleep' ? 0.6 : 1.3), k.z, k.deck, tmp);
      const dx = tmp.x - this.pos.x, dz = tmp.z - this.pos.z, dy = tmp.y - (this.visY + 0.55 * this.scale), hd = Math.hypot(dx, dz);
      const idle = this.moveSpeed < 0.3 && !this.ride && !this.hop;
      if (idle && hd > 0.3 && this.mode !== 'bed') {
        const want = Math.atan2(dx, dz), diff = G.angleDiff(this.heading, want);
        if (Math.abs(diff) > 0.9) this.heading = G.dampAngle(this.heading, want, 5, dt); // turn round to face you
        this.lookYaw = G.clamp(G.angleDiff(this.heading, want), -1.0, 1.0);
        this.lookPitch = G.clamp(Math.atan2(dy, hd), -0.4, 0.85);
      } else { this.lookYaw = 0; this.lookPitch = 0; }

      // the poses
      A.wantSit = idle && this.kidIdle > 4 && this.mode !== 'bed' ? 1 : 0;
      A.wantSleep = this.mode === 'bed' && p.lie > 0.5 && this.atBed ? 1 : 0;
      A.wantRide = this.ride && this.ride.on && !this.ride.off ? 1 : 0;
      A.wantDance = c.jam && idle ? 1 : 0;
      if (A.wantSleep > 0.5 && c.zzz) {
        this.zzzT -= dt;
        if (this.zzzT <= 0) {
          this.zzzT = 1.6 + Math.random() * 0.5;
          this.m.head.getWorldPosition(tmp);
          c.zzz.emit(tmp.x, tmp.y + 0.2, tmp.z, 0.35);
        }
      }
      // little things while waiting: tilt the head, a hop and a squeak, wag, wave at you
      if (idle && !A.wantSleep && !this.ride) {
        this.gestT -= dt;
        if (this.gestT <= 0) {
          this.gestT = 2.4 + Math.random() * 3.5;
          const r = Math.random();
          if (r < 0.3) { A.tiltT = 1.2; A.tiltDir = Math.random() < 0.5 ? 1 : -1; }
          else if (r < 0.5) { this.vy = 2.0; A.mouthT = 0.35; this.events.push({ type: 'squeak', pitch: 1.25, at: this.worldPos(new THREE.Vector3()), vol: 0.35 }); }
          else if (r < 0.75) A.wagT = 1.6;
          else if (r < 0.9) A.waveT = 1.2;
          else A.lookAround = 1.5;
        }
      }
    }

    // walk along your way; take shortcuts to newer bits of it; hop aboard by magic when left behind
    follow(dt, k, c) {
      const T = this.trail, p = c.player, dino = this.dino;
      this.mode = 'follow';
      if (this.idx > 80) { T.splice(0, this.idx - 4); this.idx = 4; }
      // a newer bit of your way right next to Rexi (you came back, or walked round it): go there directly
      const P = this.pos, rr = c.island ? 0.6 : 1.0;
      for (let j = T.length - 1; j > this.idx && j >= T.length - 160; j--) {
        const q = T[j];
        if (q.deck !== this.deck || q.climb) continue;
        const ddx = q.x - P.x, ddz = q.z - P.z;
        if (ddx * ddx + ddz * ddz > rr * rr || Math.abs(q.y - P.y) > 0.4) continue;
        if (this.deck && G.deckWall(P.x, P.z, q.x, q.z)) continue;
        this.idx = j;
        break;
      }
      let rem = this.remaining(k);
      // left behind on the ground while the dino walks off with you, or far, far away: poof, here I am!
      this.boardT = k.deck && !this.deck && Math.abs(dino.speed) > 0.4 ? this.boardT + dt : 0;
      if (rem > 32 || this.boardT > 1.2 || this.stuckT > 2.5) { this.poof(k, c); return; }
      let want = rem <= FOLLOW ? 0 : rem > 9 ? DASH : rem > 3.5 ? RUN : Math.min(WALK, (rem - FOLLOW) * 2.5 + 0.7);
      const a = T[this.idx];
      let climbing = false;
      if (a) {
        this.toMine(a.x, a.y, a.z, a.deck, tmp);
        const hz = Math.hypot(tmp.x - P.x, tmp.z - P.z), vy = tmp.y - P.y;
        climbing = a.climb && Math.abs(vy) > hz;
        if (a.climb && p.mode !== 'climb') want = Math.max(want, 1.5); // you are off the ladder: no hanging around on it
        if (climbing) want = Math.min(want, vy > 0 ? CLIMB_UP : CLIMB_DOWN);
      }
      this.climbing = climbing;
      this.speed = G.moveToward(this.speed, want, (want > this.speed ? 10 : 16) * dt);
      let move = this.speed * dt;
      const sx = P.x, sy = P.y, sz = P.z, sDeck = this.deck;
      while (move > 1e-5 && this.idx < T.length) {
        const q = T[this.idx];
        if (q.deck !== this.deck) {
          // across the edge of the terrace (you climbed up or down the ladder): only if Rexi is close to that spot
          this.toMine(q.x, q.y, q.z, q.deck, tmp);
          if (tmp.distanceTo(P) > 2.5) { this.poof(k, c); return; }
          this.switchSpace(q.deck);
        }
        const ddx = q.x - P.x, ddy = q.y - P.y, ddz = q.z - P.z, d = Math.hypot(ddx, ddy, ddz);
        if (Math.hypot(ddx, ddz) > 0.02 && !q.climb) this.heading = G.dampAngle(this.heading, Math.atan2(ddx, ddz), 12, dt);
        if (d <= move) {
          P.set(q.x, q.y, q.z);
          move -= d;
          this.idx++;
          this.lastG = q.g;
          continue;
        }
        P.x += (ddx / d) * move;
        P.y += (ddy / d) * move;
        P.z += (ddz / d) * move;
        move = 0;
        if (!this.deck && q.g && this.lastG) P.y = this.groundY(P.x, P.z); // on the valley's ground: its own height
      }
      // on the ladder: facing the dino's side; on the terrace: walls and props
      if (this.deck && climbing) this.heading = G.dampAngle(this.heading, Math.PI / 2, 10, dt);
      if (this.deck && !climbing && Math.abs(P.y) < 0.3 && !(a && a.climb)) G.deckCollide(P, RAD);
      if (!this.deck) {
        if (this.lastG && (!a || a.g)) P.y = this.groundY(P.x, P.z);
        else { const lvl = this.world.waterLevelAt(P.x, P.z); this.depth = lvl - P.y; if (this.depth > SWIM_D) P.y = lvl - SWIM_D; }
        // raptors around you are in the way, too
        for (const o of p.extraCircles) {
          const ex = P.x - o.x, ez = P.z - o.z, rr2 = o.r + RAD, d2 = ex * ex + ez * ez;
          if (d2 < rr2 * rr2 && d2 > 1e-6) { const d = Math.sqrt(d2); P.x = o.x + (ex / d) * rr2; P.z = o.z + (ez / d) * rr2; }
        }
      } else this.depth = 0;
      // walls or raptors in the way for a while: poof (see above)
      const movedD = sDeck === this.deck ? Math.hypot(P.x - sx, P.y - sy, P.z - sz) : 1;
      this.stuckT = this.speed > 0.5 && movedD < this.speed * dt * 0.25 ? this.stuckT + dt : 0;
    }

    // you stand still: Rexi trots round to stand where you can see it (a little to the front and side)
    canShow(p, k, c) {
      if (this.kidIdle < SHOW_AFTER || this.climbing || this.noShowT > 0) return false;
      if (p.spying || p.jamSpot || p.mode === 'scope') return false;
      if (k.deck) return (p.mode === 'walk' || p.mode === 'helm') && this.deck && Math.abs(this.pos.y) < 0.05;
      return p.mode === 'ground' && !this.deck && !c.island && k.g && p.swim < 0.5 && this.remaining(k) < 4;
    }
    show(dt, k, c) {
      const P = this.pos;
      if (this.mode !== 'show') {
        // pick the side Rexi is already on
        const fx = -Math.sin(k.yaw), fz = -Math.cos(k.yaw);
        const side = (P.x - k.x) * fz - (P.z - k.z) * fx > 0 ? 1 : -1;
        let ok = false;
        for (const s of [side, -side]) {
          const a = s * 0.65, cx = fx * Math.cos(a) - fz * Math.sin(a), cz = fz * Math.cos(a) + fx * Math.sin(a);
          this.showAt.set(k.x + cx * 1.35, k.y, k.z + cz * 1.35);
          if (k.deck) {
            G.deckCollide(this.showAt, RAD);
            if (Math.hypot(this.showAt.x - k.x, this.showAt.z - k.z) < 0.9 || G.deckWall(k.x, k.z, this.showAt.x, this.showAt.z) || G.deckWall(P.x, P.z, this.showAt.x, this.showAt.z)) continue;
            this.showAt.y = 0;
          } else {
            const gy = this.groundY(this.showAt.x, this.showAt.z);
            if (this.depth > SWIM_D || Math.abs(gy - k.y) > 0.6) continue;
            if (this.world.obstacles.some((o) => Math.abs(o.x - this.showAt.x) < 3 && Math.abs(o.z - this.showAt.z) < 3 && Math.hypot(o.x - this.showAt.x, o.z - this.showAt.z) < (o.kind === 'tree' ? 0.6 : o.r) + RAD + 0.1)) continue;
            this.showAt.y = gy;
          }
          ok = true;
          break;
        }
        if (!ok) { this.noShowT = 3; this.follow(dt, k, c); return; } // no good spot: stay behind you for now
        this.mode = 'show';
        this.showYaw = k.yaw;
      }
      if (Math.abs(G.angleDiff(this.showYaw, k.yaw)) > 1.0) { this.mode = 'follow'; this.kidIdle = SHOW_AFTER * 0.5; return; } // you turned round: find a new spot
      const dx = this.showAt.x - P.x, dz = this.showAt.z - P.z, d = Math.hypot(dx, dz);
      this.speed = G.moveToward(this.speed, d > 0.08 ? Math.min(WALK, d * 3 + 0.4) : 0, 12 * dt);
      if (d > 0.08) {
        const s = Math.min(d, this.speed * dt);
        P.x += (dx / d) * s;
        P.z += (dz / d) * s;
        this.heading = G.dampAngle(this.heading, Math.atan2(dx, dz), 10, dt);
      }
      if (this.deck) { G.deckCollide(P, RAD); P.y = 0; }
      else P.y = this.groundY(P.x, P.z);
      // when you walk on again, Rexi follows your way from where you stood
      this.idx = Math.max(0, this.trail.length - 1);
      this.stuckT = 0;
    }

    // you went to bed: Rexi curls up on the floor beside it
    toBed(dt, k, c) {
      const P = this.pos;
      if (!this.deck || this.remaining(k) > 7) {
        this.atBed = false;
        this.mode = 'bed';
        this.poofTo(true, BED_SPOT.x, 0, BED_SPOT.z, c);
        this.idx = this.trail.length;
        return;
      }
      if (Math.abs(P.y) > 0.05 || G.deckWall(P.x, P.z, BED_SPOT.x, BED_SPOT.z)) { this.follow(dt, k, c); return; } // first up the ladder / into the hut
      this.mode = 'bed';
      const dx = BED_SPOT.x - P.x, dz = BED_SPOT.z - P.z, d = Math.hypot(dx, dz);
      this.atBed = d < 0.1;
      if (!this.atBed) {
        const s = Math.min(d, WALK * 0.7 * dt);
        P.x += (dx / d) * s;
        P.z += (dz / d) * s;
        P.y = 0;
        this.heading = G.dampAngle(this.heading, Math.atan2(dx, dz), 10, dt);
        G.deckCollide(P, RAD);
      } else this.heading = G.dampAngle(this.heading, Math.PI / 2 + 0.4, 3, dt); // nose towards the bed
      this.idx = this.trail.length;
    }

    // riding along on the big raptor: hop on behind you, sit, hop off to its right when you get off
    updateRide(dt, p, c) {
      const R = this.ride;
      if (!R) {
        if (this.deck) this.switchSpace(false);
        this.ride = { m: p.mount, t: 0, from: this.pos.clone(), on: false, off: false };
        this.mode = 'ride';
        this.events.push({ type: 'hop', at: this.pos.clone() });
        return;
      }
      const mnt = R.m;
      mnt.body.localToWorld(tmp.copy(RIDE_SEAT));
      if (!R.on) {
        R.t = Math.min(1, R.t + dt / 0.6);
        this.pos.lerpVectors(R.from, tmp, G.smoothstep(0, 1, R.t));
        this.pos.y += Math.sin(R.t * Math.PI) * 0.7;
        this.heading = G.dampAngle(this.heading, mnt.heading, 8, dt);
        if (R.t >= 1) R.on = true;
      } else {
        this.pos.copy(tmp);
        this.heading = mnt.heading;
      }
      if (p.mode !== 'ride' || (p.ride && p.ride.off) || !p.mount) {
        // hop off to the raptor's right (you get off to its left)
        const side = 0.75 * mnt.s + 0.45, x = mnt.x - Math.cos(mnt.heading) * side, z = mnt.z + Math.sin(mnt.heading) * side;
        tmp2.set(x, this.groundY(x, z), z);
        this.ride = null;
        this.startHop(tmp2, 0.5, 0.5, () => {
          this.mode = 'follow';
          this.trail.length = 0;
          this.idx = 0;
          this.lastG = true;
          this.land(c);
        });
      }
    }

    startHop(to, dur, h, then) {
      this.hop = { from: this.pos.clone(), to: to.clone(), t: 0, dur, h, then };
      this.mode = 'hop';
    }
    updateHop(dt) {
      const H = this.hop;
      H.t = Math.min(1, H.t + dt / H.dur);
      this.pos.lerpVectors(H.from, H.to, H.t);
      this.pos.y += Math.sin(H.t * Math.PI) * H.h;
      const dx = H.to.x - H.from.x, dz = H.to.z - H.from.z;
      if (Math.hypot(dx, dz) > 0.05) this.heading = G.dampAngle(this.heading, Math.atan2(dx, dz), 10, dt);
      this.visY = this.pos.y;
      if (H.t >= 1) {
        const f = H.then;
        this.hop = null;
        if (f) f();
      }
    }
    land(c) {
      this.worldPos(tmp);
      if (c.puffs) c.puffs.emit(tmp.x, tmp.y + 0.06, tmp.z, 0.16, 0, 0.4, 0, 0.45);
      this.events.push({ type: 'land', at: tmp.clone() });
    }

    // poof: Rexi pops up right behind you (left far behind, or the dino walked off with you)
    poof(k, c) {
      const T = this.trail, n = T.length;
      // a point of your way a little behind you (but really close to you: not before a jump of yours)
      let j = n - 1;
      while (j > 0 && T[n - 1].cum - T[j].cum < FOLLOW) j--;
      const q = T[j];
      if (q && q.deck === k.deck && !q.climb && Math.hypot(q.x - k.x, q.y - k.y, q.z - k.z) < FOLLOW + 2.5 && T[n - 1].cum - q.cum < FOLLOW + 3) {
        this.poofTo(k.deck, q.x, q.y, q.z, c);
        this.lastG = q.g;
        T.splice(0, j);
        this.idx = 1;
      } else {
        const fx = -Math.sin(k.yaw), fz = -Math.cos(k.yaw);
        this.poofTo(k.deck, k.x - fx * 1.2, k.y, k.z - fz * 1.2, c);
        this.lastG = k.g;
        T.length = 0;
        this.idx = 0;
      }
      if (!this.deck && this.lastG) this.pos.y = this.groundY(this.pos.x, this.pos.z);
      if (this.deck) G.deckCollide(this.pos, RAD);
      this.visY = this.pos.y;
      this.prevPos.copy(this.pos);
      this.stuckT = 0;
      this.boardT = 0;
    }
    poofTo(deck, x, y, z, c) {
      this.worldPos(tmp);
      if (c.sparkles && this.m.root.visible) c.sparkles.burst(tmp.x, tmp.y + 0.35, tmp.z, 16, 1.8, [0xffd23a, 0xffffff, 0xff8fa5], 0.6, 2);
      this.setSpace(deck);
      this.pos.set(x, y, z);
      this.visY = y;
      this.prevPos.copy(this.pos);
      this.worldPos(tmp);
      if (c.sparkles) c.sparkles.burst(tmp.x, tmp.y + 0.35, tmp.z, 22, 2.2, [0xffd23a, 0xffffff, 0xff8fa5], 0.7, 2);
      this.events.push({ type: 'poof', at: tmp.clone() });
    }

    // ---------- toot ----------
    toot() {
      if (!this.canToot) return false;
      this.tootT = 0.0001;
      this.tootCD = TOOT_CD;
      this.tootDone = false;
      return true;
    }
    updateToot(dt, t, c) {
      if (this.tootT <= 0) { this.tootLift = G.damp(this.tootLift, 0, 6, dt); return; }
      const T0 = this.tootT, T = (this.tootT += dt), A = this.a;
      this.tootLift = T < 0.75 ? G.damp(this.tootLift, 1, 14, dt) : G.damp(this.tootLift, 0, 5, dt);
      if (T0 < 0.22 && T >= 0.22) {
        // pfffrt! (a little cloud stays where it happened)
        const m = this.m;
        m.body.localToWorld(tmp.set(0, 0.06, -0.22));
        m.body.localToWorld(tmp2.set(0, 0.06, -1.0)).sub(tmp).setY(0).normalize();
        this.stink.burst(tmp, tmp2);
        this.vy = Math.max(this.vy, 1.2);
        A.mouthT = 0.5;
        this.events.push({ type: 'toot', at: tmp.clone() });
      }
      if (T0 < 0.85 && T >= 0.85) { // and then: giggles
        A.giggleT = 0.8;
        this.vy = Math.max(this.vy, 1.8);
        this.events.push({ type: 'giggle', at: this.worldPos(new THREE.Vector3()) });
      }
      if (T > 1.4) this.tootT = 0;
    }

    // ---------- looks ----------
    pose(dt, t) {
      const m = this.m, A = this.a, sp = this.moveSpeed;
      if (dt <= 0) return;
      const run = G.clamp((sp - 2.9) / 2.5, 0, 1);
      A.walk = G.damp(A.walk, G.clamp(sp / 1.5, 0, 1), 9, dt);
      A.phase = (A.phase + (sp * dt) / (0.42 + 0.3 * run)) % 1;
      A.sit = G.damp(A.sit, A.wantSit || 0, 4, dt);
      A.sleep = G.damp(A.sleep, A.wantSleep || 0, 2.5, dt);
      A.climb = G.damp(A.climb, this.climbing && this.state === 'pet' ? 1 : 0, 8, dt);
      A.swim = G.damp(A.swim, !this.deck && this.depth > SWIM_D * 0.9 && !this.ride && !this.hop ? 1 : 0, 5, dt);
      A.ride = G.damp(A.ride, A.wantRide || 0, 6, dt);
      A.dance = G.damp(A.dance, A.wantDance || 0, 4, dt);
      if (this.climbing) this.climbPh += dt * 9;
      // a little hop (visual only)
      if (this.vy !== 0 || this.jy > 0) {
        this.vy -= 14 * dt;
        this.jy += this.vy * dt;
        if (this.jy <= 0) { this.jy = 0; this.vy = 0; }
      }
      const w = A.walk * (1 - A.climb) * (1 - A.ride), ph = A.phase * Math.PI * 2, idle = 1 - G.clamp(A.walk * 1.5, 0, 1);
      const sit = Math.max(A.sit, A.ride * 0.85), sl = A.sleep, tl = this.tootLift;
      const beat = A.dance > 0.01 ? this.beat || 0 : 0, dance = A.dance * Math.abs(Math.sin(beat * Math.PI));
      const hipY = PM.HIP - 0.07 * sit - 0.13 * sl + Math.abs(Math.sin(ph)) * 0.022 * w * (1 + run) - 0.04 * A.swim + 0.03 * dance - 0.025 * tl;
      m.body.position.y = hipY;
      m.body.rotation.x = 0.2 * run + 0.05 * w - 0.22 * sit * (1 - sl) + 0.42 * sl - 0.9 * A.climb + 0.32 * tl + 0.15 * A.swim;
      m.body.rotation.z = Math.sin(ph) * 0.09 * w + Math.sin(beat * Math.PI * 2) * 0.08 * A.dance;
      for (let i = 0; i < 2; i++) {
        const L = m.legs[i], u = ph + i * Math.PI;
        let hx = -Math.sin(u) * (0.55 + 0.25 * run) * w, kx = Math.max(0, Math.cos(u)) * (0.8 + 0.4 * run) * w;
        const fold = Math.max(sit, sl);
        hx = G.lerp(hx, -1.25, fold);
        kx = G.lerp(kx, 1.9, fold);
        if (A.climb > 0.01) { const cc = Math.sin(this.climbPh + i * Math.PI); hx = G.lerp(hx, -0.7 + cc * 0.45, A.climb); kx = G.lerp(kx, 0.9 - cc * 0.4, A.climb); }
        if (A.swim > 0.01) { const cc = Math.sin(t * 9 + i * Math.PI); hx = G.lerp(hx, -0.4 + cc * 0.6, A.swim); kx = G.lerp(kx, 0.5 + Math.cos(t * 9 + i * Math.PI) * 0.4, A.swim); }
        if (A.dance > 0.01) kx += Math.max(0, Math.sin(beat * Math.PI * 2 + i * Math.PI)) * 0.5 * A.dance;
        kx += 0.35 * tl;
        L.hip.position.y = hipY;
        L.hip.rotation.x = hx;
        L.hip.rotation.z = L.sx * 0.4 * A.ride;
        L.knee.rotation.x = kx;
      }
      // arms: swing, flap when running, wave, climb, paddle, dance, wheee on the raptor
      if (A.waveT > 0) A.waveT -= dt;
      const fast = this.ride && this.ride.m ? G.clamp((Math.abs(this.ride.m.speed) - 3) / 3, 0, 1) : 0;
      for (let i = 0; i < 2; i++) {
        let ax = Math.sin(ph + i * Math.PI) * 0.45 * w - 0.5 * run + Math.sin(t * 20 + i) * 0.25 * run;
        if (A.waveT > 0 && i === 0) ax = -2.1 + Math.sin(t * 14) * 0.4;
        ax = G.lerp(ax, -2.5 + Math.sin(this.climbPh + i * Math.PI) * 0.4, A.climb);
        ax = G.lerp(ax, -1.1 + Math.sin(t * 9 + i * Math.PI) * 0.8, A.swim);
        ax = G.lerp(ax, -1.3 + Math.sin(beat * Math.PI * 2 + i * Math.PI) * 0.6, A.dance);
        ax = G.lerp(ax, 0.25, sl);
        ax = G.lerp(ax, -2.3 + Math.sin(t * 12 + i * 2) * 0.25, fast * A.ride);
        m.arms[i].rotation.x = G.damp(m.arms[i].rotation.x, ax, 14, dt);
      }
      // head: look at you, around, back at its tail after a toot; tilt; giggle; sleep
      let ly = this.lookYaw || 0, lp = this.lookPitch || 0;
      if (A.lookAround > 0) { ly = Math.sin(t * 3.1) * 0.85; lp = 0.15; if (this.state === 'pet') A.lookAround -= dt; }
      if (this.tootT > 0.25 && this.tootT < 0.85) { ly = 1.25 * (Math.sin(t) > 0 ? 1 : -1); lp = -0.2; } // what was that?!
      A.lookYaw = G.damp(A.lookYaw, ly * (1 - sl), 7, dt);
      A.lookPitch = G.damp(A.lookPitch, lp * (1 - sl), 7, dt);
      if (A.tiltT > 0) A.tiltT -= dt;
      const tilt = A.tiltT > 0 ? Math.min(1, (1.2 - A.tiltT) / 0.25, A.tiltT / 0.25) * 0.45 * A.tiltDir : 0;
      if (A.giggleT > 0) A.giggleT -= dt;
      const gig = A.giggleT > 0 ? Math.sin(t * 30) * 0.12 : 0;
      m.neck.rotation.x = 0.5 * sl - 0.15 * A.climb + 0.15 * tl - A.lookPitch * 0.3 + Math.abs(Math.sin(beat * Math.PI)) * 0.15 * A.dance;
      m.head.rotation.set(-A.lookPitch * 0.7 + 0.3 * sl + Math.sin(t * 1.9) * 0.04 * idle + gig, A.lookYaw, tilt + gig * 1.5);
      if (A.mouthT > 0) A.mouthT -= dt;
      const talk = A.mouthT > 0 ? Math.sin(Math.min(1, A.mouthT / 0.35) * Math.PI) * 0.35 : 0;
      m.jaw.rotation.x = (0.24 + 0.08 * run + talk + (A.giggleT > 0 ? Math.abs(Math.sin(t * 22)) * 0.3 : 0)) * (1 - 0.8 * sl);
      A.blinkT -= dt;
      if (A.blinkT < 0) A.blinkT = 2 + Math.random() * 3.5;
      m.lids.visible = sl > 0.5 || A.blinkT < 0.12 || A.giggleT > 0;
      // tail: droopy, swings while walking, wags, lifts for a toot, curls up when sleeping
      if (A.wagT > 0) A.wagT -= dt;
      const wag = A.wagT > 0 ? Math.sin(t * 18) * 0.4 * Math.min(1, A.wagT * 2) : 0;
      for (let i = 0; i < 3; i++) {
        const tg = m.tail[i];
        tg.rotation.y = Math.sin(t * 2.4 - i * 0.7) * 0.1 * idle * (1 - sl) - Math.sin(ph) * 0.14 * w + wag * (0.6 + i * 0.3) + 0.32 * sl * (i + 1) + Math.sin(beat * Math.PI * 2) * 0.25 * A.dance;
        tg.rotation.x = i === 0 ? -0.35 + 0.25 * run + 0.25 * sit * (1 - sl) - 0.15 * sl + 1.0 * tl - 0.3 * A.swim : (i === 1 ? 0.12 : 0.2) * (1 - sl) + 0.15 * tl; // sleeping: curled round on the floor
      }
      m.root.position.set(this.pos.x, (this.visY === undefined ? this.pos.y : this.visY) + this.jy, this.pos.z);
      m.root.rotation.set(0, this.heading, 0);
      m.root.scale.setScalar(this.scale);
    }

    // for tests
    info() {
      const w = this.worldPos(new THREE.Vector3());
      return { state: this.state, mode: this.mode, deck: this.deck, p: this.pos.toArray().map((v) => +v.toFixed(2)), w: w.toArray().map((v) => +v.toFixed(2)), trail: this.trail.length, idx: this.idx, climbing: !!this.climbing, ride: !!this.ride, saved: load() };
    }
  }

  G.Pet = Pet;
  G.PET = { NEST, KEY };
})();
