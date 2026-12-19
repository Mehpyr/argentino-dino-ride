/* Argentino – Dino Ride · the kid: on the terrace (deck space) or on foot in the valley (world space) */
(function () {
  'use strict';
  const G = window.G;
  const D = G.DINO;
  const W = G.WORLD;

  const EYE = 1.42, LIE_EYE = 0.2, R = 0.28, WALK = 2.8, RUN = 4.6, JUMP_V = 4.8, GRAV = 15;
  const H = D.HUT, B = D.BED, NS = D.NIGHTSTAND, LD = D.LADDER;
  const TREE_R = 0.55; // trunk size for the kid on foot (the dino bumps into the whole crown)
  const SWIM = 1.0; // water deeper than this: the kid swims (the river is shallow enough to wade through)
  const SLIDE = [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.45, -1.45]; // turning away from an obstacle (radians) to slide along it
  const KID_BOUND = W.BOUND_R + 12; // on foot you can walk a bit further than the dino, e.g. right up to the waterfall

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
  // the terrace (deck space): hut walls, props, the railing all round – for the kid and for Rexi
  function deckCollide(p, r) {
    for (let it = 0; it < 2; it++) {
      for (const s of SEGS) pushSeg(p, s[0], s[1], s[2], s[3], r + 0.12);
      for (const b of BOXES) pushBox(p, b, r);
      for (const c of CIRCLES) pushCircle(p, c[0], c[1], c[2] + r);
      p.x = G.clamp(p.x, D.DECK.xMin + 0.22 + r, D.DECK.xMax - 0.22 - r);
      p.z = G.clamp(p.z, D.DECK.zMin + 0.22 + r, D.DECK.zMax - 0.22 - r);
    }
  }
  // does the straight way from a to b go through a wall of the hut? (the door is open)
  function deckWall(ax, az, bx, bz) {
    for (const s of SEGS) {
      const d1 = (s[2] - s[0]) * (az - s[1]) - (s[3] - s[1]) * (ax - s[0]), d2 = (s[2] - s[0]) * (bz - s[1]) - (s[3] - s[1]) * (bx - s[0]);
      const d3 = (bx - ax) * (s[1] - az) - (bz - az) * (s[0] - ax), d4 = (bx - ax) * (s[3] - az) - (bz - az) * (s[2] - ax);
      if (d1 * d2 < 0 && d3 * d4 < 0) return true;
    }
    return false;
  }
  G.deckCollide = deckCollide;
  G.deckWall = deckWall;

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
      this.world = null; // set by the game (needed on foot)
      this.dinos = []; // all dinos: their legs are in the way on foot
      this.legs = [];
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
      if (this.rig.parent !== this.dino.deck) this.dino.deck.add(this.rig); // back on the terrace
      this.rig.rotation.set(0, 0, 0);
      this.climb = null;
      this.swim = 0;
      this.depth = -Infinity;
      this.splashDist = 0;
      this.atEdge = false;
      this.climbPhase = 0;
      this.pos = new THREE.Vector3(0, 0, 1.6);
      this.vel = new THREE.Vector3();
      this.yaw = Math.PI; // looking towards the dino's head
      this.pitch = -0.06;
      this.vy = 0;
      this.onGround = true;
      this.mode = 'walk'; // walk | helm | scope | sleep (on the terrace) | climb | ground (on foot, world space)
      this.spyglass = false; // the telescope from the top of the treetop island (taken along)
      this.spying = false; // looking through it (on foot or on the terrace)
      this.isleFloor = undefined;
      this.visY = 0; // the height you are shown at (follows steps smoothly)
      this.spiralLock = 0; // on the spiral staircase: 1 going up, -1 going down (kept while you hold the stick)
      this.spiralIdle = 0;
      this.spiralHeading = null; // where you walk on the spiral staircase (the camera follows)
      this.spiralGuided = false;
      this.spiralCarry = 0; // seconds you keep going straight after stepping off it
      this.carryDir = 0;
      this.modeT = 0;
      this.nearest = null;
      this.bobPhase = 0;
      this.moveAmt = 0;
      this.shake = 0;
      this.stepDist = 0;
      this.lie = 0; // 0 = standing, 1 = lying in bed
      this.canGetUp = false; // set by the game once the sleep sequence is over
      this.rising = false;
      this.mount = null; // the raptor you ride
      this.ride = null; // {t, from, to, on, off}: hopping on, riding, hopping off
      this.rideYaw = 0;
      this.raptorPick = null; // set by the game: the raptor you could pet / befriend / ride right now
      this.extraCircles = []; // raptors, in the way on foot
      this.petT = 0;
      this.bandPick = null; // set by the game: the hill band's jam spot, when you are close to it
      this.jamSpot = null; // set by the game while you jam with the band: {x, z, yaw}
      this.jamBeat = 0; // 0..1 within the current beat (you bob along)
      this.jamHitT = 0;
      this.jamLane = 0;
    }
    // you just played a note in the jam: point at the dino that plays it
    jamHit(lane) { this.jamHitT = 0.32; this.jamLane = lane; }

    // only from inside the hut, so nobody falls asleep through the wall
    nearBed() {
      const p = this.pos;
      if (p.x < H.xMin || p.x > H.xMax || p.z < H.zMin || p.z > H.zMax) return false;
      return Math.hypot(p.x - G.clamp(p.x, B.xMin, B.xMax), p.z - G.clamp(p.z, B.zMin, B.zMax)) < 0.8;
    }

    // on the ladder, on foot or riding a raptor: position is in world space then (yaw is world space too, except when riding)
    get offDino() { return this.mode === 'ground' || this.mode === 'climb' || this.mode === 'ride'; }
    worldPos(out) {
      out.copy(this.pos);
      return this.offDino ? out : this.dino.deck.localToWorld(out);
    }

    // world-space way points: top of the ladder (holding on below the deck edge), bottom, a step away on the ground
    ladderPath() {
      const d = this.dino, out = d.ladderOut;
      const P = this.path || (this.path = { deck: new THREE.Vector3(), top: new THREE.Vector3(), bot: new THREE.Vector3(), ground: new THREE.Vector3() });
      P.deck.set(LD.standX, 0, LD.z);
      d.deck.localToWorld(P.deck);
      P.top.copy(d.ladderTop).addScaledVector(out, 0.32);
      P.top.y -= 0.95;
      P.bot.copy(P.top);
      P.bot.y = Math.min(P.top.y, this.standY(P.bot.x, P.bot.z));
      P.ground.copy(P.bot).addScaledVector(out, 0.6);
      P.ground.y = this.standY(P.ground.x, P.ground.z);
      return P;
    }
    // where the kid's feet are when standing at (x, z): on the ground, or swimming in deep water
    standY(x, z) {
      const g = this.world.heightAt(x, z), lvl = this.world.waterLevelAt(x, z);
      return lvl - g > SWIM ? lvl - SWIM : g;
    }
    // dir -1: climb down from the terrace, +1: climb up from the ground
    startClimb(dir) {
      const from = this.worldPos(new THREE.Vector3());
      // climbing down: remember the start on the deck, the dino may still be slowing down
      const fromDeck = this.offDino ? null : this.pos.clone();
      if (!this.offDino) {
        this.world.scene.attach(this.rig);
        this.yaw += this.dino.heading; // deck yaw -> world yaw
      }
      this.rig.rotation.set(0, 0, 0);
      this.pos.copy(from);
      this.vel.set(0, 0, 0);
      this.vy = 0;
      this.mode = 'climb';
      this.modeT = 0;
      this.climb = { dir, seg: 0, t: 0, from, fromDeck, rung: 0 };
      this.events.push(dir < 0 ? 'climb-down' : 'climb-up');
    }
    // the three parts of the way: 0 = to the ladder, 1 = along the ladder, 2 = off the ladder
    climbEnds(P, seg) {
      const c = this.climb;
      if (c.fromDeck) this.dino.deck.localToWorld(c.from.copy(c.fromDeck));
      if (c.dir < 0) return seg === 0 ? [c.from, P.top] : seg === 1 ? [P.top, P.bot] : [P.bot, P.ground];
      return seg === 0 ? [c.from, P.bot] : seg === 1 ? [P.bot, P.top] : [P.top, P.deck];
    }
    updateClimb(dt, view) {
      const c = this.climb, P = this.ladderPath(), down = c.dir < 0;
      const overEdge = (down && c.seg === 0) || (!down && c.seg === 2);
      let ends = this.climbEnds(P, c.seg);
      const len = Math.max(0.15, ends[0].distanceTo(ends[1])), speed = c.seg === 1 ? 2.6 : overEdge ? 1.1 : 1.6;
      c.t += (dt * speed) / len;
      if (c.seg === 1) {
        this.climbPhase += (dt * speed * Math.PI) / LD.rung;
        c.rung += dt * speed;
        if (c.rung > LD.rung * 2) { c.rung = 0; this.events.push('rung'); }
      }
      if (c.t >= 1) {
        if (c.seg < 2) {
          c.seg++;
          c.t = 0;
          ends = this.climbEnds(P, c.seg);
        } else {
          this.finishClimb(P);
          return;
        }
      }
      this.pos.lerpVectors(ends[0], ends[1], c.t);
      if ((down && c.seg === 0) || (!down && c.seg === 2)) this.pos.y += Math.sin(c.t * Math.PI) * 0.3; // a little hop over the edge
      // turn to face the ladder (towards the dino's side); in first person only at the start, then look around freely
      const face = this.dino.heading - Math.PI / 2;
      if (view !== 'fp' || this.modeT < 0.7) {
        this.yaw = G.dampAngle(this.yaw, face, view === 'fp' ? 6 : 8, dt);
        if (view === 'fp') this.pitch = G.damp(this.pitch, down ? -0.5 : 0.35, 4, dt);
      }
      this.onGround = false;
    }
    finishClimb(P) {
      const down = this.climb.dir < 0;
      this.climb = null;
      this.modeT = 0;
      this.onGround = true;
      if (down) {
        this.mode = 'ground';
        this.pos.copy(P.ground);
        this.events.push('off-ladder');
      } else {
        this.dino.deck.add(this.rig); // back onto the terrace (deck space)
        this.rig.rotation.set(0, 0, 0);
        this.mode = 'walk';
        this.pos.set(LD.standX, 0, LD.z);
        this.yaw -= this.dino.heading; // world yaw -> deck yaw
        this.events.push('on-deck');
      }
    }
    // ground under the kid, or the water surface minus SWIM in deep water (swimming)
    floorY() {
      const w = this.world, x = this.pos.x, z = this.pos.z, g = w.heightAt(x, z), lvl = w.waterLevelAt(x, z);
      const walk = this.islandWalk;
      if (walk) { // on the treetop island (its stairs, paths, decks ...)
        let f = walk.floor(x, z, this.pos.y);
        if (f !== f && this.isleFloor !== undefined) f = this.isleFloor; // never fall through the island
        if (f === f && f > Math.max(g, lvl - SWIM) + 0.05) { // (the grid's ground in deep water is where you swim)
          this.isleFloor = f;
          if (walk.water(x, z, f)) { this.depth = 0.35; return f - 0.35; } // wading in the garden pool
          this.depth = 0;
          return f;
        }
      }
      this.isleFloor = undefined;
      this.depth = lvl - g;
      return this.depth > SWIM ? lvl - SWIM : g;
    }

    // walking on the spiral staircase of the treetop island: wherever you push the stick (or W), you keep going round
    // and round - up, or down if you pushed back when you started. Let go and push the other way to turn back.
    // On a landing you can step off sideways onto the bridge; at the very top you walk out onto the deck by yourself.
    // Returns the direction to walk in (length = how far the stick is pushed), or null when you are not on its steps.
    spiralGuide(wx, wz, len, dt, view) {
      const S = this.world.isle && this.world.isle.spiral, guided = this.spiralGuided;
      this.spiralHeading = null;
      this.spiralGuided = false;
      if (!S || !this.onGround) return null;
      const dx = this.pos.x - S.c[0], dz = this.pos.z - S.c[1], r = Math.hypot(dx, dz);
      if (r < 0.05 || r > S.r + 0.25 || this.pos.y < S.bottomH - 0.05 || this.pos.y > S.hU + 0.3) { this.spiralLock = 0; return this.spiralCarryOn(guided, len, dt); }
      // which step is this? (the stairs pass every angle once per turn)
      const u = (G.wrapAngle(Math.atan2(dz, dx) - S.aL) * S.dir) / S.step;
      let step = null;
      for (let m = -6; m <= 6; m++) {
        const i = Math.round(u) + m * S.perTurn;
        if (i < S.iBottom || i > S.n) continue;
        const d = Math.abs(S.hL + i * S.rise - this.pos.y);
        if (!step || d < step.d) step = { i, d };
      }
      if ((!step || step.d > 0.3) && Math.abs(this.pos.y - S.hU) < 0.25) step = { i: S.n, d: 0 }; // anywhere on the top landing
      if (!step || step.d > 0.3) return this.spiralCarryOn(guided, len, dt);
      if (len < 0.15) { // let go of the stick: next time you may choose the direction again
        this.spiralIdle += dt;
        if (this.spiralIdle > 0.25) this.spiralLock = 0;
        return null;
      }
      this.spiralIdle = 0;
      const ux = dx / r, uz = dz / r, tx = -uz * S.dir, tz = ux * S.dir; // outwards / up the stairs
      const along = wx * tx + wz * tz;
      // on a landing, push towards its bridge to go across (otherwise you just keep going round)
      const land = step.i === 0 ? S.aL : step.i === S.n ? S.aU : null;
      let bridge = land !== null && wx * Math.cos(land) + wz * Math.sin(land) > 0.7 * len ? land : null;
      if (bridge === null) {
        if (!this.spiralLock) this.spiralLock = Math.abs(along) > 0.25 * len ? Math.sign(along) : step.i < S.n - 3 ? 1 : -1;
        if (this.spiralLock > 0 && step.i >= S.n - 1) bridge = S.aU; // at the top: across to the upper deck
      }
      let gx, gz;
      if (bridge !== null) { // line up with the bridge, then across
        const bx = Math.cos(bridge), bz = Math.sin(bridge), a = dx * bx + dz * bz, p = -dx * bz + dz * bx;
        gx = bx + bz * p * 1.4; gz = bz - bx * p * 1.4;
        if (a < 0.4) { gx += bx * (0.4 - a); gz += bz * (0.4 - a); }
      } else { // round and round, keeping to the middle of the steps
        const k = G.clamp((1.0 - r) * 1.6, -0.7, 0.7);
        gx = tx * this.spiralLock + ux * k; gz = tz * this.spiralLock + uz * k;
      }
      const gl = Math.hypot(gx, gz) || 1;
      gx = (gx / gl) * len; gz = (gz / gl) * len;
      if (view === 'fp') this.yaw = G.dampAngle(this.yaw, Math.atan2(-gx, -gz), 4, dt); // look where you are going
      this.spiralHeading = this.carryDir = Math.atan2(gx, gz);
      this.spiralGuided = true;
      return [gx, gz];
    }
    // just stepped off the spiral staircase: keep going the same way for a moment (the camera swings round meanwhile)
    spiralCarryOn(guided, len, dt) {
      if (len < 0.15) { this.spiralCarry = 0; return null; }
      if (guided) this.spiralCarry = 0.8;
      if (!(this.spiralCarry > 0)) return null;
      this.spiralCarry -= dt;
      this.spiralHeading = this.carryDir;
      return [Math.sin(this.carryDir) * len, Math.cos(this.carryDir) * len];
    }

    // ---------- riding the big raptor: hop on, sit in the saddle, hop off to its left side ----------
    startRide(r) {
      this.mount = r;
      this.mode = 'ride';
      this.modeT = 0;
      this.rideYaw = this.yaw + Math.PI; // the rig turns with the raptor; the avatar faces the rig's +Z
      this.yaw = Math.PI; // camera keeps looking the same way (rig-local now)
      this.ride = { t: 0, from: this.pos.clone(), to: new THREE.Vector3(), on: false, off: false };
      this.vel.set(0, 0, 0);
      this.vy = 0;
      this.events.push('ride-on');
    }
    endRide() {
      const m = this.mount, R2 = this.ride, side = 0.75 * m.s + 0.6;
      R2.off = true;
      R2.t = 0;
      R2.from.copy(this.pos);
      R2.to.set(m.x + Math.cos(m.heading) * side, 0, m.z - Math.sin(m.heading) * side); // the raptor's left
      R2.to.y = this.standY(R2.to.x, R2.to.z);
      this.events.push('ride-off');
    }
    updateRide(dt, view) {
      const R2 = this.ride, m = this.mount;
      const seat = m.seatWorld(this.seatTmp || (this.seatTmp = new THREE.Vector3()));
      seat.y -= 0.7; // the kid's hips rest on the saddle
      if (R2.off) {
        R2.t = Math.min(1, R2.t + dt / 0.45);
        this.pos.lerpVectors(R2.from, R2.to, G.smoothstep(0, 1, R2.t));
        this.pos.y += Math.sin(R2.t * Math.PI) * 0.5;
        if (R2.t >= 1) {
          this.yaw += this.rideYaw; // rig-local -> world yaw
          this.rig.rotation.set(0, 0, 0);
          this.mode = 'ground';
          this.modeT = 0;
          this.mount = null;
          this.ride = null;
          this.onGround = true;
          this.events.push('ride-done');
          return;
        }
      } else if (!R2.on) {
        R2.t = Math.min(1, R2.t + dt / 0.55);
        this.pos.lerpVectors(R2.from, seat, G.smoothstep(0, 1, R2.t));
        this.pos.y += Math.sin(R2.t * Math.PI) * 0.8;
        this.rideYaw = G.dampAngle(this.rideYaw, m.heading, 10, dt);
        if (R2.t >= 1) R2.on = true;
      } else {
        this.pos.copy(seat);
        this.rideYaw = m.heading;
      }
      this.rig.rotation.set(0, this.rideYaw, 0);
      if (view === 'fp' && this.modeT < 0.9 && !R2.off) {
        this.yaw = G.dampAngle(this.yaw, Math.PI, 5, dt);
        this.pitch = G.damp(this.pitch, -0.12, 4, dt);
      }
      this.onGround = true;
    }

    // inp: {mx, my, lookX, lookY, jump, run, interact}; camYaw: orbit-camera yaw (deck space on the terrace, world space on foot)
    update(dt, inp, view, camYaw) {
      this.events.length = 0;
      this.prevX = this.pos.x;
      this.prevZ = this.pos.z;
      if (this.spying) { // looking through the telescope: stand still, E stops looking
        if (inp.interact || (this.mode !== 'walk' && this.mode !== 'ground')) { this.spying = false; this.events.push('spy-off'); }
        inp = { mx: 0, my: 0, lookX: inp.lookX, lookY: inp.lookY, jump: false, run: false, interact: false };
      }
      if (view === 'fp') {
        const sens = this.mode === 'scope' || this.spying ? 0.3 : 1;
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
        else if (Math.hypot(this.pos.x - LD.standX, this.pos.z - LD.z) < 0.95) this.nearest = 'ladderDown';
        if (inp.interact && this.nearest === 'ladderDown') this.startClimb(-1);
        else if (inp.interact && this.nearest) {
          this.mode = this.nearest === 'bed' ? 'sleep' : this.nearest;
          this.modeT = 0;
          this.canGetUp = false;
          this.rising = false;
          this.events.push('enter-' + this.nearest);
        }
      } else if (this.mode === 'ground' && this.jamSpot) {
        // jamming with the band: the game holds you at your spot
      } else if (this.mode === 'ground') {
        // the rope ladder, a raptor, the hill band or the telescope on the island, whichever is closest (relative to how close you need to be)
        const P = this.ladderPath(), rp = this.raptorPick, bp = this.bandPick, ts = this.world.isle && this.world.isle.telescope;
        const kl = Math.hypot(this.pos.x - P.bot.x, this.pos.z - P.bot.z) / 2.2;
        const kr = rp ? Math.hypot(this.pos.x - rp.r.x, this.pos.z - rp.r.z) / (rp.kind === 'ride' ? 3.0 : rp.kind === 'befriend' ? 3.7 : 1.6 + rp.r.radius) : 9;
        const kb = bp ? Math.hypot(this.pos.x - bp.x, this.pos.z - bp.z) / bp.r : 9;
        const kt = ts && !ts.taken && Math.abs(this.pos.y - ts.y) < 0.25 ? Math.hypot(this.pos.x - ts.x, this.pos.z - ts.z) / 1.5 : 9; // up on its lookout step
        if (kl < 1 && kl <= kr && kl <= kb) this.nearest = 'ladderUp';
        else if (kt < 1) this.nearest = 'takeScope';
        else if (kr < 1 && kr <= kb) this.nearest = rp.kind;
        else if (kb < 1) this.nearest = bp.kind;
        if (inp.interact && this.nearest === 'ladderUp') this.startClimb(1);
        else if (inp.interact && this.nearest === 'takeScope') this.events.push('take-scope');
        else if (inp.interact && this.nearest === 'ride') this.startRide(rp.r);
        else if (inp.interact && this.nearest === 'jam') this.events.push('jam');
        else if (inp.interact && this.nearest === 'bandSleeps') this.events.push('band-asleep');
        else if (inp.interact && this.nearest) {
          this.petT = 0.7;
          this.events.push('pet');
        }
      } else if (this.mode === 'climb') {
        // climbing goes by itself
      } else if (this.mode === 'ride') {
        if (this.ride.on && !this.ride.off && inp.interact) this.endRide();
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

      if (this.mode === 'ground' && this.jamSpot) {
        // walk to the jam spot, then face the band
        const J = this.jamSpot, dx = J.x - this.pos.x, dz = J.z - this.pos.z, d = Math.hypot(dx, dz), sp = Math.min(WALK, d * 3);
        this.vel.x = d > 0.01 ? (dx / d) * sp : 0;
        this.vel.z = d > 0.01 ? (dz / d) * sp : 0;
        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
        this.yaw = G.dampAngle(this.yaw, d > 0.3 ? Math.atan2(-dx, -dz) : J.yaw, 8, dt);
        this.pitch = G.damp(this.pitch, 0.05, 4, dt);
        this.modeT += dt;
      } else if (this.mode === 'walk' || this.mode === 'ground') {
        const onFoot = this.mode === 'ground';
        const yawRef = view === 'fp' ? this.yaw : camYaw;
        const fx = -Math.sin(yawRef), fz = -Math.cos(yawRef);
        let wx = fx * inp.my - fz * inp.mx, wz = fz * inp.my + fx * inp.mx;
        const len = Math.hypot(wx, wz);
        if (len > 1) { wx /= len; wz /= len; }
        // on the spiral staircase the stick just means "keep going": round and round, up (or down if you turned back)
        const guide = onFoot ? this.spiralGuide(wx, wz, Math.min(1, len), dt, view) : null;
        if (guide) { wx = guide[0]; wz = guide[1]; }
        // wading slows you down, in deep water you swim
        const water = onFoot ? (this.depth > 0.5 ? 0.55 : this.depth > 0.15 ? 0.8 : 1) : 1;
        const sp = (inp.run ? RUN : WALK) * water;
        this.vel.x = G.damp(this.vel.x, wx * sp, 12, dt);
        this.vel.z = G.damp(this.vel.z, wz * sp, 12, dt);
        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
        if (inp.jump && this.onGround && !(onFoot && this.depth > 0.6)) {
          this.vy = JUMP_V;
          this.onGround = false;
          this.events.push('jump');
        }
        if (view !== 'fp' && len > 0.1) this.yaw = G.dampAngle(this.yaw, Math.atan2(-wx, -wz), 10, dt);
        if (onFoot) {
          this.modeT += dt;
          this.swim = G.damp(this.swim, this.depth > SWIM ? 1 : 0, 5, dt);
          const spd = Math.hypot(this.vel.x, this.vel.z);
          if (this.depth > 0.15 && spd > 0.3) {
            this.splashDist += spd * dt;
            if (this.splashDist > 0.9) { this.splashDist = 0; this.events.push('splash'); }
          }
        }
      } else if (this.mode === 'climb') {
        this.modeT += dt;
        this.updateClimb(dt, view);
      } else if (this.mode === 'ride') {
        this.modeT += dt;
        this.vel.set(0, 0, 0);
        this.vy = 0;
        this.updateRide(dt, view);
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

      if (this.mode === 'ground') {
        if (!this.jamSpot) this.collideWorld();
        const floor = this.floorY();
        this.vy -= GRAV * dt;
        this.pos.y += this.vy * dt;
        if (this.pos.y <= floor) {
          if (!this.onGround) this.events.push('land');
          this.pos.y = floor;
          this.vy = 0;
          this.onGround = true;
        } else if (this.onGround && this.vy <= 0 && this.pos.y - floor < 0.45) {
          this.pos.y = floor; // walking downhill: stay on the ground
          this.vy = 0;
        } else this.onGround = false;
      } else if (this.mode !== 'sleep' && this.mode !== 'climb' && this.mode !== 'ride') {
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
        if (!(this.mode === 'ground' && this.depth > 0.15)) this.events.push('step'); // in water: splashes instead
      }
      this.shake = Math.max(0, this.shake - dt * 0.4);
      // stepping up or down a stair or a bump: body and eyes follow smoothly instead of jumping
      if (this.mode === 'ground' && this.onGround && Math.abs(this.pos.y - this.visY) < 0.8) this.visY = G.damp(this.visY, this.pos.y, 12, dt);
      else this.visY = this.pos.y;
      this.rig.position.copy(this.pos);
      if (this.mode === 'ground') this.rig.position.y = this.visY;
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

    collide() { deckCollide(this.pos, R); }
    // on foot: tree trunks, boulders, the island, dino legs (you can walk under a dino's belly) and the valley's edge
    collideWorld() {
      const p = this.pos, obs = this.world.obstacles, legs = this.legs;
      legs.length = 0;
      for (const d of this.dinos) d.legCircles(legs);
      this.atEdge = false;
      const up = !!this.islandWalk && p.y > this.world.heightAt(p.x, p.z) + 2; // up on the island: nothing down there is in your way
      for (let it = 0; it < 2; it++) {
        if (!up) {
          for (let k = 0; k < obs.length; k++) {
            const o = obs[k];
            if (o.kind === 'island' || o.kind === 'stairs') continue; // those only stop the dino; you walk on them
            const r = (o.kind === 'tree' ? TREE_R : o.r) + R;
            if (Math.abs(p.x - o.x) < r && Math.abs(p.z - o.z) < r) pushCircle(p, o.x, o.z, r);
          }
          for (const c of legs) pushCircle(p, c.x, c.z, c.r + R);
          for (const c of this.extraCircles) pushCircle(p, c.x, c.z, c.r + R);
        }
        const ts = this.world.isle && this.world.isle.telescope; // the telescope on its tripod (until you take it)
        if (ts && !ts.taken && Math.abs(p.y - ts.y) < 1.6) pushCircle(p, ts.x, ts.z, ts.r + R);
        const rr = Math.hypot(p.x, p.z), W = this.world;
        if (rr > KID_BOUND && !W.inBay(p.x, p.z)) {
          const ok = (x, z) => Math.hypot(x, z) <= KID_BOUND || W.inBay(x, z);
          if (Math.hypot(this.prevX, this.prevZ) > KID_BOUND && W.inBay(this.prevX, this.prevZ)) { // in the island's bay: its sides are walls
            if (ok(p.x, this.prevZ)) p.z = this.prevZ;
            else if (ok(this.prevX, p.z)) p.x = this.prevX;
            else { p.x = this.prevX; p.z = this.prevZ; }
          } else {
            p.x *= KID_BOUND / rr;
            p.z *= KID_BOUND / rr;
          }
          this.atEdge = true;
        }
      }
      // on the treetop island: no walking into rock or railings, no climbing up walls, no falling off ledges
      const walk = this.islandWalk;
      if (walk) {
        // in the air you count as just a little above where you jumped (no jumping onto railings)
        const px = this.prevX, pz = this.prevZ, y = this.isleFloor === undefined ? this.pos.y : Math.min(this.pos.y, this.isleFloor + 0.3);
        const free = (x, z) => { const h = walk.move(px, pz, y, x, z); return h === h; };
        if ((p.x !== px || p.z !== pz) && free(px, pz) && !free(p.x, p.z)) {
          // slide along whatever is in the way: the free direction closest to where you wanted to go
          const dx = p.x - px, dz = p.z - pz;
          let moved = false;
          for (const a of SLIDE) {
            const c = Math.cos(a), s = Math.sin(a), nx = px + (dx * c - dz * s) * c, nz = pz + (dx * s + dz * c) * c;
            if (free(nx, nz)) { p.x = nx; p.z = nz; moved = true; break; }
          }
          if (!moved) { p.x = px; p.z = pz; }
        }
      }
    }

    animateAvatar(dt) {
      const u = this.avatar.userData, lie = this.lie, turn = this.mode === 'ride' ? 0 : this.yaw + Math.PI;
      // lying on the back, head on the pillow (the rig sits at the pillow while in bed)
      this.avatar.rotation.set((-Math.PI / 2) * lie, turn + G.angleDiff(turn, 0) * lie, 0);
      this.avatar.position.set(0, 0.18 * lie, 1.45 * lie);
      const sw = Math.sin(this.bobPhase) * 0.7 * Math.min(1, this.moveAmt);
      let lL = sw, lR = -sw, spread = 0;
      let aL = -sw * 0.8, aR = sw * 0.8;
      if (this.mode === 'helm') aL = aR = -1.0;
      else if (this.mode === 'scope') aL = aR = -1.1;
      if (!this.onGround) aL = aR = -2.6;
      if (this.petT > 0) { // reach out to pet a raptor
        this.petT -= dt;
        aL = -1.35 + Math.sin(this.petT * 18) * 0.12;
        aR = -0.3;
      }
      if (this.jamSpot && this.moveAmt < 0.3) { // jamming: bob to the beat, wave towards whoever plays your note
        const ph = this.jamBeat * Math.PI * 2;
        this.avatar.position.y += Math.abs(Math.sin(this.jamBeat * Math.PI)) * 0.06;
        aL = -0.55 + Math.sin(ph) * 0.35;
        aR = -0.55 - Math.sin(ph) * 0.35;
        lL = Math.max(0, Math.sin(ph)) * 0.25;
        lR = Math.max(0, -Math.sin(ph)) * 0.25;
        if (this.jamHitT > 0) {
          this.jamHitT -= dt;
          const k = Math.sin((this.jamHitT / 0.32) * Math.PI);
          if (this.jamLane === 0) aL = -1.2 - 1.5 * k; // Paula is on your left
          else aR = -1.2 - 1.5 * k; // Anton is on your right
        }
      }
      if (this.mode === 'climb') { // hand over hand, foot after foot
        const c = Math.sin(this.climbPhase);
        aL = -2.75 + c * 0.4; aR = -2.75 - c * 0.4;
        lL = -0.55 + c * 0.45; lR = -0.55 - c * 0.45;
      } else if (this.mode === 'ride') { // astride the saddle, holding the handle
        lL = lR = -0.5;
        spread = 0.55;
        aL = aR = -1.05;
      } else if (this.mode === 'ground' && this.swim > 0.5) { // swimming: paddle
        const c = Math.sin(this.modeT * 6);
        aL = -1.6 + c * 1.0; aR = -1.6 - c * 1.0;
        lL = c * 0.5; lR = -c * 0.5;
      }
      u.legL.rotation.x = G.damp(u.legL.rotation.x, lL, 16, dt);
      u.legR.rotation.x = G.damp(u.legR.rotation.x, lR, 16, dt);
      u.legL.rotation.z = G.damp(u.legL.rotation.z, spread, 12, dt);
      u.legR.rotation.z = G.damp(u.legR.rotation.z, -spread, 12, dt);
      u.armL.rotation.x = G.damp(u.armL.rotation.x, aL, 12, dt);
      u.armR.rotation.x = G.damp(u.armR.rotation.x, aR, 12, dt);
      u.head.rotation.x = -this.pitch * 0.5;
    }
  }

  G.Player = Player;
})();
