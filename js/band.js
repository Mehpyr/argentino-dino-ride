/* Argentino – Dino Ride · the hill band on top of the lookout hill.
   Paula the Parasaurolophus toots through her crest and claps, Anton the Ankylosaurus drums with his tail club on a big
   rock (boom) and a tree (tok) and taps the count-in with his foot. In the daytime they play by themselves (you can hear
   them from far away); at night they sleep. Walk up to them and press E to jam along: a little rhythm game where you tap
   🎺 🥁 🌳 when the bubbles reach the rings – and the dinos play what you tap. */
(function () {
  'use strict';
  const G = window.G;
  const W = G.WORLD;
  const BM = G.BAND_MODEL;
  const $ = (id) => document.getElementById(id);

  const BPM = 96, SPB = 60 / BPM, BAR = SPB * 4;
  const LOOKAHEAD = 0.15; // s: sounds are scheduled this far ahead on the audio clock (tight timing)
  const QUEUE = 1.2; // s: the musicians see what comes next this early (so the tail can swing out in time)
  const LEAD = 2.0; // s: how long a bubble falls before it reaches its ring
  const WIN_GREAT = 0.13, WIN_GOOD = 0.27; // s: timing windows – very forgiving, it is for kids
  const PRE = 1.4; // s from pressing E to the count-in (the camera swings round, the kid walks to the spot)
  const HEAR = 85; // m: how far you can hear the band
  const PARA_S = 1.2, ANKY_S = 1.1;
  const N = { C3: 130.81, D3: 146.83, F3: 174.61, G3: 196.0, A3: 220.0, C4: 261.63, D4: 293.66, F4: 349.23, G4: 392.0, A4: 440.0, C5: 523.25 };
  const FREE = [N.C4, N.D4, N.F4, N.G4, N.A4]; // free toots (between the bubbles): the pentatonic scale always fits
  const ICON = ['🎺', '🥁', '🌳'];
  const LANE_COL = [0xffb02e, 0xff5a7a, 0x3fc47e];
  const NOTE_COLS = [0xffd23a, 0xff7eb6, 0x7fd0ff, 0xa98bff, 0x7be08a];
  const C = W.BAND;
  const LAYOUT = {
    para: { x: C.x - 3.9, z: C.z - 1.5, lookX: C.x + 1.2, lookZ: C.z + 1.8 },
    anky: { x: C.x + 3.1, z: C.z - 2.0, lookX: C.x - 1.4, lookZ: C.z + 0.4 },
  };
  const SPOT = { x: C.x, z: C.z + 2.9, r: 5.5 }; // where the kid stands to jam

  // ---------- the jam song: 16 bars (count-in, 4 little parts, finale) ----------
  const SONG = (function () {
    const kid = [], band = [];
    const k = (bar, beat, lane, f) => kid.push({ t: bar * BAR + beat * SPB, lane, f: f || 0 });
    const e = (bar, beat, who, kind, o) => band.push(Object.assign({ t: bar * BAR + beat * SPB, who, kind }, o || {}));
    for (const b of [1, 2, 3]) e(0, b, 'foot', 'tap'); // Anton taps the count-in
    const roots = [N.F3, N.F3, N.D3, N.C3];
    for (let bar = 1; bar <= 14; bar++) {
      if (bar === 9 || bar === 11) continue; // Paula plays her calls in these bars
      e(bar, 0, 'para', 'bass', { f: roots[(bar - 1) % 4], dur: 1.3 * SPB });
      e(bar, 1, 'para', 'clap');
      e(bar, 3, 'para', 'clap');
    }
    for (let bar = 1; bar <= 4; bar++) { k(bar, 0, 1); k(bar, 2, 1); } // part 1: boom on the rock
    k(5, 0, 1); k(5, 2, 2); k(6, 0, 1); k(6, 2, 2); // part 2: boom and tok
    k(7, 0, 1); k(7, 1, 1); k(7, 2, 2);
    k(8, 0, 1); k(8, 1, 1); k(8, 2, 2); k(8, 3, 2);
    const call = (bar, notes) => notes.forEach((n) => e(bar, n[0], 'para', 'toot', { f: n[1], dur: n[2] * SPB }));
    call(9, [[0, N.C4, 0.85], [1, N.D4, 0.85], [2, N.F4, 1.6]]); // part 3: Paula calls, you toot back
    k(10, 0, 0, N.F4); k(10, 1, 0, N.D4); k(10, 2, 0, N.C4);
    call(11, [[0, N.F4, 0.85], [1, N.G4, 0.85], [2, N.A4, 1.6]]);
    k(12, 0, 0, N.A4); k(12, 1, 0, N.G4); k(12, 2, 0, N.F4);
    k(13, 0, 1); k(13, 1, 0, N.C4); k(13, 2, 2); k(13, 3, 0, N.D4); // part 4: all together
    k(14, 0, 1); k(14, 1, 2); k(14, 2, 0, N.F4);
    [[0, 'rock'], [0.5, 'tree'], [1, 'rock'], [1.5, 'tree'], [2, 'rock']].forEach((s) => e(15, s[0], 'tail', 'strike', { target: s[1] })); // finale
    call(15, [[0, N.F4, 0.45], [0.5, N.A4, 0.45], [1, N.C5, 2.6]]);
    band.sort((a, b) => a.t - b.t);
    return {
      kid, band, len: 16 * BAR,
      parts: [[0, ''], [1, 'partRock'], [5, 'partRockTree'], [9, 'partListen'], [10, 'partYourTurn'], [11, 'partListen'], [12, 'partYourTurn'], [13, 'partAll'], [15, 'partFinale']],
      big: [[0, 'jamReady'], [SPB, '3'], [2 * SPB, '2'], [3 * SPB, '1'], [BAR, 'jamGo']],
    };
  })();

  // ---------- what the band plays by itself: three times 4 bars, then a little break ----------
  const PHRASES = [
    [[[0, N.C4, 0.9], [1, N.D4, 0.9], [2, N.F4, 1.7]], [[0, N.F4, 0.9], [1, N.D4, 0.45], [1.5, N.C4, 0.45], [2, N.A3, 1.7]]],
    [[[0, N.F4, 0.45], [0.5, N.G4, 0.45], [1, N.A4, 0.9], [2, N.G4, 1.7]], [[0, N.A4, 0.9], [1, N.G4, 0.9], [2, N.F4, 1.7]]],
    [[[0, N.A3, 0.9], [1, N.C4, 0.45], [1.5, N.D4, 0.45], [2, N.F4, 1.7]], [[0, N.D4, 0.9], [1, N.C4, 0.9], [2, N.F3, 1.7]]],
  ];
  function grooveSeq(v) {
    const evs = [];
    const e = (t, who, kind, o) => evs.push(Object.assign({ t, who, kind }, o || {}));
    for (let L = 0; L < 3; L++) {
      const ph = PHRASES[(v + L) % PHRASES.length];
      for (let bar = 0; bar < 4; bar++) {
        const b0 = (L * 4 + bar) * BAR;
        const hits = bar < 3 ? [[0, 'rock'], [1, 'tree'], [2, 'rock'], [3, 'tree']] : [[0, 'rock'], [1, 'rock'], [2, 'tree'], [2.5, 'tree'], [3, 'rock']];
        for (const h of hits) e(b0 + h[0] * SPB, 'tail', 'strike', { target: h[1] });
        if (bar === 0 || bar === 2) for (const n of ph[bar === 0 ? 0 : 1]) e(b0 + n[0] * SPB, 'para', 'toot', { f: n[1], dur: n[2] * SPB });
        else { e(b0 + SPB, 'para', 'clap'); e(b0 + 3 * SPB, 'para', 'clap'); }
      }
    }
    evs.sort((a, b) => a.t - b.t);
    return { kind: 'groove', evs, len: 12 * BAR, t0: 0, ia: 0, iq: 0 };
  }

  // ---------- ♪ ♫ floating notes ----------
  class Notes {
    constructor(scene) {
      const texs = BM.noteTextures();
      this.items = [];
      for (let i = 0; i < 32; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texs[i % 2], transparent: true, depthWrite: false, opacity: 0 }));
        s.visible = false;
        s.renderOrder = 6;
        scene.add(s);
        this.items.push({ s, life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vz: 0, size: 1, ph: 0 });
      }
      this.next = 0;
    }
    emit(x, y, z, color, size) {
      const it = this.items[this.next];
      this.next = (this.next + 1) % this.items.length;
      const a = Math.random() * Math.PI * 2, sp = 0.2 + Math.random() * 0.35;
      Object.assign(it, { life: 1.7 + Math.random() * 0.5, x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, size: size * (0.8 + Math.random() * 0.4), ph: Math.random() * 6 });
      it.max = it.life;
      it.s.material.color.setHex(color);
      it.s.visible = true;
    }
    update(dt) {
      for (const it of this.items) {
        if (it.life <= 0) continue;
        it.life -= dt;
        if (it.life <= 0) { it.s.visible = false; continue; }
        const k = 1 - it.life / it.max;
        it.x += it.vx * dt;
        it.z += it.vz * dt;
        it.s.position.set(it.x + Math.sin(k * 7 + it.ph) * 0.18, it.y + k * 1.9, it.z);
        it.s.scale.setScalar(it.size * (0.4 + Math.min(1, k * 5) * 0.6));
        it.s.material.opacity = Math.min(1, it.life * 1.8);
      }
    }
  }

  // ---------- the jam panel (DOM): lanes with falling bubbles, big pads, score, count-in, result ----------
  class JamUI {
    constructor(hud, onTap, onStop) {
      this.hud = hud;
      this.el = $('jam');
      this.lanes = Array.from(document.querySelectorAll('#jam-lanes .lane'));
      this.rings = this.lanes.map((l) => l.querySelector('.ring'));
      this.pads = Array.from(document.querySelectorAll('#jam .pad'));
      this.pads.forEach((p) => p.addEventListener('pointerdown', (e) => { e.preventDefault(); onTap(+p.dataset.lane); }));
      $('jam-stop').addEventListener('pointerdown', (e) => { e.preventDefault(); onStop(); });
      this.ringOn = [false, false, false];
      this.laneH = 0;
      this.last = { part: null, score: -1, prog: -1 };
      window.addEventListener('resize', () => { this.laneH = 0; });
    }
    open(notes) {
      document.body.classList.add('jamming');
      this.el.classList.remove('hidden');
      $('jam-result').classList.add('hidden');
      for (const l of this.lanes) l.querySelectorAll('.note, .pop').forEach((e) => e.remove());
      for (const n of notes) n.el = null;
      this.laneH = 0;
      this.last = { part: null, score: -1, prog: -1 };
      this.setScore(0);
      this.setPart('');
      this.setProgress(0);
    }
    close() {
      document.body.classList.remove('jamming');
      this.el.classList.add('hidden');
      $('jam-big').classList.add('hidden');
      $('jam-result').classList.add('hidden');
    }
    measure() {
      const r = this.rings[0];
      this.laneH = this.lanes[0].clientHeight;
      this.ringS = r.offsetWidth || 70;
      this.ringY = r.offsetTop + this.ringS / 2;
      this.noteS = Math.round(this.ringS * 0.88);
    }
    // bubbles fall from the top of the lane into the ring: they are right in it at their time
    draw(notes, st) {
      if (!this.laneH) this.measure();
      const L = this.ringY, NS = this.noteS, now = [false, false, false];
      for (const n of notes) {
        const d = n.t - st;
        if (n.state === 0 && Math.abs(d) < WIN_GOOD) now[n.lane] = true;
        if (n.state === 1) continue;
        if (d > LEAD || (n.state === 2 && d < -0.8)) {
          if (n.el && n.state === 2) { n.el.remove(); n.el = null; n.state = 3; }
          continue;
        }
        if (n.state === 3) continue;
        if (!n.el) {
          const el = document.createElement('div');
          el.className = 'note l' + n.lane;
          el.textContent = ICON[n.lane];
          el.style.width = el.style.height = NS + 'px';
          el.style.marginLeft = -NS / 2 + 'px';
          el.style.fontSize = Math.round(NS * 0.5) + 'px';
          this.lanes[n.lane].appendChild(el);
          n.el = el;
        }
        n.el.style.top = (L - (d / LEAD) * (L + NS) - NS / 2).toFixed(1) + 'px';
      }
      for (let i = 0; i < 3; i++) if (now[i] !== this.ringOn[i]) { this.ringOn[i] = now[i]; this.rings[i].classList.toggle('now', now[i]); }
    }
    hit(n, great) {
      if (n.el) {
        const el = n.el;
        el.classList.add('hit');
        setTimeout(() => el.remove(), 330);
      }
      this.popup(n.lane, this.hud.t(great ? 'jamGreat' : 'jamGood'), great);
    }
    miss(n) { if (n.el) n.el.classList.add('miss'); }
    popup(lane, text, great) {
      const p = document.createElement('div');
      p.className = 'pop' + (great ? ' great' : '');
      p.textContent = text;
      p.style.top = Math.max(0, this.ringY - this.ringS * 1.25) + 'px';
      this.lanes[lane].appendChild(p);
      setTimeout(() => p.remove(), 700);
    }
    pad(lane) {
      const p = this.pads[lane];
      p.classList.add('down');
      clearTimeout(p._t);
      p._t = setTimeout(() => p.classList.remove('down'), 120);
    }
    setScore(n) { if (n !== this.last.score) { this.last.score = n; $('jam-score').textContent = n; } }
    setPart(text) { if (text !== this.last.part) { this.last.part = text; $('jam-part').textContent = text; } }
    setProgress(f) {
      const p = Math.round(G.clamp(f, 0, 1) * 200) / 2;
      if (p !== this.last.prog) { this.last.prog = p; $('jam-bar').style.width = p + '%'; }
    }
    big(text) {
      const e = $('jam-big');
      e.textContent = text;
      e.classList.remove('hidden', 'pop');
      void e.offsetWidth;
      e.classList.add('pop');
      clearTimeout(this.bigT);
      this.bigT = setTimeout(() => e.classList.add('hidden'), 700);
    }
    result(stars, hits, total, title) {
      $('jam-stars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
      $('jam-result-text').textContent = title;
      $('jam-result-sub').textContent = '🎵 ' + hits + ' / ' + total;
      $('jam-result').classList.remove('hidden');
    }
  }

  // ---------- the band ----------
  class Band {
    constructor(scene, world, hud) {
      this.scene = scene;
      this.world = world;
      this.hud = hud;
      this.stageY = world.heightAt(C.x, C.z);
      const place = (o, L, s) => {
        const h = Math.atan2(L.lookX - L.x, L.lookZ - L.z);
        o.root.position.set(L.x, world.heightAt(L.x, L.z), L.z);
        o.root.rotation.y = h;
        o.root.scale.setScalar(s);
        scene.add(o.root);
        o.heading = h;
        o.s = s;
        return o;
      };
      this.para = place(BM.buildPara(), LAYOUT.para, PARA_S);
      this.anky = place(BM.buildAnky(), LAYOUT.anky, ANKY_S);
      this.home = [this.para.root.position.clone(), this.anky.root.position.clone()]; // they hop away (Rexi's toots) and back
      this.pose = new Float32Array(6);
      this.placeInstruments();
      // the musicians and their instruments are in the way (for the kid, the raptors and the dinos)
      const obs = world.obstacles, ob = (o, lx, lz, r) => {
        const p = this.local(o, lx, lz);
        obs.push({ x: p.x, z: p.z, r, rh: 0, kind: 'band' });
      };
      ob(this.para, 0, 0.2, 0.95 * PARA_S);
      ob(this.para, 0.3, -1.5, 0.45 * PARA_S);
      ob(this.anky, 0, 0, 1.2 * ANKY_S);
      ob(this.anky, 0, 1.75, 0.55 * ANKY_S);
      ob(this.anky, 0, -2.3, 0.4 * ANKY_S);
      ob(this.anky, 0, -3.4, 0.4 * ANKY_S);
      obs.push({ x: this.rockTop.x, z: this.rockTop.z, r: 0.68, rh: 0, kind: 'band' });
      obs.push({ x: this.stonePos.x, z: this.stonePos.z, r: 0.3, rh: 0, kind: 'band' });
      obs.push({ x: this.treePos.x, z: this.treePos.z, y: this.treePos.y, h: 4.8, r: 0.3, rh: 0, kind: 'tree' });

      this.notes = new Notes(scene);
      this.ui = new JamUI(hud, (lane) => this.tap(lane), () => this.stop());
      this.spot = { x: SPOT.x, z: SPOT.z, yaw: 0 };
      this.pickRes = { kind: 'jam', x: SPOT.x, z: SPOT.z, r: SPOT.r };
      // jam camera: looks at the band from the front; the game picks the distance so the whole band fits the screen
      const xs = [this.para.root.position.x - 1.4, this.rockTop.x + 0.8, this.treePos.x + 1.5, this.local(this.anky, 0, -4.3).x];
      const minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
      this.cam = { look: new THREE.Vector3((minX + maxX) / 2, this.stageY + 1.4, C.z - 1.6), dir: new THREE.Vector3(0, 0.36, 1).normalize(), span: maxX - minX + 3.0 };
      this.actions = { tail: [], para: [], foot: [] };
      this.events = [];
      this.sfx = null;
      this.clock = 0;
      this.aBase = null;
      this.lastA = 0;
      this.perfAt = 0;
      this.tmp = new THREE.Vector3();
      this.tmp2 = new THREE.Vector3();
      this.reset();
    }

    reset() {
      if (this.jam) this.endJam(false, true);
      this.seq = null;
      this.jam = null;
      this.breakT = 1.0;
      this.variant = 0;
      this.heard = false;
      this.met = false;
      this.jams = 0;
      this.sleeping = false;
      this.sleepAmt = 0;
      this.cheerT = 0;
      this.rockSq = 0;
      this.treeShake = 0;
      this.beat = 0;
      this.zzzT = 0;
      this.blinkT = [1.5, 2.6];
      this.look = [0, 0];
      this.clearActions();
      if (this.flee) this.placeAt(0);
      this.flee = null;
    }
    clearActions() { for (const k in this.actions) this.actions[k].length = 0; }

    // local position (lx: left, lz: forward) of a musician -> world
    local(o, lx, lz) {
      const h = o.heading, s = o.s, ch = Math.cos(h), sh = Math.sin(h);
      return { x: o.root.position.x + (lx * ch + lz * sh) * s, z: o.root.position.z + (-lx * sh + lz * ch) * s };
    }
    setTail(p) {
      const t = this.anky.tail;
      for (let i = 0; i < 3; i++) { t[i].rotation.y = p[i * 2]; t[i].rotation.x = p[i * 2 + 1]; }
    }
    // the rock and the tree go exactly where Anton's club lands (forward kinematics of his tail)
    placeInstruments() {
      const a = this.anky, T = BM.TAIL, w = this.world;
      const clubAt = (pose) => { this.setTail(pose); a.root.updateMatrixWorld(true); return a.club.getWorldPosition(new THREE.Vector3()); };
      const rockHit = clubAt(T.rockHit), treeHit = clubAt(T.treeHit), treeWind = clubAt(T.treeWind);
      this.setTail(T.rest);
      const ry = w.heightAt(rockHit.x, rockHit.z), rh = Math.max(0.35, rockHit.y - 0.15 * ANKY_S - ry);
      this.rock = BM.buildDrumRock(rh, 0.62);
      this.rock.position.set(rockHit.x, ry, rockHit.z);
      this.scene.add(this.rock);
      this.rockTop = new THREE.Vector3(rockHit.x, ry + rh, rockHit.z);
      const dx = treeHit.x - treeWind.x, dz = treeHit.z - treeWind.z, dl = Math.hypot(dx, dz) || 1, off = 0.4 * ANKY_S + 0.27;
      const tx = treeHit.x + (dx / dl) * off, tz = treeHit.z + (dz / dl) * off, ty = w.heightAt(tx, tz);
      this.tree = BM.buildTree();
      this.tree.root.position.set(tx, ty, tz);
      this.tree.hole.rotation.y = Math.atan2(-dx, -dz);
      this.tree.hole.position.y = treeHit.y - ty - 0.62;
      this.scene.add(this.tree.root);
      this.treePos = new THREE.Vector3(tx, ty, tz);
      this.treeHit = treeHit;
      const sp = this.local(a, 0.98, 1.62);
      this.stone = BM.buildStone();
      this.stone.position.set(sp.x, w.heightAt(sp.x, sp.z), sp.z);
      this.stone.rotation.y = a.heading;
      this.stone.scale.setScalar(ANKY_S);
      this.scene.add(this.stone);
      this.stonePos = this.stone.position.clone();
    }

    addAction(who, a) {
      const list = this.actions[who];
      let i = list.length;
      while (i > 0 && list[i - 1].t > a.t) i--;
      list.splice(i, 0, a);
      return a;
    }

    // ---------- per frame ----------
    // c: {kid (world pos on foot or null), listener (camera position), night, zzz, sfx (null when not playing)}
    update(dt, time, c) {
      this.sfx = c.sfx;
      this.tickClock(dt);
      const now = this.clock;
      // sleep at night (not in the middle of a jam)
      if (!this.jam) {
        if (c.night > 0.65 && !this.sleeping) { this.sleeping = true; this.seq = null; this.clearActions(); }
        else if (c.night < 0.3 && this.sleeping) { this.sleeping = false; this.breakT = 1.5; }
      }
      this.sleepAmt = G.damp(this.sleepAmt, this.sleeping ? 1 : 0, 1.2, dt);
      const dl = Math.hypot(c.listener.x - C.x, c.listener.z - C.z);
      const dv = this.jam ? 1 : Math.pow(G.clamp(1 - dl / HEAR, 0, 1), 1.3);

      if (this.jam) this.updateJam(dt, now);
      else if (!this.sleeping) {
        if (this.seq && now > this.seq.t0 + this.seq.len + 0.3) { this.seq = null; this.breakT = 6 + Math.random() * 5; }
        if (!this.seq) {
          this.breakT -= dt;
          if (this.breakT <= 0) {
            this.seq = grooveSeq(this.variant++);
            this.seq.t0 = now + 0.2;
          }
        }
      }
      this.runSeq(now, dv);
      this.beat = this.seq && now >= this.seq.t0 ? ((now - this.seq.t0) / SPB) % 1 : 0;
      if (this.flee) this.updateFlee(dt, c);

      // first hellos
      if (!this.heard && !this.sleeping && this.seq && this.seq.kind === 'groove' && dl < 70) { this.heard = true; this.events.push({ type: 'heard' }); }
      const kd = c.kid ? Math.hypot(c.kid.x - SPOT.x, c.kid.z - SPOT.z) : 1e9;
      if (!this.met && !this.sleeping && kd < 16) { this.met = true; this.events.push({ type: 'meet' }); }

      this.animate(dt, time, now, c, kd);
      this.notes.update(dt);
    }

    // the band's clock follows the audio clock while it runs (tight rhythm), the game clock otherwise
    // (and whenever the audio clock stalls or jumps, so the music never freezes)
    tickClock(dt) {
      const sfx = this.sfx, expect = this.clock + dt;
      if (sfx && sfx.ready && sfx.ctx.state === 'running') {
        const a = sfx.ctx.currentTime, adv = a - this.lastA;
        this.lastA = a;
        if (this.aBase === null || adv < dt * 0.3 || Math.abs(a - this.aBase - expect) > 0.1) {
          this.aBase = a - expect;
          this.clock = expect;
        } else this.clock = expect + (a - this.aBase - expect) * 0.2;
      } else {
        this.aBase = null;
        this.clock = expect;
      }
      this.perfAt = performance.now();
    }

    runSeq(now, dv) {
      const S = this.seq;
      if (!S) return;
      while (S.iq < S.evs.length && S.t0 + S.evs[S.iq].t <= now + QUEUE) {
        const e = S.evs[S.iq++];
        this.addAction(e.who, { t: S.t0 + e.t, kind: e.kind, target: e.target, f: e.f, dur: e.dur || 0, fired: false });
      }
      while (S.ia < S.evs.length && S.t0 + S.evs[S.ia].t <= now + LOOKAHEAD) {
        const e = S.evs[S.ia++];
        this.play(e, S.t0 + e.t - now, dv);
      }
      // a jam: the kid's bubbles come up as "expected" moves (Paula breathes in, Anton swings his tail out)
      const J = this.jam;
      if (J) {
        while (J.iq < J.notes.length && J.t0 + J.notes[J.iq].t <= now + QUEUE) {
          const n = J.notes[J.iq++];
          n.expect = this.addAction(n.lane === 0 ? 'para' : 'tail', { t: J.t0 + n.t, kind: 'expect', target: n.lane === 1 ? 'rock' : 'tree', fired: false });
        }
      }
    }
    play(e, ahead, dv) {
      const sfx = this.sfx;
      if (!sfx || !sfx.ready || dv < 0.02) return;
      const when = sfx.ctx.currentTime + Math.max(0, ahead);
      if (e.kind === 'strike') {
        if (e.target === 'rock') sfx.boom(0.8 * dv, when);
        else sfx.tok(0.85 * dv, when);
      } else if (e.kind === 'toot') sfx.toot(e.f, e.dur, 0.8 * dv, when);
      else if (e.kind === 'bass') sfx.toot(e.f, e.dur, 0.36 * dv, when);
      else if (e.kind === 'clap') sfx.clap(0.6 * dv, when);
      else if (e.kind === 'tap') sfx.bonk(0.6 * dv, when);
    }

    // ---------- the jam ----------
    pick(x, z) {
      if (this.jam || this.flee || Math.hypot(x - SPOT.x, z - SPOT.z) > SPOT.r) return null;
      this.pickRes.kind = this.sleeping ? 'bandSleeps' : 'jam';
      return this.pickRes;
    }
    startJam() {
      if (this.jam || this.sleeping) return false;
      this.seq = null;
      this.clearActions();
      const t0 = this.clock + PRE;
      this.jam = {
        t0, iq: 0, hits: 0, great: 0, part: -1, big: 0, result: false,
        notes: SONG.kid.map((n) => ({ t: n.t, lane: n.lane, f: n.f, state: 0, el: null, expect: null })),
        lastTap: [-9, -9, -9],
      };
      this.seq = { kind: 'jam', evs: SONG.band, len: SONG.len, t0, ia: 0, iq: 0 };
      this.ui.open(this.jam.notes);
      this.events.push({ type: 'jam-start' });
      return true;
    }
    updateJam(dt, now) {
      const J = this.jam, st = now - J.t0, T = (k) => this.hud.t(k);
      for (const n of J.notes) if (n.state === 0 && st - n.t > WIN_GOOD) { n.state = 2; this.ui.miss(n); }
      while (J.big < SONG.big.length && st >= SONG.big[J.big][0]) {
        const b = SONG.big[J.big++][1];
        this.ui.big(b.length > 1 ? T(b) : b);
      }
      while (J.part + 1 < SONG.parts.length && st >= SONG.parts[J.part + 1][0] * BAR) {
        const key = SONG.parts[++J.part][1];
        this.ui.setPart(key ? T(key) : T('jamHow'));
      }
      if (J.part < 0) this.ui.setPart(T('jamHow'));
      this.ui.draw(J.notes, st);
      this.ui.setScore(J.hits);
      this.ui.setProgress(st / SONG.len);
      if (!J.result && st >= SONG.len) {
        J.result = true;
        const total = J.notes.length, r = J.hits / total, stars = r >= 0.75 ? 3 : r >= 0.4 ? 2 : 1;
        this.jams++;
        this.ui.result(stars, J.hits, total, T('jamResult' + stars));
        this.cheerT = 3.6;
        this.events.push({ type: 'result', stars, hits: J.hits, total, first: this.jams === 1 });
      }
      if (st >= SONG.len + 4.2) this.endJam(true);
    }
    // the kid taps a pad / key: the sound plays right away, the dinos play it, a bubble in time scores
    tap(lane) {
      const J = this.jam;
      if (!J || J.result) return;
      const at = this.clock + G.clamp((performance.now() - this.perfAt) / 1000, 0, 0.1);
      if (at - J.lastTap[lane] < 0.08) return;
      J.lastTap[lane] = at;
      const st = at - J.t0;
      let best = null, bd = WIN_GOOD;
      for (const n of J.notes) {
        if (n.lane !== lane || n.state !== 0) continue;
        const d = Math.abs(n.t - st);
        if (d <= bd) { bd = d; best = n; }
      }
      if (best) {
        best.state = 1;
        J.hits++;
        if (bd <= WIN_GREAT) J.great++;
        if (best.expect) best.expect.kind = 'done';
        this.ui.hit(best, bd <= WIN_GREAT);
      }
      const sfx = this.sfx;
      if (lane === 0) {
        const f = best ? best.f : FREE[(Math.random() * FREE.length) | 0];
        if (sfx) sfx.toot(f, 0.5, 0.85);
        this.addAction('para', { t: at, kind: 'toot', dur: 0.5, f, kid: true, fired: false });
      } else {
        if (sfx) { if (lane === 1) sfx.boom(0.95); else sfx.tok(0.95); }
        this.addAction('tail', { t: at + 0.06, kind: 'strike', target: lane === 1 ? 'rock' : 'tree', kid: true, fired: false });
      }
      this.ui.pad(lane);
      this.events.push({ type: 'kid-hit', lane, good: !!best });
    }
    stop() { if (this.jam) this.endJam(this.jam.result); }
    endJam(finished, silent) {
      this.jam = null;
      this.seq = null;
      this.clearActions();
      this.ui.close();
      this.breakT = 5;
      if (!silent) this.events.push({ type: 'jam-end', finished });
    }
    // the dino's call: Paula answers with a happy "tröö-tröööt"
    hearRoar(x, z) {
      if (this.sleeping || this.jam || Math.hypot(x - C.x, z - C.z) > 120) return;
      const t = this.clock + 1.1;
      this.addAction('para', { t, kind: 'toot', dur: 0.32, f: N.C4, fired: false });
      this.addAction('para', { t: t + 0.42, kind: 'toot', dur: 0.75, f: N.F4, fired: false });
      if (this.sfx && this.sfx.ready) {
        const d = Math.hypot(x - C.x, z - C.z), v = 0.35 + 0.6 * G.clamp(1 - d / 120, 0, 1), w = this.sfx.ctx.currentTime + 1.1;
        this.sfx.toot(N.C4, 0.32, v, w);
        this.sfx.toot(N.F4, 0.75, v, w + 0.42);
      }
    }

    // Rexi tooted at (x, z): the music stops, Paula honks "tröt-tröööt!", Anton grunts, both hop away – and come back
    smell(x, z, range) {
      const d = Math.hypot(x - C.x, z - C.z);
      if (this.jam || this.flee || d > (range || 32)) return false;
      const away = this.home.map((h) => { const dx = h.x - x, dz = h.z - z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; });
      this.flee = { t: -(0.35 + d * 0.02), away };
      return true;
    }
    updateFlee(dt, c) {
      const F = this.flee, t0 = F.t;
      F.t += dt;
      if (t0 < 0 && F.t >= 0) {
        this.seq = null;
        this.clearActions();
        this.breakT = 5;
        this.cheerT = 0;
        this.sleepAmt = Math.min(this.sleepAmt, 0.15); // wide awake for a moment, even at night
        const now = this.clock;
        this.addAction('para', { t: now + 0.02, kind: 'toot', dur: 0.12, f: N.A4, fired: false });
        this.addAction('para', { t: now + 0.2, kind: 'toot', dur: 0.3, f: N.C5, fired: false });
        const sfx = this.sfx;
        if (sfx && sfx.ready) {
          const dl = Math.hypot(c.listener.x - C.x, c.listener.z - C.z), v = 0.3 + 0.6 * G.clamp(1 - dl / 90, 0, 1), w = sfx.ctx.currentTime + 0.03;
          sfx.toot(N.A4, 0.12, v, w);
          sfx.toot(N.C5, 0.3, v, w + 0.18);
          sfx.roar(2.7, v * 0.55); // Anton: "hmpf!"
        }
      }
      if (F.t >= 3.6) { this.flee = null; this.placeAt(0); return; }
      this.placeAt(F.t);
    }
    // away (0–0.9 s, three hops), wait and shake the head, back home (2.2–3.6 s)
    placeAt(t) {
      const out = t <= 0 ? 0 : t < 0.9 ? G.smoothstep(0, 0.9, t) : t < 2.2 ? 1 : 1 - G.smoothstep(2.2, 3.6, t);
      const hop = t <= 0 ? 0 : t < 0.9 ? Math.abs(Math.sin((t / 0.9) * Math.PI * 3)) * 0.32 : t > 2.2 && t < 3.6 ? Math.abs(Math.sin(((t - 2.2) / 1.4) * Math.PI * 3)) * 0.22 : 0;
      const turn = t <= 0 ? 0 : t < 0.9 ? G.smoothstep(0, 0.25, t) : 1 - G.smoothstep(0.9, 1.5, t);
      const shake = t > 1.0 && t < 1.9 ? Math.sin(t * 34) * 0.4 : 0;
      [this.para, this.anky].forEach((o, i) => {
        const h = this.home[i], a = this.flee ? this.flee.away[i] : { x: 0, z: 0 }, dist = i ? 2.0 : 2.6;
        const x = h.x + a.x * dist * out, z = h.z + a.z * dist * out;
        o.root.position.set(x, this.world.heightAt(x, z) + hop, z);
        o.root.rotation.y = o.heading + G.angleDiff(o.heading, Math.atan2(a.x, a.z)) * turn;
      });
      this.para.neck.rotation.z = shake * 0.6;
      this.anky.head.rotation.z = shake;
    }

    // ---------- looks ----------
    animate(dt, time, now, c, kd) {
      const p = this.para, a = this.anky, sl = this.sleepAmt, awake = 1 - sl, w = this.world;
      const playing = !!this.seq && now >= this.seq.t0 - 0.2;
      const bob = playing ? Math.sin(this.beat * Math.PI) : 0;
      this.cheerT = Math.max(0, this.cheerT - dt);
      const cheer = Math.min(1, this.cheerT * 2);
      // where the kid is (heads turn towards a kid nearby)
      for (let i = 0; i < 2; i++) {
        const o = i ? a : p;
        let want = 0;
        if (c.kid && kd < 15 && sl < 0.5) want = G.clamp(G.angleDiff(o.heading, Math.atan2(c.kid.x - o.root.position.x, c.kid.z - o.root.position.z)), -0.75, 0.75);
        this.look[i] = G.damp(this.look[i], want, 3, dt);
      }
      // blinking (eyes shut while asleep)
      for (let i = 0; i < 2; i++) {
        this.blinkT[i] -= dt;
        if (this.blinkT[i] < -0.13) this.blinkT[i] = 2 + Math.random() * 3.5;
        (i ? a : p).lids.visible = sl > 0.5 || this.blinkT[i] < 0;
      }

      // --- Paula ---
      let toot = 0, inhale = 0, clap = 0, bass = 0;
      const pa = this.actions.para;
      while (pa.length && pa[0].t < now - 4) pa.shift();
      for (const x of pa) {
        const u = now - x.t;
        if (x.kind === 'toot') {
          if (u > -0.06 && u < x.dur + 0.2) toot = Math.max(toot, u < 0 ? 1 + u / 0.06 : u < x.dur ? 1 : 1 - (u - x.dur) / 0.2);
          if (!x.fired && u >= 0) {
            x.fired = true;
            p.bell.getWorldPosition(this.tmp);
            this.notes.emit(this.tmp.x, this.tmp.y, this.tmp.z, x.kid ? LANE_COL[0] : NOTE_COLS[(Math.random() * NOTE_COLS.length) | 0], x.kid ? 0.75 : 0.6);
            if (x.dur > 0.6 || x.kid) this.notes.emit(this.tmp.x, this.tmp.y + 0.3, this.tmp.z, NOTE_COLS[(Math.random() * NOTE_COLS.length) | 0], 0.5);
          }
        } else if (x.kind === 'expect') {
          if (u > -0.45 && u < 0.1) inhale = Math.max(inhale, G.smoothstep(-0.45, -0.12, u) * (1 - G.smoothstep(0, 0.1, u)));
        } else if (x.kind === 'clap') {
          if (u > -0.14 && u < 0.24) clap = Math.max(clap, u < 0 ? G.smoothstep(-0.14, 0, u) : 1 - G.smoothstep(0, 0.22, u));
          if (!x.fired && u >= 0) {
            x.fired = true;
            if (Math.random() < 0.5) { p.head.getWorldPosition(this.tmp); this.notes.emit(this.tmp.x, this.tmp.y - 0.7, this.tmp.z, 0xffffff, 0.35); }
          }
        } else if (x.kind === 'bass') {
          if (u >= 0 && u < x.dur + 0.1) bass = Math.max(bass, 1 - u / (x.dur + 0.1));
        }
      }
      p.body.position.y = 0.035 * bob * awake + Math.sin(time * 1.3) * 0.012 + cheer * Math.abs(Math.sin(time * 9)) * 0.08;
      p.body.rotation.z = Math.sin(time * 0.9) * 0.015 + (playing ? Math.sin(this.beat * Math.PI * 2) * 0.02 : 0);
      p.neck.rotation.x = G.damp(p.neck.rotation.x, -0.12 * toot + 0.55 * sl - 0.06 * bob, 10, dt);
      p.neck.rotation.y = G.damp(p.neck.rotation.y, this.look[0] * 0.45 * awake, 6, dt);
      p.head.rotation.x = G.damp(p.head.rotation.x, -0.4 * toot + 0.16 * inhale - 0.1 * bass + 0.35 * sl - cheer * 0.3, 14, dt);
      p.head.rotation.y = G.damp(p.head.rotation.y, this.look[0] * 0.55 * awake, 6, dt);
      p.throat.scale.setScalar(G.damp(p.throat.scale.x, 1 + 0.75 * toot + 0.3 * bass - 0.25 * inhale, 16, dt));
      const armUp = cheer * (0.9 + Math.sin(time * 10) * 0.25);
      p.arms[0].rotation.y = -0.68 * clap;
      p.arms[1].rotation.y = 0.68 * clap;
      p.arms[0].rotation.x = p.arms[1].rotation.x = -0.25 * clap - armUp + 0.25 * sl;
      p.tail[0].rotation.y = Math.sin(time * 1.1) * 0.06 + (playing ? Math.sin(this.beat * Math.PI * 2) * 0.05 : 0) + cheer * Math.sin(time * 8) * 0.15;
      p.tail[1].rotation.y = Math.sin(time * 1.1 - 0.8) * 0.1;

      // --- Anton: tail (wind up, swing, hit), foot taps, nodding ---
      const T = BM.TAIL, P = this.pose, ta = this.actions.tail;
      while (ta.length && ta[0].t < now - 2) ta.shift();
      for (let i = 0; i < 6; i++) P[i] = T.rest[i];
      P[0] += Math.sin(time * 0.8) * 0.05 * awake + cheer * Math.sin(time * 9) * 0.35;
      let next = null, last = null;
      for (const x of ta) {
        if (x.kind === 'done') continue;
        if (x.t <= now + 0.07) { if (x.kind === 'strike') last = x; } else if (!next) next = x;
        if (!x.fired && x.t <= now) { x.fired = true; if (x.kind === 'strike') this.impact(x.target, !!x.kid); }
      }
      if (next && next.t - now < 0.5) mixPose(P, next.target === 'rock' ? T.rockWind : T.treeWind, G.smoothstep(0.5, 0.12, next.t - now));
      if (last) {
        const u = now - last.t, k = u < 0 ? G.smoothstep(-0.07, 0, u) : 1 - G.smoothstep(0.05, 0.34, u);
        if (k > 0) mixPose(P, last.target === 'rock' ? T.rockHit : T.treeHit, k);
      }
      this.setTail(P);
      a.body.rotation.y = -0.06 * (P[0] + P[2]);
      a.body.position.y = Math.sin(time * 1.1) * 0.01;
      let lift = 0;
      const fa = this.actions.foot;
      while (fa.length && fa[0].t < now - 2) fa.shift();
      for (const x of fa) {
        const u = now - x.t;
        if (u > -0.3 && u < 0) lift = Math.max(lift, G.smoothstep(-0.3, -0.14, u) * (1 - G.smoothstep(-0.07, 0, u)));
        if (!x.fired && u >= 0) {
          x.fired = true;
          w.puffs.emit(this.stonePos.x, this.stonePos.y + 0.2, this.stonePos.z, 0.18, 0, 0.5, 0, 0.4);
          this.notes.emit(this.stonePos.x, this.stonePos.y + 0.5, this.stonePos.z, 0xffd23a, 0.4);
        }
      }
      a.legFL.rotation.x = -0.6 * lift;
      a.head.rotation.x = G.damp(a.head.rotation.x, 0.12 * bob * awake + 0.22 * sl - cheer * 0.25, 10, dt);
      a.head.rotation.y = G.damp(a.head.rotation.y, this.look[1] * 0.7 * awake, 6, dt);
      a.head.position.y = 0.48 - 0.1 * sl + cheer * Math.abs(Math.sin(time * 9)) * 0.06;

      // --- the instruments ---
      this.rockSq = G.damp(this.rockSq, 0, 9, dt);
      this.rock.scale.set(1 + this.rockSq * 0.06, 1 - this.rockSq * 0.12, 1 + this.rockSq * 0.06);
      this.treeShake = G.damp(this.treeShake, 0, 4, dt);
      this.tree.crown.rotation.z = Math.sin(time * 31) * 0.07 * this.treeShake + Math.sin(time * 0.7) * 0.01;
      this.tree.crown.rotation.x = Math.cos(time * 27) * 0.05 * this.treeShake;

      // --- snoring ---
      if (sl > 0.7) {
        this.zzzT -= dt;
        if (this.zzzT <= 0 && c.zzz) {
          this.zzzT = 1.5 + Math.random() * 0.6;
          for (const o of [p, a]) { o.head.getWorldPosition(this.tmp); c.zzz.emit(this.tmp.x, this.tmp.y + 0.5, this.tmp.z, 0.7); }
        }
      }
    }
    impact(target, kid) {
      const w = this.world;
      if (target === 'rock') {
        const R = this.rockTop;
        this.rockSq = 1;
        w.puffs.emit(R.x + 0.3, R.y - 0.1, R.z, 0.28, 0.6, 0.5, 0, 0.5);
        w.puffs.emit(R.x - 0.3, R.y - 0.1, R.z, 0.28, -0.6, 0.5, 0, 0.5);
        w.ripples.emit(R.x, this.rock.position.y + 0.05, R.z, 0.9, 0.6);
        if (kid || Math.random() < 0.35) this.notes.emit(R.x, R.y + 0.3, R.z, kid ? LANE_COL[1] : NOTE_COLS[(Math.random() * NOTE_COLS.length) | 0], 0.55);
      } else {
        const t = this.treePos;
        this.treeShake = 1;
        w.sparkles.burst(t.x, t.y + 3.4, t.z, 7, 1.8, [0x6fcf4a, 0x4f9a3f, 0xa8e06a], 1.3, 2.5);
        if (kid || Math.random() < 0.35) this.notes.emit(this.treeHit.x, this.treeHit.y + 0.5, this.treeHit.z, kid ? LANE_COL[2] : NOTE_COLS[(Math.random() * NOTE_COLS.length) | 0], 0.55);
      }
      if (kid) {
        const P = target === 'rock' ? this.rockTop : this.treeHit;
        w.sparkles.burst(P.x, P.y + 0.3, P.z, 8, 2.2, [0xffd23a, 0xffffff], 0.6, 3);
      }
    }

    // minimap: a ♪ for the band (stays on the map edge when it is far away)
    mark(out) {
      out.push({ x: C.x, z: C.z, r: 11, color: this.sleeping ? '#6a5a8a' : '#b06ad8', glyph: '♪', edge: true });
      return out;
    }
  }

  function mixPose(P, Q, k) { for (let i = 0; i < 6; i++) P[i] += (Q[i] - P[i]) * k; }

  G.Band = Band;
  G.BAND = { SONG, SPOT, BPM, LEAD, WIN_GOOD, WIN_GREAT };
})();
