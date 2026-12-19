/* Argentino – Dino Ride · setup, input, cameras, NPC dinos, stars and the game loop */
(function () {
  'use strict';
  const G = window.G;
  const W = G.WORLD;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const lowQ = params.get('q') === 'low';
  let savedLang = null;
  try { savedLang = localStorage.getItem('argentino-lang'); } catch (e) { /* ignore */ }
  const lang0 = params.get('lang') || savedLang || ((navigator.language || 'en').toLowerCase().indexOf('de') === 0 ? 'de' : 'en');
  const hud = new G.HUD(lang0, coarse);

  // ---------- renderer, scene, lights, cameras ----------
  const renderer = new THREE.WebGLRenderer({ antialias: !lowQ, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('debug') });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowQ ? 1 : coarse ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = !lowQ;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('app').appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  const touch = new G.TouchControls(canvas, () => hud.isTouch);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(W.FOG);
  scene.fog = new THREE.Fog(W.FOG, 120, 560);
  const hemi = new THREE.HemisphereLight(0xd6ecff, 0x6b7f4a, 0.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d4, 0.85);
  sun.castShadow = !lowQ;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const moonLight = new THREE.DirectionalLight(0x9fb4ff, 0); // soft blue moonlight, no shadows
  scene.add(moonLight, moonLight.target);
  const fpCam = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 2200);
  const orbitCam = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 2200);

  // ---------- game state ----------
  const GEARS = [0, 2.2, 4.2, 6.5]; // m/s: stop, slow, walk, fast
  const IDLE = { mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, run: false, interact: false, steer: 0 };
  let world, dino, mama, baby, dinos, obstacles, player, ai, mapBg, dayNight, raptors, band, pet, total = 0;
  const START_H = params.has('time') ? G.clamp(parseFloat(params.get('time')) || 0, 0, 24) : G.DAYNIGHT.START_HOUR;
  let sleep = null, duskShown = false, fallsShown = false, isleShown = false, spyReq = false, tootReq = false, tootHintT = 0;
  const sfx = new G.SoundFX();
  let state = 'loading'; // loading | start | play | pause | win
  let view = params.get('view') === 'orbit' ? 'orbit' : 'fp';
  let gear = 0, collected = 0, time = 0;
  let orbitYaw = 0.7, orbitPitch = 0.42, orbitDist = 46, orbitCur = 46, footDist = 9;
  const camTarget = new THREE.Vector3(), focusPos = new THREE.Vector3(), actionPos = new THREE.Vector3();
  const kidObs = { x: 0, z: 0, r: 0, rh: 0, kind: 'kid' }; // the kid on foot, for the wild dinos
  const mapFocus = { x: 0, z: 0, heading: 0, kid: true };
  const raptorCtx = { kid: null, kidOnDino: true, dino: null, dinos: null, night: 0, rideCtl: null, zzz: null };
  const rideCtl = { throttle: 0, turn: 0, sprint: false, jump: false };
  const raptorMarks = [];
  const bandCtx = { kid: null, listener: new THREE.Vector3(), night: 0, zzz: null, sfx: null };
  const petCtx = { player: null, playing: false, jam: false, beat: 0, zzz: null, hearts: null, sparkles: null, puffs: null, island: false };
  const camP = new THREE.Vector3();
  const jamFrom = { pos: new THREE.Vector3(), look: new THREE.Vector3() }, jamLook = new THREE.Vector3();
  let jamBlend = 0;
  let orbitBase = 0;
  let camTargetInit = false, wasOffDino = false;
  let lastTick = 0, edgeToastT = 0, roarCD = 0, fireT = 0, fireNext = 0, mapT = 0, blockedT = 0, lastX = 0, lastZ = 0;
  const timers = [];
  const after = (sec, fn) => timers.push({ t: sec, fn });
  const tmpV = new THREE.Vector3(), target = new THREE.Vector3(), dinoCenter = new THREE.Vector3();

  // ---------- input ----------
  const keys = {}, pressed = {};
  let mouseDX = 0, mouseDY = 0, dragging = false, wasLocked = false, suppressPause = false;
  const isLocked = () => document.pointerLockElement === canvas;
  function lock() {
    if (hud.isTouch || !canvas.requestPointerLock || isLocked()) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* drag-to-look still works */ }
  }
  function unlock() {
    if (!isLocked()) return;
    suppressPause = true;
    document.exitPointerLock();
  }
  // jam keys: A / ← / 1 toot, S / ↓ / Space / 2 boom, D / → / 3 tok (J K L too)
  const JAM_KEYS = {
    KeyA: 0, ArrowLeft: 0, KeyJ: 0, Digit1: 0, Numpad1: 0,
    KeyS: 1, ArrowDown: 1, KeyK: 1, Digit2: 1, Numpad2: 1, Space: 1,
    KeyD: 2, ArrowRight: 2, KeyL: 2, Digit3: 2, Numpad3: 2,
  };
  const jamKey = (code) => (band && band.jam && state === 'play' && JAM_KEYS[code] !== undefined ? (band.tap(JAM_KEYS[code]), true) : false);
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    if (!e.repeat) pressed[e.code] = (pressed[e.code] || 0) + 1; // count presses, several can land in one frame
    keys[e.code] = true;
    if (!e.repeat) jamKey(e.code); // the jam plays the sound right in the key handler (no frame delay)
    if (e.code === 'Escape' && state === 'play' && !isLocked()) pause();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  document.addEventListener('pointerlockchange', () => {
    if (isLocked()) { wasLocked = true; return; }
    if (wasLocked && state === 'play' && !suppressPause) pause();
    wasLocked = false;
    suppressPause = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (state !== 'play' || e.button !== 0 || hud.isTouch || (band && band.jam)) return; // in touch mode the on-screen controls handle the view; in the jam the mouse plays the pads
    dragging = true;
    lock();
  });
  window.addEventListener('mouseup', () => { dragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (state === 'play' && !hud.isTouch && (isLocked() || dragging)) { mouseDX += e.movementX || 0; mouseDY += e.movementY || 0; }
  });
  canvas.addEventListener('wheel', (e) => {
    const k = 1 + e.deltaY * 0.001;
    if (player && player.offDino) footDist = G.clamp(footDist * k, 3.5, 40);
    else orbitDist = G.clamp(orbitDist * k, 18, 110);
  }, { passive: true });
  // auto-detect tablets, unless controls were picked in the menu
  window.addEventListener('touchstart', () => { if (!hud.isTouch && !hud.userChoice) hud.setTouch(true); }, { passive: true });
  hud.onControls = () => {
    touch.reset();
    dragging = false;
    mouseDX = mouseDY = 0;
  };

  function readInput() {
    const k = (c) => !!keys[c];
    const fwd = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    const rgt = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    const inp = {
      mx: G.clamp(rgt + touch.joyX, -1, 1),
      my: G.clamp(fwd + touch.joyY, -1, 1),
      lookX: mouseDX * 0.0024 + touch.lookDX * 0.006,
      lookY: mouseDY * 0.0024 + touch.lookDY * 0.006,
      jump: !!pressed.Space || touch.take('jump'),
      run: k('ShiftLeft') || k('ShiftRight'),
      interact: !!(pressed.KeyE || pressed.Enter || pressed.NumpadEnter) || touch.take('use'),
      steer: G.clamp(rgt + touch.joyX, -1, 1),
      gearUp: (pressed.KeyW || 0) + (pressed.ArrowUp || 0) + (touch.take('faster') ? 1 : 0),
      gearDown: (pressed.KeyS || 0) + (pressed.ArrowDown || 0) + (touch.take('slower') ? 1 : 0),
      roar: !!pressed.KeyR || touch.take('roar'),
      view: !!(pressed.KeyC || pressed.KeyV) || touch.take('view'),
      spy: !!pressed.KeyT,
      toot: !!pressed.KeyF || touch.take('toot'),
      mute: !!pressed.KeyM,
    };
    // on touch, flicking the stick up/down at the wheel changes the speed
    if (touch.joyY > 0.75 && !touch.flick) { inp.gearUp++; touch.flick = true; }
    else if (touch.joyY < -0.75 && !touch.flick) { inp.gearDown++; touch.flick = true; }
    else if (Math.abs(touch.joyY) < 0.4) touch.flick = false;
    mouseDX = mouseDY = 0;
    touch.lookDX = touch.lookDY = 0;
    for (const c in pressed) pressed[c] = 0;
    return inp;
  }

  // ---------- wild dinos: mama wanders around her meadow, baby follows mama ----------
  class WanderAI {
    constructor(d, home, leader) {
      this.d = d; this.home = home; this.leader = leader;
      this.target = null; this.wait = 1 + Math.random() * 2; this.stuck = 0;
      this.lx = d.x; this.lz = d.z;
      this.fleeT = 0; this.fleeX = 0; this.fleeZ = 0;
    }
    // Rexi tooted: off we go for a moment (away from the smell)
    flee(x, z) {
      this.fleeT = 4.5;
      this.fleeX = x;
      this.fleeZ = z;
      this.target = null;
      this.wait = 2 + Math.random() * 3;
      this.d.speed = Math.max(this.d.speed, 1.2);
    }
    pick(awayFrom) {
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * this.home.r;
        const x = this.home.x + Math.cos(a) * r, z = this.home.z + Math.sin(a) * r;
        if (awayFrom && Math.hypot(x - awayFrom.x, z - awayFrom.z) < 35) continue;
        if (world.heightAt(x, z) < W.WATER_Y + 0.5) continue;
        return { x, z };
      }
      return { x: this.home.x, z: this.home.z };
    }
    update(dt) {
      const d = this.d;
      const v = Math.hypot(d.x - this.lx, d.z - this.lz) / dt;
      this.lx = d.x;
      this.lz = d.z;
      if (this.fleeT > 0) {
        this.fleeT -= dt;
        d.sleeping = false;
        const diff = G.angleDiff(d.heading, Math.atan2(d.x - this.fleeX, d.z - this.fleeZ));
        d.ctl.steer = G.clamp(-diff * 1.8, -1, 1);
        d.ctl.targetSpeed = this.leader ? 3.6 : 3.0;
        return;
      }
      // wild dinos sleep at night (standing, head down)
      if (dayNight.night > 0.65) d.sleeping = true;
      else if (dayNight.night < 0.3) d.sleeping = false;
      if (d.sleeping) {
        d.ctl.steer = G.damp(d.ctl.steer, 0, 3, dt);
        d.ctl.targetSpeed = 0;
        this.target = null;
        this.wait = 1 + Math.random() * 3;
        this.stuck = 0;
        return;
      }
      let tx = null, tz = null, cruise = 0;
      if (this.leader) {
        const L = this.leader, lx = 5, lz = -8;
        tx = L.x + (lx * L.ch + lz * L.sh);
        tz = L.z + (-lx * L.sh + lz * L.ch);
        const dist = Math.hypot(tx - d.x, tz - d.z);
        cruise = dist > 14 ? 2.6 : dist > 4 ? Math.max(1.2, L.speed) : 0;
      } else {
        const pd = Math.hypot(dino.x - d.x, dino.z - d.z);
        if (pd < 24 && (!this.target || Math.hypot(this.target.x - dino.x, this.target.z - dino.z) < 30)) {
          this.target = this.pick(dino);
          this.wait = 0;
        }
        if (!this.target) {
          this.wait -= dt;
          if (this.wait <= 0) this.target = this.pick(null);
        } else {
          tx = this.target.x;
          tz = this.target.z;
          cruise = 1.6;
          this.stuck = d.speed > 0.5 && v < 0.3 ? this.stuck + dt : 0;
          if (Math.hypot(tx - d.x, tz - d.z) < 5 || this.stuck > 4) {
            this.target = null;
            this.wait = 3 + Math.random() * 6;
            this.stuck = 0;
            tx = null;
          }
        }
      }
      if (tx !== null && cruise > 0) {
        const diff = G.angleDiff(d.heading, Math.atan2(tx - d.x, tz - d.z));
        d.ctl.steer = G.clamp(-diff * 1.8, -1, 1);
        d.ctl.targetSpeed = cruise * (Math.abs(diff) > 1.0 ? 0.35 : 1);
      } else {
        d.ctl.steer = G.damp(d.ctl.steer, 0, 3, dt);
        d.ctl.targetSpeed = 0;
      }
    }
  }

  // ---------- game actions ----------
  function setGear(g, silent) {
    const ng = G.clamp(g, 0, 3);
    if (ng !== gear && !silent) sfx.clunk();
    gear = ng;
    dino.ctl.gear = gear;
    dino.ctl.targetSpeed = GEARS[gear];
  }
  hud.onGear = (g) => { if (player && player.mode === 'helm') setGear(g); };

  function startHint() { return hud.t(hud.isTouch ? 'touchStartHint' : 'startHint'); }

  function doRoar(force) {
    if (roarCD > 0 && !force) return;
    roarCD = 2.4;
    dino.roar(1);
    sfx.roar(1, 1);
    for (const r of [[mama, 1.3, 1.35], [baby, 2.0, 2.3]]) {
      const d = r[0], dist = Math.hypot(d.x - dino.x, d.z - dino.z);
      if (dist < 170 && !d.sleeping) after(r[1], () => { d.roar(r[2]); sfx.roar(r[2], G.clamp(1 - dist / 190, 0.12, 0.8)); });
    }
    raptors.hearRoar(dino.x, dino.z);
    band.hearRoar(dino.x, dino.z);
  }
  // how loud something at world position p is, heard from the camera (1 = right here, 0 = range metres away)
  function volAt(p, range) {
    activeCam().getWorldPosition(camP);
    return G.clamp(1 - camP.distanceTo(p) / range, 0, 1);
  }
  // Rexi tooted at world position at: pfffrt! Every dino close enough smells it: a little roar, and off they run
  function onToot(at) {
    const SMELL = 40;
    sfx.fart(0.35 + 0.65 * volAt(at, 40));
    let n = 0;
    // the mama and baby dino: a small roar, a head shake, and they waddle off for a moment
    [[mama, ai[0], 1.7], [baby, ai[1], 2.6]].forEach((r) => {
      const d = r[0], dist = Math.max(0, Math.hypot(d.x - at.x, d.z - at.z) - 4 * d.s);
      if (dist > SMELL) return;
      n++;
      after(0.4 + dist * 0.02, () => {
        d.sleeping = false;
        d.roar(r[2]);
        d.shakeHead();
        sfx.roar(r[2], 0.12 + 0.5 * volAt(d.headW, 170));
        r[1].flee(at.x, at.z);
      });
    });
    // your own dino: a little grumble and a head shake (it stays where it is – you might be on its back)
    if (Math.max(0, Math.hypot(dino.x - at.x, dino.z - at.z) - 4) < SMELL) {
      n++;
      after(0.5, () => {
        if (!dino.roaring) { dino.roar(1.6); sfx.roar(1.6, 0.12 + 0.4 * volAt(dino.headW, 170)); }
        dino.shakeHead();
      });
    }
    n += raptors.smell(at.x, at.z, 30);
    if (band.smell(at.x, at.z, 32)) n += 2;
    hud.toast(hud.pick(n > 0 ? 'tootsRun' : 'toots'), 2.6);
    if (tootHintT > 0) { tootHintT = 0; hud.hintToot(false); }
  }
  function toggleView() {
    view = view === 'fp' ? 'orbit' : 'fp';
    if (view === 'orbit') { orbitYaw = 0.7; orbitPitch = 0.42; }
    hud.toast(hud.t(view === 'fp' ? (player.offDino ? 'viewEyes' : 'viewFp') : player.offDino ? 'viewFoot' : 'viewOrbit'), 1.6);
  }
  function toggleMute() {
    sfx.setMuted(!sfx.muted);
    $('btn-sound').textContent = sfx.muted ? '🔇' : '🔊';
    hud.toast(hud.t(sfx.muted ? 'soundOff' : 'soundOn'), 1.4);
  }

  function onStep(d, wx, wz) {
    const gy = world.heightAt(wx, wz), lvl = world.waterLevelAt(wx, wz), water = gy < lvl - 0.1;
    activeCam().getWorldPosition(tmpV);
    const dist = Math.hypot(tmpV.x - wx, tmpV.z - wz);
    const vol = d === dino ? 0.6 : G.clamp(1 - dist / 140, 0, 1) * 0.9 * d.s;
    if (state !== 'loading' && state !== 'start') sfx.thump(vol, water);
    if (water) {
      world.ripples.emit(wx, lvl + 0.08, wz, 1.6 * d.s, 1.8);
      world.sparkles.burst(wx, lvl + 0.4, wz, 12, 5 * d.s, [0xbfe8ff, 0xffffff], 0.7, 12);
    } else {
      for (let i = 0; i < 3; i++) {
        world.puffs.emit(wx + (Math.random() - 0.5) * 1.6 * d.s, gy + 0.25, wz + (Math.random() - 0.5) * 1.6 * d.s,
          (0.45 + Math.random() * 0.45) * d.s, (Math.random() - 0.5) * 2, 0.9, (Math.random() - 0.5) * 2, 0.9);
      }
    }
    if (view === 'fp') {
      if (!player.offDino) { if (d === dino) player.shake = Math.max(player.shake, 0.03); }
      else { // on foot, the ground shakes when a dino walks by
        player.worldPos(tmpV);
        const k = 1 - Math.hypot(tmpV.x - wx, tmpV.z - wz) / 22;
        if (k > 0) player.shake = Math.max(player.shake, 0.045 * k * d.s);
      }
    }
  }

  function checkStars() {
    for (const s of world.stars) {
      if (s.collected) continue;
      if (Math.hypot(s.x - dino.x, s.z - dino.z) < 6.5 || Math.hypot(s.x - dino.headW.x, s.z - dino.headW.z) < 3.8) {
        world.collectStar(s);
        collected++;
        sfx.chime();
        hud.setStars(collected, total, true);
        pet.setStars(collected, total); // the egg in the hut wiggles
        hud.toast('⭐ ' + hud.t('starFound').replace('{n}', collected).replace('{t}', total));
        if (collected >= total) win();
      }
    }
  }

  // ---------- going to bed: lie down, the screen dims, time flies by, wake up ----------
  const SLEEP_T = { lie: 0.9, fadeIn: 1.0, lapse: 3.8, fadeOut: 1.6 };
  function goToSleep() {
    const toNight = !dayNight.dark, from = dayNight.hours;
    const to = toNight ? G.DAYNIGHT.NAP_TO : G.DAYNIGHT.WAKE_AT;
    sleep = { t: 0, from, delta: (((to - from) % 24) + 24) % 24, toNight, woke: false };
    duskShown = true; // the bed is found – no "go to bed" hint right after waking up at night
    setGear(0, true); // the dino rests too
    dino.sleeping = true;
    sfx.lullaby();
    hud.sleepMessage(hud.t(toNight ? 'napTime' : 'goodNight'), '💤');
  }
  function updateSleep(dt) {
    if (!sleep) return;
    sleep.t += dt;
    const S = SLEEP_T, t = sleep.t, t1 = S.lie, t2 = t1 + S.fadeIn, t3 = t2 + S.lapse;
    let fade = 1;
    if (t < t1) fade = 0;
    else if (t < t2) fade = (t - t1) / S.fadeIn;
    else if (t < t3) dayNight.setHours(sleep.from + sleep.delta * G.smoothstep(0, 1, (t - t2) / S.lapse));
    else {
      if (!sleep.woke) {
        sleep.woke = true;
        dayNight.setHours(sleep.from + sleep.delta);
        const msg = hud.t(sleep.toNight ? 'nightNow' : 'goodMorning'), icon = sleep.toNight ? '🌙' : '☀️';
        hud.sleepMessage(msg, icon);
        hud.toast(icon + ' ' + msg, 3);
        if (sleep.toNight) sfx.owl(0.7);
        else sfx.morning();
      }
      fade = 1 - (t - t3) / S.fadeOut;
      if (fade <= 0) {
        fade = 0;
        sleep = null;
        player.canGetUp = true;
      }
    }
    hud.setSleepFade(fade);
  }

  function win() {
    state = 'win';
    setGear(0, true);
    fireT = 9;
    fireNext = 0;
    $('win-egg').classList.toggle('hidden', !pet.allStars()); // the reward: the egg in the hut is about to hatch
    after(0.4, () => sfx.fanfare());
    after(1.0, () => doRoar(true));
    after(1.8, () => { unlock(); hud.showWin(true); });
  }
  function resetGame() {
    dino.place(W.START.x, W.START.z, W.START.heading);
    mama.place(W.NPC_HOME.x, W.NPC_HOME.z, 0.8);
    baby.place(W.NPC_HOME.x + 8, W.NPC_HOME.z - 7, 0.8);
    player.reset();
    camTargetInit = false;
    wasOffDino = false;
    dino.ctl.steer = 0;
    setGear(0, true);
    world.resetStars();
    collected = 0;
    hud.setStars(0, total);
    dayNight.setHours(START_H);
    sleep = null;
    duskShown = false;
    fallsShown = false;
    hud.setSleepFade(0);
    for (const d of dinos) { d.sleeping = false; d.sleepAmt = 0; }
    raptors.reset();
    band.reset();
    pet.reset();
    resetTelescope();
    applyViewOffset();
  }
  // the telescope from the top of the treetop island: back on its tripod
  function resetTelescope() {
    const ts = world.isle && world.isle.telescope;
    if (ts) { ts.taken = false; ts.scope.visible = true; ts.tripod.visible = true; }
    isleShown = false;
    spyReq = false;
    $('btn-spy').classList.add('hidden');
  }
  // look through your telescope (T / 🔭): wherever you walk, on foot or on the terrace
  function toggleSpy() {
    if (!player.spyglass || band.jam) return;
    if (player.spying) { player.spying = false; sfx.clunk(); }
    else if (player.mode === 'ground' || player.mode === 'walk') {
      player.spying = true;
      player.pitch = 0.04;
      sfx.clunk();
    }
  }
  function takeTelescope() {
    const ts = world.isle && world.isle.telescope;
    if (!ts || ts.taken) return;
    ts.taken = true;
    ts.scope.visible = false;
    ts.tripod.visible = false; // the kid takes it with its stand (folded up)
    player.spyglass = true;
    player.spying = true; // have a first look right away: out over the valley
    player.yaw = 0;
    player.pitch = 0.04;
    $('btn-spy').classList.remove('hidden');
    sfx.chime();
    world.sparkles.burst(ts.x, ts.y + 1.3, ts.z, 24, 2.5, [0xffe066, 0xffffff], 0.8, 4);
    hud.toast(hud.t('scopeTaken').replace('{key}', hud.isTouch ? '🔭' : 'T'), 7);
  }

  function start() {
    if (state === 'loading') return;
    sfx.init();
    const first = state === 'start';
    for (const c in pressed) pressed[c] = 0;
    state = 'play';
    hud.hideOverlay();
    applyViewOffset();
    if (first) hud.toast(startHint(), 6);
    if (first && pet.state === 'ready') after(6.5, () => hud.toast(hud.t('eggHint'), 6)); // all stars found last time, the egg still waits
    lock();
  }
  function pause() {
    state = 'pause';
    hud.showOverlay('pause');
    unlock();
  }
  $('play').addEventListener('click', start);
  $('btn-help').addEventListener('click', () => { if (state === 'play') pause(); });
  $('btn-view').addEventListener('click', () => { if (state === 'play') toggleView(); });
  $('btn-spy').addEventListener('click', () => { if (state === 'play') spyReq = true; });
  $('btn-toot').addEventListener('click', () => { if (state === 'play') tootReq = true; });
  $('btn-roar').addEventListener('click', () => { if (state === 'play') doRoar(); });
  $('btn-sound').addEventListener('click', toggleMute);
  $('btn-keep').addEventListener('click', () => {
    hud.showWin(false);
    state = 'play';
    if (pet.state === 'ready') hud.toast(hud.t('eggHint'), 7);
    lock();
  });
  $('btn-again').addEventListener('click', () => {
    hud.showWin(false);
    resetGame();
    state = 'play';
    hud.toast(startHint(), 5);
    if (pet.state === 'ready') after(5.5, () => hud.toast(hud.t('eggHint'), 6));
    lock();
  });

  // ---------- cameras ----------
  let debugCam = null; // tests: look from a fixed point (game.cam)
  const activeCam = () => (state === 'start' || state === 'loading' || (view === 'orbit' && !(player && player.spying)) || (band && band.jam) || debugCam ? orbitCam : fpCam);
  function applyViewOffset() {
    const w = window.innerWidth, h = window.innerHeight;
    if (state === 'start' && w > 760) orbitCam.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else orbitCam.clearViewOffset();
  }
  // jamming: the camera swings round to look at the band from the front (left of the jam panel)
  function startJamCam(prev) {
    prev.getWorldPosition(jamFrom.pos);
    prev.getWorldDirection(tmpV);
    jamFrom.look.copy(jamFrom.pos).addScaledVector(tmpV, 12);
    jamBlend = 0;
    orbitCam.position.copy(jamFrom.pos);
    orbitCam.lookAt(jamFrom.look);
  }
  function updateJamCam(dt) {
    jamBlend = Math.min(1, jamBlend + dt / 1.2);
    const k = G.smoothstep(0, 1, jamBlend), P = band.cam, w = window.innerWidth, h = window.innerHeight;
    // the part of the screen left of the jam panel shows the band: pick the distance so it fits in there
    const panel = $('jam').offsetWidth || Math.min(380, w * 0.4), vis = G.clamp((w - panel - 30) / w, 0.35, 1);
    const dist = G.clamp(P.span / (2 * Math.tan(THREE.MathUtils.degToRad(orbitCam.fov / 2)) * (w / h) * vis), 9, 24);
    tmpV.copy(P.look).addScaledVector(P.dir, dist);
    tmpV.y = Math.max(tmpV.y, world.heightAt(tmpV.x, tmpV.z) + 1.6);
    orbitCam.position.lerpVectors(jamFrom.pos, tmpV, k);
    jamLook.lerpVectors(jamFrom.look, P.look, k);
    orbitCam.lookAt(jamLook);
    orbitCam.setViewOffset(w, h, (0.5 - vis / 2) * w * k, 0, w, h);
  }
  function endJamCam() {
    applyViewOffset();
    // carry on from behind the kid, looking at the band
    orbitYaw = -orbitBase - Math.PI;
    orbitPitch = 0.32;
  }
  function updateOrbit(dt, inp, auto) {
    if (auto) orbitYaw += dt * 0.07;
    else {
      orbitYaw -= inp.lookX;
      orbitPitch = G.clamp(orbitPitch + inp.lookY, 0.04, 1.3);
    }
    // follow the dino, or the kid while climbing / walking around on foot
    const foot = !auto && player.offDino;
    if (foot) { player.worldPos(focusPos); focusPos.y += 1.2; }
    else focusPos.set(dino.x, dino.groundY + 9.5, dino.z);
    if (!camTargetInit) { camTarget.copy(focusPos); camTargetInit = true; }
    camTarget.lerp(focusPos, 1 - Math.exp(-(foot !== wasOffDino ? 3 : 14) * dt));
    if (camTarget.distanceTo(focusPos) < 0.5) wasOffDino = foot;
    target.copy(camTarget);
    // the camera stays behind the dino; when riding a raptor (or going round the spiral staircase) it swings round behind you
    if (!foot) orbitBase = dino.heading;
    else if (player.mode === 'ride' && player.mount) orbitBase = G.dampAngle(orbitBase, player.mount.heading, 2.5, dt);
    else if (player.spiralHeading !== null) orbitBase = G.dampAngle(orbitBase, player.spiralHeading, 2.2, dt);
    const az = orbitBase + Math.PI + orbitYaw, cp = Math.cos(orbitPitch), sp = Math.sin(orbitPitch);
    const vx = Math.sin(az) * cp, vz = Math.cos(az) * cp, want = auto ? 44 : foot ? footDist : orbitDist;
    // move the camera in front of tall trees that would hide the dino
    let dist = want;
    for (const o of world.obstacles) {
      if (o.kind !== 'tree') continue;
      const ox = o.x - target.x, oz = o.z - target.z;
      const s = (ox * vx + oz * vz) / (cp * cp + 1e-6);
      if (s < (foot ? 1.5 : 8) || s > want + 4) continue;
      const px = ox - vx * s, pz = oz - vz * s;
      if (px * px + pz * pz > (foot ? 6 : 22) || target.y + sp * s > o.y + o.h + 1) continue;
      dist = Math.min(dist, s - (foot ? 1.2 : 5));
    }
    orbitCur = G.damp(orbitCur, Math.max(dist, foot ? 2.5 : 14), foot !== wasOffDino ? 2.5 : dist < orbitCur ? 12 : 3, dt);
    orbitCam.position.set(target.x + vx * orbitCur, target.y + sp * orbitCur, target.z + vz * orbitCur);
    const gh = world.heightAt(orbitCam.position.x, orbitCam.position.z) + 2;
    if (orbitCam.position.y < gh) orbitCam.position.y = gh;
    orbitCam.lookAt(target);
  }
  // orbit camera's forward direction as a yaw angle: in deck space on the terrace (so WASD walks "away from the camera"), world space on foot
  function camYaw() {
    const fx = target.x - orbitCam.position.x, fz = target.z - orbitCam.position.z, h = dino.heading;
    if (player.offDino) return Math.atan2(-fx, -fz);
    return Math.atan2(-(fx * Math.cos(h) - fz * Math.sin(h)), -(fx * Math.sin(h) + fz * Math.cos(h)));
  }
  function onResize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    for (const c of [fpCam, orbitCam]) {
      c.aspect = window.innerWidth / window.innerHeight;
      c.updateProjectionMatrix();
    }
    applyViewOffset();
  }
  window.addEventListener('resize', onResize);

  // ---------- main update ----------
  function step(dt) {
    time += dt;
    const inp = readInput();
    const playing = state === 'play';
    const jamming = !!band.jam;
    const I = playing && !jamming ? inp : IDLE; // while jamming your keys play the band instead of walking
    if (playing && !jamming) {
      if (inp.view) toggleView();
      if (inp.roar) doRoar();
      if (inp.spy || spyReq) toggleSpy();
      if ((inp.toot || tootReq) && !sleep) pet.toot();
    }
    spyReq = false;
    tootReq = false;
    if (playing && jamming && inp.interact) band.stop();
    if (inp.mute) toggleMute();
    if (playing) {
      if (!sleep) dayNight.advance(dt);
      updateSleep(dt);
    }

    let steerT = 0;
    if (playing && player.mode === 'helm') {
      steerT = inp.steer;
      if (inp.gearUp || inp.gearDown) setGear(gear + inp.gearUp - inp.gearDown);
    }
    dino.ctl.steer = G.moveToward(dino.ctl.steer, steerT, (steerT !== 0 ? 1.5 : 0.9) * dt);
    const wa = dino.ctl.steer * 2.6;
    if (Math.abs(wa - lastTick) > 0.32) { lastTick = wa; sfx.tick(); }

    for (const a of ai) a.update(dt);
    // wild dinos walk around the kid on foot (or the raptor you ride) instead of stepping on them
    const rider = player.mode === 'ride' ? player.mount : null;
    kidObs.r = player.mode === 'ground' ? 0.7 : rider ? 1.0 : 0;
    if (player.mode === 'ground') { kidObs.x = player.pos.x; kidObs.z = player.pos.z; }
    else if (rider) { kidObs.x = rider.x; kidObs.z = rider.z; }
    for (const d of dinos) d.update(dt, time, world, obstacles);
    for (const d of dinos) {
      if (d.sleepAmt < 0.7) continue;
      d.zzzT -= dt;
      if (d.zzzT <= 0) {
        d.zzzT = 1.1 + Math.random() * 0.5;
        dayNight.zzz.emit(d.headW.x, d.headW.y + 1.0 * d.s, d.headW.z, 1.3 * d.s + 0.4);
      }
    }

    // the raptor pack (the one you ride follows your stick / keys)
    const riding = playing && !!rider && player.ride.on && !player.ride.off;
    const kidUp = player.mode === 'ground' && player.pos.y > world.heightAt(player.pos.x, player.pos.z) + 2; // up on the treetop island
    rideCtl.throttle = I.my;
    rideCtl.turn = I.mx;
    rideCtl.sprint = I.run;
    rideCtl.jump = I.jump;
    raptorCtx.kid = player.mode === 'ground' && !kidUp ? player.pos : null;
    raptorCtx.kidOnDino = !player.offDino || player.mode === 'climb';
    raptorCtx.night = dayNight.night;
    raptorCtx.rideCtl = riding ? rideCtl : null;
    raptorCtx.zzz = dayNight.zzz;
    raptors.update(dt, time, raptorCtx);
    player.raptorPick = playing && player.mode === 'ground' && !kidUp ? raptors.pick(player.pos.x, player.pos.z, player.yaw) : null;
    raptors.circles(player.extraCircles);

    // the hill band (and the jam with it)
    bandCtx.kid = player.mode === 'ground' ? player.pos : null;
    bandCtx.night = dayNight.night;
    bandCtx.zzz = dayNight.zzz;
    bandCtx.sfx = playing ? sfx : null;
    activeCam().getWorldPosition(bandCtx.listener);
    band.update(dt, time, bandCtx);
    player.bandPick = playing && player.mode === 'ground' ? band.pick(player.pos.x, player.pos.z) : null;
    player.jamSpot = band.jam ? band.spot : null;
    player.jamBeat = band.beat;

    const fpView = state !== 'start' && (view === 'fp' || player.spying) && !band.jam;
    if (band.jam) updateJamCam(dt);
    else if (!fpView) updateOrbit(dt, I, state === 'start');
    if (debugCam) {
      orbitCam.position.fromArray(debugCam.p);
      orbitCam.lookAt(debugCam.t[0], debugCam.t[1], debugCam.t[2]);
    }
    const camFov = debugCam && debugCam.fov ? debugCam.fov : 55;
    if (orbitCam.fov !== camFov) { orbitCam.fov = camFov; orbitCam.updateProjectionMatrix(); }
    // on foot at the treetop island you walk on its paths, stairs and decks (the grid is built the first time)
    player.islandWalk = player.mode === 'ground' && world.nearIsland(player.pos.x, player.pos.z, 14) ? world.islandWalk() : null;
    player.update(dt, I, fpView ? 'fp' : 'orbit', fpView ? 0 : camYaw());
    for (const ev of player.events) {
      if (ev === 'step' || ev === 'land' || ev === 'rung') sfx.step();
      else if (ev === 'jump') sfx.jump();
      else if (ev === 'enter-bed') goToSleep();
      else if (ev === 'leave-bed') { dino.sleeping = false; sfx.step(); }
      else if (ev === 'splash') {
        player.worldPos(tmpV);
        const lvl = world.waterLevelAt(tmpV.x, tmpV.z);
        world.ripples.emit(tmpV.x, lvl + 0.06, tmpV.z, 0.55, 1.2);
        world.sparkles.burst(tmpV.x, lvl + 0.2, tmpV.z, 5, 2.2, [0xbfe8ff, 0xffffff], 0.5, 10);
        sfx.splash();
      } else if (ev === 'climb-down') { setGear(0, true); sfx.step(); } // the dino waits while you are away
      else if (ev === 'off-ladder') { sfx.step(); hud.toast(hud.t('groundHint'), 5); }
      else if (ev === 'climb-up' || ev === 'on-deck') sfx.step();
      else if (ev === 'pet') { if (player.raptorPick) raptors.pet(player.raptorPick.r); }
      else if (ev === 'ride-on') {
        raptors.mount(player.mount);
        sfx.jump();
        hud.toast(hud.t(hud.isTouch ? 'touchRideHint' : 'rideHint'), 5);
      } else if (ev === 'ride-off') sfx.jump();
      else if (ev === 'ride-done') { raptors.dismount(); sfx.step(); }
      else if (ev === 'jam') {
        const prev = fpView ? fpCam : orbitCam;
        if (band.startJam()) {
          startJamCam(prev);
          touch.reset();
          unlock();
        }
      } else if (ev === 'band-asleep') hud.toast(hud.t('bandAsleep'), 4);
      else if (ev === 'take-scope') takeTelescope();
      else if (ev === 'spy-off') sfx.clunk();
      else sfx.clunk();
      if (ev === 'enter-helm') hud.toast(hud.t(hud.isTouch ? 'touchHelmHint' : 'helmHint'), 4);
    }
    // what the raptors did this frame (including the reactions to petting)
    for (const e of raptors.events) {
      if (e.type === 'chirp') {
        activeCam().getWorldPosition(tmpV);
        const vol = G.clamp(1 - Math.hypot(tmpV.x - e.r.x, tmpV.z - e.r.z) / 45, 0, 1) * (e.r.big ? 0.9 : 0.65);
        if (state === 'play') sfx.chirp(e.pitch, vol);
      } else if (e.type === 'step' || e.type === 'land') {
        const r = e.r, gy = world.heightAt(r.x, r.z), lvl = world.waterLevelAt(r.x, r.z), water = gy < lvl - 0.1;
        sfx.thump(e.type === 'land' ? 0.3 : 0.14, water);
        if (water) world.ripples.emit(r.x, lvl + 0.06, r.z, 0.8, 1.2);
        else if (e.type === 'land' || Math.abs(r.speed) > 4) world.puffs.emit(r.x, gy + 0.15, r.z, 0.35, 0, 0.6, 0, 0.6);
      } else if (e.type === 'seen') hud.toast(hud.t('raptorsSeen'), 6);
      else if (e.type === 'meet') hud.toast(hud.t('raptorsHello').replace('{key}', hud.isTouch ? '🎡' : 'E'), 7);
      else if (e.type === 'trust') sfx.chime();
      else if (e.type === 'trusted') {
        sfx.fanfare();
        world.sparkles.burst(e.r.x, e.r.y + 1.6, e.r.z, 50, 5, [0xffe066, 0xffffff, 0xff7eb6], 1.2, 3);
        hud.toast(hud.t('bigTrust').replace('{key}', hud.isTouch ? '🎡' : 'E'), 6);
      }
    }
    raptors.events.length = 0;
    // the hill band: first hellos, your notes, the big finish
    for (const e of band.events) {
      if (e.type === 'heard') { if (playing) hud.toast(hud.t('bandHeard'), 6); }
      else if (e.type === 'meet') { if (playing) hud.toast(hud.t('bandMeet').replace('{key}', hud.isTouch ? '🎡' : 'E'), 7); }
      else if (e.type === 'kid-hit') player.jamHit(e.lane);
      else if (e.type === 'result') {
        sfx.applause(1);
        after(0.3, () => sfx.fanfare());
        const sets = [[0xff3b3b, 0xffc21a], [0x2f9bff, 0xffffff], [0xc04bff, 0xff4fb8]];
        for (let i = 0; i < e.stars; i++) {
          after(0.5 + i * 0.55, () => {
            const a = Math.random() * Math.PI * 2;
            world.fireworks.burst(W.BAND.x + Math.cos(a) * 5, band.stageY + 9 + Math.random() * 3, W.BAND.z - 3 + Math.sin(a) * 4, 55, 7, sets[i % sets.length], 1.5, 4);
            after(0.12, () => sfx.pop(0.5));
          });
        }
        raptors.hearRoar(W.BAND.x, W.BAND.z); // the raptors cheer along
        if (e.first) after(2.6, () => hud.toast(hud.t('jamFirst'), 5));
      } else if (e.type === 'jam-end') {
        endJamCam();
        if (!e.finished) hud.toast(hud.t('jamBye'), 3);
      }
    }
    band.events.length = 0;
    // Rexi: the egg, hatching, following you, tooting
    petCtx.player = player;
    petCtx.playing = playing;
    petCtx.jam = !!band.jam;
    petCtx.beat = band.beat;
    petCtx.zzz = dayNight.zzz;
    petCtx.hearts = raptors.hearts;
    petCtx.sparkles = world.sparkles;
    petCtx.puffs = world.puffs;
    petCtx.island = !!player.islandWalk;
    pet.update(dt, time, petCtx);
    for (const e of pet.events) {
      const v = e.at ? volAt(e.at, 30) : 1;
      if (e.type === 'toot') onToot(e.at);
      else if (e.type === 'crack') sfx.crack(0.3 + 0.7 * v);
      else if (e.type === 'peep') { if (playing) sfx.peep(v); }
      else if (e.type === 'pop') {
        sfx.pop(0.9);
        after(0.12, () => sfx.chime());
        world.sparkles.burst(e.at.x, e.at.y + 0.1, e.at.z, 40, 2.6, [0xffd23a, 0xffffff, 0xff8fa5, 0x7fd0ff], 0.9, 3);
        hud.toast(hud.t('rexiHello'), 4);
      } else if (e.type === 'squeak') {
        const vol = (e.vol || 0.8) * (0.25 + 0.75 * v), pitch = e.pitch, long = e.long;
        if (e.delay) after(e.delay, () => sfx.squeak(pitch, vol, long));
        else sfx.squeak(pitch, vol, long);
      } else if (e.type === 'giggle') sfx.giggle(0.25 + 0.75 * v);
      else if (e.type === 'hatched') {
        sfx.fanfare();
        hud.setPet(true);
        hud.hintToot(true); // the 💨 button glows until you try it
        tootHintT = 15;
        hud.toast(hud.t('rexiFollows').replace('{key}', hud.isTouch ? '💨' : 'F'), 8);
      } else if (e.type === 'poof') sfx.pop(0.3 * (0.3 + 0.7 * v));
      else if (e.type === 'hop') sfx.jump();
      else if (e.type === 'land') sfx.step();
    }
    if (tootHintT > 0) { tootHintT -= dt; if (tootHintT <= 0) hud.hintToot(false); }
    // where the action is: your dino, or you when you are down on the ground
    const kid = player.offDino;
    if (kid) player.worldPos(actionPos);
    else actionPos.set(dino.x, dino.groundY, dino.z);
    if (playing) checkStars();
    if (playing && !sleep) {
      if (dayNight.night > 0.3 && !duskShown) { duskShown = true; hud.toast(hud.t('duskHint'), 6); }
      else if (dayNight.night < 0.1) duskShown = false;
    }
    const foot = world.fallsFoot;
    if (playing && foot && !fallsShown && Math.hypot(actionPos.x - foot.x, actionPos.z - foot.z) < 26) {
      fallsShown = true;
      hud.toast(hud.t('fallsFound'), 4);
    }
    // first steps up the treetop island
    if (playing && !isleShown && player.mode === 'ground' && player.isleFloor !== undefined && player.isleFloor > world.heightAt(player.pos.x, player.pos.z) + 1) {
      isleShown = true;
      hud.toast(hud.t('isleHint'), 6);
    }
    if (playing && dino.atEdge && edgeToastT <= 0) { hud.toast(hud.t('edge'), 3); edgeToastT = 6; }
    if (playing && player.atEdge && player.mode === 'ground' && edgeToastT <= 0) { hud.toast(hud.t('edgeFoot'), 3); edgeToastT = 6; }
    if (riding && rider.atEdge && edgeToastT <= 0) { hud.toast(hud.t('edgeFoot'), 3); edgeToastT = 6; }
    const moved = Math.hypot(dino.x - lastX, dino.z - lastZ) / dt;
    lastX = dino.x;
    lastZ = dino.z;
    blockedT = playing && dino.ctl.targetSpeed > 1 && moved < 0.35 * dino.speed && !dino.atEdge ? blockedT + dt : 0;
    if (blockedT > 2.5 && edgeToastT <= 0) { hud.toast(hud.t('blocked'), 3); edgeToastT = 6; blockedT = 0; }
    edgeToastT -= dt;
    roarCD -= dt;

    if (fireT > 0) {
      fireT -= dt;
      fireNext -= dt;
      if (fireNext <= 0) {
        fireNext = 0.3 + Math.random() * 0.3;
        const sets = [[0xff3b3b, 0xffc21a], [0x2f9bff, 0xffffff], [0xc04bff, 0xff4fb8], [0x2fd94f, 0xffe14a]];
        const a = Math.random() * Math.PI * 2, r = 18 + Math.random() * 26;
        world.fireworks.burst(dino.x + Math.cos(a) * r, dino.groundY + 24 + Math.random() * 16, dino.z + Math.sin(a) * r, 70, 14,
          sets[(Math.random() * sets.length) | 0], 1.8, 5);
        after(0.15, () => sfx.pop(0.7));
      }
    }
    for (let i = timers.length - 1; i >= 0; i--) {
      timers[i].t -= dt;
      if (timers[i].t <= 0) {
        const f = timers[i].fn;
        timers.splice(i, 1);
        f();
      }
    }

    const cam = activeCam();
    cam.getWorldPosition(tmpV);
    dinoCenter.copy(actionPos); // lights, shadows and fireflies follow the action
    dayNight.update(dt, time, tmpV, dinoCenter); // moves the sun, so it runs before world.update
    world.update(dt, time, tmpV);
    sun.target.position.copy(dinoCenter);
    sun.position.copy(sun.target.position).addScaledVector(W.SUN_DIR, 160);
    sfx.night = dayNight.night;
    sfx.setWater(world.waterLoudness(tmpV.x, tmpV.z));
    sfx.update(dt);

    player.avatar.visible = cam === orbitCam;
    dino.hands.visible = player.mode === 'helm' && cam === fpCam;
    const fovT = (player.mode === 'scope' || player.spying) && fpView ? 18 : 70;
    if (Math.abs(fpCam.fov - fovT) > 0.05) {
      fpCam.fov = G.damp(fpCam.fov, fovT, 8, dt);
      fpCam.updateProjectionMatrix();
    }
    const label = player.nearest === 'befriend' ? hud.t('befriend') + ' ' + raptors.heartsText() : null;
    hud.update(dt, { mode: playing ? (band.jam ? 'jam' : player.spying ? 'spy' : player.mode) : 'none', nearest: player.nearest, label, canDismount: riding, canGetUp: player.canGetUp, gear, steer: dino.ctl.steer, view: fpView ? 'fp' : 'orbit' });
    hud.setClock(dayNight.timeText(), dayNight.icon());
    mapT -= dt;
    if (mapT <= 0 && state !== 'start') {
      mapT = 1 / 20;
      raptors.marks(raptorMarks);
      band.mark(raptorMarks);
      if (kid) {
        mapFocus.x = actionPos.x; mapFocus.z = actionPos.z; mapFocus.kid = true;
        mapFocus.heading = player.mode === 'ride' ? player.mount.heading : player.yaw + Math.PI;
        hud.drawMinimap(world, mapFocus, [mama, baby], mapBg, 170, dino, raptorMarks);
      } else hud.drawMinimap(world, dino, [mama, baby], mapBg, 170, null, raptorMarks);
    }
  }

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (state !== 'pause' && state !== 'loading' && dt > 0) step(dt);
    if (state !== 'loading') renderer.render(scene, activeCam());
  }

  function init() {
    world = new G.World(scene);
    band = new G.Band(scene, world, hud); // before the obstacle list is copied: the band is in the way, too
    dino = new G.Dino({ platform: true, palette: 'player' });
    mama = new G.Dino({ palette: 'mama', scale: 0.78 });
    baby = new G.Dino({ palette: 'baby', scale: 0.4 });
    dinos = [dino, mama, baby];
    for (const d of dinos) { d.addTo(scene); d.onStep = onStep; }
    obstacles = world.obstacles.concat(dino.obstacles, mama.obstacles, baby.obstacles, [kidObs]);
    kidObs.owner = dino; // your own dino waits for you anyway
    player = new G.Player(dino, fpCam);
    player.world = world;
    player.dinos = dinos;
    ai = [new WanderAI(mama, W.NPC_HOME, null), new WanderAI(baby, W.NPC_HOME, mama)];
    raptors = new G.RaptorPack(scene, world);
    raptorCtx.dino = dino;
    raptorCtx.dinos = dinos;
    dayNight = new G.DayNight({ scene, world, hemi, sun, moon: moonLight, lamps: dino.lamps });
    pet = new G.Pet(scene, world, dino, { force: params.get('rexi') });
    hud.setPet(pet.hatched);
    mapBg = world.makeMapCanvas(170, 256);
    total = world.stars.length;
    resetGame();
    state = 'start';
    applyViewOffset();
    hud.setReady();
    step(1 / 60);
    frame();
    setTimeout(() => world.islandWalk(), 1500); // prepare walking on the treetop island while the menu shows
    if (params.has('autostart')) start();
  }
  setTimeout(init, 30);

  // small debug/test hook
  window.game = {
    get state() { return state; },
    get world() { return world; }, get dino() { return dino; }, get player() { return player; },
    get mama() { return mama; }, get baby() { return baby; }, get ai() { return ai; }, get obstacles() { return obstacles; }, get sfx() { return sfx; },
    get dayNight() { return dayNight; }, get sleeping() { return !!sleep; }, get raptors() { return raptors; }, get band() { return band; }, get pet() { return pet; },
    toot: () => pet.toot(),
    winNow: () => { for (const s of world.stars) if (!s.collected) { world.collectStar(s); collected++; } hud.setStars(collected, total); win(); },
    // debug: put the kid on foot at a world position (y: on the island, at that height)
    kidAt: (x, z, y) => {
      if (player.mode !== 'ground') { world.scene.attach(player.rig); player.rig.rotation.set(0, 0, 0); player.mode = 'ground'; player.mount = null; player.ride = null; }
      player.pos.set(x, y === undefined ? world.heightAt(x, z) : y, z);
      player.vel.set(0, 0, 0);
      player.prevX = x;
      player.prevZ = z;
    },
    setTime: (h) => dayNight.setHours(h),
    advance: (sec, h) => { h = h || 1 / 30; for (let t = 0; t < sec; t += h) step(h); },
    start, pause, setGear: (g) => setGear(g), toggleView, roar: () => doRoar(true),
    orbit: (yaw, pitch, dist) => { view = 'orbit'; orbitYaw = yaw; orbitPitch = pitch; if (dist) orbitDist = dist; },
    teleport: (x, z, h) => dino.place(x, z, h === undefined ? dino.heading : h),
    key: (code, down) => { if (down) { if (!keys[code]) { pressed[code] = (pressed[code] || 0) + 1; jamKey(code); } keys[code] = true; } else keys[code] = false; },
    look: (dx, dy) => { mouseDX += dx; mouseDY += dy; },
    cam: (p, t, fov) => { debugCam = p ? { p, t, fov } : null; },
    walkDebug: (x, z, up) => world.debugWalk(x, z, up),
    info: () => ({ state, view, gear, collected, total, mode: player.mode, spy: player.spying, spyglass: player.spyglass, nearest: player.nearest, x: dino.x, z: dino.z, heading: dino.heading, speed: dino.speed, p: player.pos.toArray(), pw: player.worldPos(new THREE.Vector3()).toArray(), time: dayNight.timeText(), night: +dayNight.night.toFixed(2), jam: band.jam ? { st: +(band.clock - band.jam.t0).toFixed(2), hits: band.jam.hits, total: band.jam.notes.length } : null, pet: pet.info(), errors: window.__errors }),
  };
})();
