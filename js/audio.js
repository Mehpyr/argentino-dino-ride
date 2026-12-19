/* Argentino – Dino Ride · procedural sound effects (WebAudio, no audio files needed) */
(function () {
  'use strict';
  const G = window.G;

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.ready = false;
      this.muted = false;
      this.birdTimer = 2.5;
      this.night = 0; // 0 = day, 1 = night (set by the game every frame)
      this.cricketT = 1;
      this.owlT = 8;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      this.master.connect(comp);
      comp.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 2);
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ready = true;
      this.startAmbient();
    }

    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
    }

    // ---- building blocks ----
    env(gainNode, t, peak, attack, release) {
      const g = gainNode.gain;
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
      g.exponentialRampToValueAtTime(0.0001, t + attack + release);
    }
    osc(type, freq, t, dur) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.start(t);
      o.stop(t + dur);
      return o;
    }
    noiseSrc(t, dur) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noise;
      n.loop = true;
      n.start(t, Math.random() * 1.5);
      n.stop(t + dur);
      return n;
    }
    filter(type, freq, q) {
      const f = this.ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      if (q !== undefined) f.Q.value = q;
      return f;
    }
    gain(v) {
      const g = this.ctx.createGain();
      g.gain.value = v === undefined ? 1 : v;
      return g;
    }
    // start time for a sound: a scheduled audio-clock time, but never in the past
    at(when) { return Math.max(when || 0, this.ctx.currentTime + 0.005); }

    startAmbient() {
      const ctx = this.ctx, t = ctx.currentTime;
      // soft wind with slow gusts
      const n = this.ctx.createBufferSource();
      n.buffer = this.noise;
      n.loop = true;
      const lp = this.filter('lowpass', 420, 0.3);
      const g = this.gain(0.035);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.08;
      const lg = this.gain(0.02);
      lfo.connect(lg);
      lg.connect(g.gain);
      n.connect(lp); lp.connect(g); g.connect(this.master);
      n.start(t); lfo.start(t);
      // rushing water near the waterfall and the river (volume set every frame by setWater)
      const w = ctx.createBufferSource();
      w.buffer = this.noise;
      w.loop = true;
      const bp = this.filter('bandpass', 1300, 0.45), rumble = this.filter('lowpass', 260, 0.4);
      this.waterGain = this.gain(0);
      w.connect(bp); w.connect(rumble);
      bp.connect(this.waterGain); rumble.connect(this.waterGain);
      this.waterGain.connect(this.master);
      w.start(t, 0.7);
    }

    // v: 0 (silent) .. 1 (right at the waterfall)
    setWater(v) {
      if (!this.waterGain) return;
      const target = Math.round(v * 0.22 * 1000) / 1000;
      if (target === this.waterLevel) return;
      this.waterLevel = target;
      this.waterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.3);
    }

    update(dt) {
      if (!this.ready || this.muted) return;
      const night = this.night;
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        if (night < 0.5) this.bird();
        this.birdTimer = 3 + Math.random() * 7;
      }
      if (night > 0.5) {
        this.cricketT -= dt;
        if (this.cricketT <= 0) { this.cricket(night); this.cricketT = 0.2 + Math.random() * 0.8; }
        this.owlT -= dt;
        if (this.owlT <= 0) { this.owl(0.35); this.owlT = 16 + Math.random() * 20; }
      }
    }

    // a cricket: a few very short, high chirps from a random side
    cricket(vol) {
      const t = this.ctx.currentTime + 0.02, f = 4300 + Math.random() * 900, n = 2 + ((Math.random() * 3) | 0);
      let out = this.master;
      if (this.ctx.createStereoPanner) {
        out = this.ctx.createStereoPanner();
        out.pan.value = Math.random() * 1.6 - 0.8;
        out.connect(this.master);
      }
      for (let i = 0; i < n; i++) {
        const t0 = t + i * 0.05;
        const o = this.osc('sine', f, t0, 0.05);
        const g = this.gain(0);
        this.env(g, t0, 0.011 * vol, 0.004, 0.03);
        o.connect(g); g.connect(out);
      }
    }

    // a friendly owl: "hoo-hoo"
    owl(vol) {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.05;
      [[0, 0.32, 1], [0.45, 0.55, 0.93]].forEach(function (p) {
        const t0 = t + p[0], f = 410 * p[2];
        const o = this.osc('sine', f * 1.04, t0, p[1] + 0.12);
        o.frequency.exponentialRampToValueAtTime(f * 0.94, t0 + p[1]);
        const g = this.gain(0);
        this.env(g, t0, 0.12 * vol, 0.06, p[1]);
        o.connect(g); g.connect(this.master);
      }, this);
    }

    // one note of a little music box
    musicBox(f, t, vol) {
      [[1, 1, 1.1, 'sine'], [2.01, 0.35, 0.6, 'sine'], [3, 0.08, 0.2, 'triangle']].forEach(function (p) {
        const o = this.osc(p[3], f * p[0], t, p[2] + 0.2);
        const g = this.gain(0);
        this.env(g, t, vol * p[1], 0.005, p[2]);
        o.connect(g); g.connect(this.master);
      }, this);
    }

    // lullaby when going to bed: "Twinkle, Twinkle, Little Star" (traditional)
    lullaby() {
      if (!this.ready) return;
      const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880;
      const notes = [C5, C5, G5, G5, A5, A5, G5, F5, F5, E5, E5, D5, D5, C5];
      const beats = [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2];
      let t = this.ctx.currentTime + 0.1;
      notes.forEach(function (f, i) {
        this.musicBox(f, t, 0.13);
        t += beats[i] * 0.3;
      }, this);
    }

    // bright chime + birds when waking up in the morning
    morning() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.05;
      [783.99, 987.77, 1174.66, 1567.98].forEach(function (f, i) { this.musicBox(f, t + i * 0.12, 0.12); }, this);
      for (let i = 0; i < 4; i++) setTimeout(() => this.bird(), 500 + i * 450 + Math.random() * 200);
    }

    bird() {
      const t = this.ctx.currentTime + 0.02;
      const n = 2 + ((Math.random() * 4) | 0);
      const base = 2300 + Math.random() * 1800;
      const up = Math.random() < 0.5;
      for (let i = 0; i < n; i++) {
        const t0 = t + i * (0.11 + Math.random() * 0.07);
        const o = this.osc('sine', base, t0, 0.14);
        o.frequency.exponentialRampToValueAtTime(base * (up ? 1.45 : 0.7), t0 + 0.09);
        const g = this.gain(0);
        this.env(g, t0, 0.018, 0.01, 0.1);
        o.connect(g); g.connect(this.master);
      }
    }

    // big dino footstep: deep thump + earthy crunch (or splash in water)
    thump(vol, water) {
      if (!this.ready || vol < 0.01) return;
      const t = this.ctx.currentTime + 0.005;
      const o = this.osc('sine', 72, t, 0.5);
      o.frequency.exponentialRampToValueAtTime(30, t + 0.3);
      const g = this.gain(0);
      this.env(g, t, 0.55 * vol, 0.012, 0.42);
      o.connect(g); g.connect(this.master);
      const n = this.noiseSrc(t, 0.6);
      const f = water ? this.filter('bandpass', 1100, 0.6) : this.filter('lowpass', 300, 0.4);
      const ng = this.gain(0);
      this.env(ng, t, (water ? 0.3 : 0.2) * vol, water ? 0.03 : 0.01, water ? 0.5 : 0.28);
      n.connect(f); f.connect(ng); ng.connect(this.master);
    }

    // friendly, deep "huuuoooh" call
    roar(pitch, vol) {
      if (!this.ready) return;
      pitch = pitch || 1;
      vol = vol === undefined ? 1 : vol;
      if (vol < 0.01) return;
      const ctx = this.ctx, t = ctx.currentTime + 0.01;
      const dur = 2.0 / Math.sqrt(pitch);
      const out = this.gain(0);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.5 * vol, t + 0.2);
      out.gain.setValueAtTime(0.5 * vol, t + dur * 0.55);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const lp = this.filter('lowpass', 220 * pitch, 5);
      lp.frequency.setValueAtTime(220 * pitch, t);
      lp.frequency.exponentialRampToValueAtTime(950 * pitch, t + 0.32);
      lp.frequency.exponentialRampToValueAtTime(300 * pitch, t + dur);
      lp.connect(out); out.connect(this.master);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 6.5;
      const base = 92 * pitch;
      [[1, 0.5, 'sawtooth'], [1.505, 0.22, 'sawtooth'], [0.5, 0.45, 'triangle']].forEach(function (p) {
        const m = p[0];
        const o = this.osc(p[2], base * m * 0.85, t, dur + 0.05);
        o.frequency.linearRampToValueAtTime(base * m * 1.15, t + 0.35);
        o.frequency.linearRampToValueAtTime(base * m * 0.78, t + dur);
        const vib = this.gain(base * m * 0.025);
        lfo.connect(vib); vib.connect(o.frequency);
        const og = this.gain(p[1]);
        o.connect(og); og.connect(lp);
      }, this);
      lfo.start(t); lfo.stop(t + dur + 0.05);
      const n = this.noiseSrc(t, dur + 0.05);
      const bp = this.filter('bandpass', 650 * pitch, 0.8);
      const ng = this.gain(0);
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.exponentialRampToValueAtTime(0.1 * vol, t + 0.25);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(bp); bp.connect(ng); ng.connect(this.master);
    }

    // sparkly arpeggio when a star is collected
    chime() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.01;
      [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) {
        const t0 = t + i * 0.075;
        const o = this.osc('triangle', f, t0, 0.7);
        const g = this.gain(0);
        this.env(g, t0, 0.16, 0.01, 0.55);
        o.connect(g); g.connect(this.master);
        const o2 = this.osc('sine', f * 2, t0, 0.5);
        const g2 = this.gain(0);
        this.env(g2, t0, 0.05, 0.01, 0.35);
        o2.connect(g2); g2.connect(this.master);
      }, this);
    }

    fanfare() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.05;
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const lens = [0.15, 0.15, 0.15, 0.35, 0.15, 0.6];
      let tt = t;
      notes.forEach(function (f, i) {
        const o = this.osc('square', f, tt, lens[i] + 0.3);
        const lp = this.filter('lowpass', 2400, 0.7);
        const g = this.gain(0);
        this.env(g, tt, 0.07, 0.015, lens[i] + 0.2);
        o.connect(lp); lp.connect(g); g.connect(this.master);
        tt += lens[i];
      }, this);
    }

    pop(vol) {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.01;
      const n = this.noiseSrc(t, 0.8);
      const f = this.filter('bandpass', 1400 + Math.random() * 1200, 0.9);
      const g = this.gain(0);
      this.env(g, t, 0.22 * (vol || 1), 0.005, 0.6);
      n.connect(f); f.connect(g); g.connect(this.master);
    }

    // wooden click of the steering wheel
    tick() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.005;
      const n = this.noiseSrc(t, 0.08);
      const f = this.filter('bandpass', 1900, 3);
      const g = this.gain(0);
      this.env(g, t, 0.12, 0.003, 0.05);
      n.connect(f); f.connect(g); g.connect(this.master);
    }

    clunk() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.005;
      const o = this.osc('triangle', 180, t, 0.25);
      o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
      const g = this.gain(0);
      this.env(g, t, 0.25, 0.005, 0.18);
      o.connect(g); g.connect(this.master);
      this.tick();
    }

    // soft footstep of the kid on the wooden deck
    step() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.005;
      const n = this.noiseSrc(t, 0.1);
      const f = this.filter('bandpass', 380 + Math.random() * 120, 1.4);
      const g = this.gain(0);
      this.env(g, t, 0.09, 0.004, 0.07);
      n.connect(f); f.connect(g); g.connect(this.master);
    }

    // the kid wading through water
    splash() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.005;
      const n = this.noiseSrc(t, 0.4);
      const f = this.filter('bandpass', 1200 + Math.random() * 500, 0.9);
      const g = this.gain(0);
      this.env(g, t, 0.13, 0.015, 0.26);
      n.connect(f); f.connect(g); g.connect(this.master);
    }

    // raptor chirp: two or three quick rising "tweet" calls (pitch < 1: the big raptor's deeper voice)
    chirp(pitch, vol) {
      if (!this.ready || vol < 0.01) return;
      const t = this.ctx.currentTime + 0.01, n = 2 + ((Math.random() * 2) | 0), f0 = 880 * pitch * (0.9 + Math.random() * 0.2);
      for (let i = 0; i < n; i++) {
        const t0 = t + i * 0.1;
        const o = this.osc('triangle', f0, t0, 0.14);
        o.frequency.exponentialRampToValueAtTime(f0 * 1.9, t0 + 0.05);
        o.frequency.exponentialRampToValueAtTime(f0 * 1.25, t0 + 0.1);
        const g = this.gain(0);
        this.env(g, t0, 0.13 * vol, 0.008, 0.09);
        o.connect(g); g.connect(this.master);
      }
    }

    // ---- the hill band ----
    // parasaurolophus blowing through its crest: a warm, slightly wobbly horn with a little "blat" at the start
    toot(f, dur, vol, when) {
      if (!this.ready || this.muted || vol < 0.01) return;
      const ctx = this.ctx, t = this.at(when), d = Math.max(0.2, dur);
      const out = this.gain(0);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.3 * vol, t + 0.045);
      out.gain.setValueAtTime(0.3 * vol, t + d * 0.75);
      out.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.14);
      out.connect(this.master);
      const lp = this.filter('lowpass', f * 3, 2.2);
      lp.frequency.setValueAtTime(f * 1.3, t);
      lp.frequency.exponentialRampToValueAtTime(f * 5, t + 0.06);
      lp.frequency.exponentialRampToValueAtTime(f * 2.6, t + d);
      lp.connect(out);
      const vib = ctx.createOscillator();
      vib.frequency.value = 5.2;
      const vg = this.gain(0);
      vg.gain.setValueAtTime(0, t);
      vg.gain.linearRampToValueAtTime(f * 0.014, t + Math.min(0.35, d));
      vib.connect(vg);
      [[1, 'sawtooth', 0.45], [1.004, 'sawtooth', 0.32], [0.5, 'sine', 0.55], [2, 'triangle', 0.07]].forEach(function (p) {
        const o = this.osc(p[1], f * p[0] * 0.93, t, d + 0.2);
        o.frequency.exponentialRampToValueAtTime(f * p[0], t + 0.07);
        vg.connect(o.frequency);
        const og = this.gain(p[2]);
        o.connect(og); og.connect(lp);
      }, this);
      vib.start(t); vib.stop(t + d + 0.2);
      const n = this.noiseSrc(t, d + 0.1), bp = this.filter('bandpass', f * 3, 1.4), ng = this.gain(0);
      this.env(ng, t, 0.025 * vol, 0.03, d);
      n.connect(bp); bp.connect(ng); ng.connect(this.master);
    }
    // the ankylosaurus' tail club on the big drum rock: a deep stone "boom"
    boom(vol, when) {
      if (!this.ready || this.muted || vol < 0.01) return;
      const t = this.at(when);
      const o = this.osc('sine', 125, t, 0.65);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.28);
      const g = this.gain(0);
      this.env(g, t, 0.6 * vol, 0.004, 0.5);
      o.connect(g); g.connect(this.master);
      const o2 = this.osc('triangle', 250, t, 0.2);
      o2.frequency.exponentialRampToValueAtTime(90, t + 0.1);
      const g2 = this.gain(0);
      this.env(g2, t, 0.16 * vol, 0.002, 0.12);
      o2.connect(g2); g2.connect(this.master);
      const n = this.noiseSrc(t, 0.2), f = this.filter('lowpass', 700, 0.6), ng = this.gain(0);
      this.env(ng, t, 0.22 * vol, 0.002, 0.1);
      n.connect(f); f.connect(ng); ng.connect(this.master);
    }
    // ... on the tree trunk: a hollow wooden "tok"
    tok(vol, when) {
      if (!this.ready || this.muted || vol < 0.01) return;
      const t = this.at(when);
      const o = this.osc('triangle', 720, t, 0.16);
      o.frequency.exponentialRampToValueAtTime(540, t + 0.08);
      const g = this.gain(0);
      this.env(g, t, 0.32 * vol, 0.002, 0.12);
      o.connect(g); g.connect(this.master);
      const o2 = this.osc('sine', 1450, t, 0.06);
      const g2 = this.gain(0);
      this.env(g2, t, 0.08 * vol, 0.001, 0.04);
      o2.connect(g2); g2.connect(this.master);
      const n = this.noiseSrc(t, 0.08), bp = this.filter('bandpass', 1700, 3.5), ng = this.gain(0);
      this.env(ng, t, 0.2 * vol, 0.001, 0.05);
      n.connect(bp); bp.connect(ng); ng.connect(this.master);
    }
    // ... and on the small stone: a short, higher "bonk"
    bonk(vol, when) {
      if (!this.ready || this.muted || vol < 0.01) return;
      const t = this.at(when);
      const o = this.osc('sine', 300, t, 0.3);
      o.frequency.exponentialRampToValueAtTime(170, t + 0.12);
      const g = this.gain(0);
      this.env(g, t, 0.34 * vol, 0.003, 0.2);
      o.connect(g); g.connect(this.master);
      const n = this.noiseSrc(t, 0.08), bp = this.filter('bandpass', 1000, 1.5), ng = this.gain(0);
      this.env(ng, t, 0.12 * vol, 0.001, 0.05);
      n.connect(bp); bp.connect(ng); ng.connect(this.master);
    }
    // the parasaurolophus claps its little hands: three tiny noise bursts that blur into one "clap"
    clap(vol, when) {
      if (!this.ready || this.muted || vol < 0.01) return;
      const t = this.at(when);
      [0, 0.011, 0.024].forEach(function (dt0, i) {
        const n = this.noiseSrc(t + dt0, i === 2 ? 0.16 : 0.03), bp = this.filter('bandpass', 1150, 0.8), g = this.gain(0);
        this.env(g, t + dt0, (i === 2 ? 0.9 : 0.6) * vol, 0.001, i === 2 ? 0.11 : 0.012);
        n.connect(bp); bp.connect(g); g.connect(this.master);
      }, this);
    }
    // lots of little claps
    applause(vol) {
      if (!this.ready || this.muted) return;
      const t = this.ctx.currentTime + 0.02;
      for (let i = 0; i < 46; i++) {
        const t0 = t + Math.random() * 2.2 * (0.4 + (i / 46) * 0.6), n = this.noiseSrc(t0, 0.06);
        const bp = this.filter('bandpass', 1300 + Math.random() * 1400, 1.1), g = this.gain(0);
        this.env(g, t0, (0.09 + Math.random() * 0.05) * (vol || 1) * (1 - i / 70), 0.002, 0.035);
        n.connect(bp); bp.connect(g); g.connect(this.master);
      }
    }

    jump() {
      if (!this.ready) return;
      const t = this.ctx.currentTime + 0.005;
      const o = this.osc('sine', 300, t, 0.25);
      o.frequency.exponentialRampToValueAtTime(620, t + 0.15);
      const g = this.gain(0);
      this.env(g, t, 0.06, 0.01, 0.16);
      o.connect(g); g.connect(this.master);
    }

    // ---- Rexi, the baby T-rex ----
    // a toot: buzzing "pfffrrt" (a low sawtooth fluttering through a soft filter) with a breathy hiss;
    // three kinds: 0 = normal, 1 = long and low, 2 = short and squeaky
    fart(vol, kind) {
      if (!this.ready || vol < 0.01) return;
      const ctx = this.ctx, t = ctx.currentTime + 0.01, k = kind === undefined ? (Math.random() * 3) | 0 : kind;
      const dur = [0.6, 1.0, 0.38][k] * (0.85 + Math.random() * 0.3), f0 = [92, 68, 150][k] * (0.9 + Math.random() * 0.2);
      const o = this.osc('sawtooth', f0, t, dur + 0.05);
      o.frequency.linearRampToValueAtTime(f0 * 1.25, t + dur * 0.25);
      o.frequency.linearRampToValueAtTime(f0 * (k === 2 ? 2.1 : 0.72), t + dur);
      const flutter = ctx.createOscillator();
      flutter.type = 'square';
      flutter.frequency.setValueAtTime(26 + Math.random() * 10, t);
      flutter.frequency.linearRampToValueAtTime(k === 2 ? 44 : 18, t + dur);
      const am = this.gain(0.6), depth = this.gain(0.4);
      flutter.connect(depth); depth.connect(am.gain);
      const lp = this.filter('lowpass', 420, 5);
      lp.frequency.setValueAtTime(380, t);
      lp.frequency.linearRampToValueAtTime(k === 2 ? 1500 : 900, t + dur * 0.3);
      lp.frequency.linearRampToValueAtTime(300, t + dur);
      const env = this.gain(0);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.55 * vol, t + 0.03);
      env.gain.setValueAtTime(0.55 * vol, t + dur * 0.7);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(lp); lp.connect(am); am.connect(env); env.connect(this.master);
      flutter.start(t); flutter.stop(t + dur + 0.05);
      const n = this.noiseSrc(t, dur + 0.05), bp = this.filter('bandpass', 280, 1.1), ng = this.gain(0);
      this.env(ng, t, 0.16 * vol, 0.02, dur);
      n.connect(bp); bp.connect(ng); ng.connect(this.master);
    }
    // the egg cracks: two sharp little clicks
    crack(vol) {
      if (!this.ready || vol < 0.01) return;
      const t = this.ctx.currentTime + 0.01;
      [0, 0.06].forEach(function (d, i) {
        const n = this.noiseSrc(t + d, 0.06), hp = this.filter('highpass', 1800 + i * 900, 0.7), g = this.gain(0);
        this.env(g, t + d, (i ? 0.16 : 0.24) * vol, 0.002, 0.035);
        n.connect(hp); hp.connect(g); g.connect(this.master);
      }, this);
      const o = this.osc('triangle', 1200, t, 0.06), g2 = this.gain(0);
      o.frequency.exponentialRampToValueAtTime(700, t + 0.05);
      this.env(g2, t, 0.06 * vol, 0.002, 0.04);
      o.connect(g2); g2.connect(this.master);
    }
    // a peep from inside the egg
    peep(vol) {
      if (!this.ready || vol < 0.01) return;
      const t = this.ctx.currentTime + 0.01;
      [0, 0.16].forEach(function (d) {
        const o = this.osc('sine', 1500, t + d, 0.12), g = this.gain(0);
        o.frequency.exponentialRampToValueAtTime(2300, t + d + 0.07);
        o.frequency.exponentialRampToValueAtTime(1900, t + d + 0.11);
        this.env(g, t + d, 0.1 * vol, 0.01, 0.09);
        o.connect(g); g.connect(this.master);
      }, this);
    }
    // Rexi's voice: a tiny, wobbly "rawr" (long: the very first one, out of the egg)
    squeak(pitch, vol, long) {
      if (!this.ready || vol < 0.01) return;
      const ctx = this.ctx, t = ctx.currentTime + 0.01, p = pitch || 1, dur = (long ? 0.62 : 0.3) / Math.sqrt(p), f = 430 * p;
      const out = this.gain(0);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.3 * vol, t + 0.03);
      out.gain.setValueAtTime(0.3 * vol, t + dur * 0.6);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const lp = this.filter('lowpass', 2600 * p, 2);
      lp.connect(out); out.connect(this.master);
      const vib = ctx.createOscillator();
      vib.frequency.value = 11;
      [[1, 'triangle', 0.7], [2, 'sawtooth', 0.1]].forEach(function (q) {
        const o = this.osc(q[1], f * q[0] * 0.85, t, dur + 0.05);
        o.frequency.linearRampToValueAtTime(f * q[0] * 1.3, t + dur * 0.35);
        o.frequency.linearRampToValueAtTime(f * q[0] * 0.9, t + dur);
        const vg = this.gain(f * q[0] * 0.04);
        vib.connect(vg); vg.connect(o.frequency);
        const og = this.gain(q[2]);
        o.connect(og); og.connect(lp);
      }, this);
      vib.start(t); vib.stop(t + dur + 0.05);
    }
    // giggles: "hi-hi-hi-hi"
    giggle(vol) {
      if (!this.ready || vol < 0.01) return;
      const t = this.ctx.currentTime + 0.01;
      [900, 830, 770, 700].forEach(function (f, i) {
        const t0 = t + i * 0.11, o = this.osc('triangle', f, t0, 0.09), g = this.gain(0);
        o.frequency.linearRampToValueAtTime(f * 1.25, t0 + 0.03);
        o.frequency.linearRampToValueAtTime(f * 0.9, t0 + 0.08);
        this.env(g, t0, 0.16 * vol, 0.008, 0.07);
        o.connect(g); g.connect(this.master);
      }, this);
    }
  }

  G.SoundFX = SoundFX;
})();
