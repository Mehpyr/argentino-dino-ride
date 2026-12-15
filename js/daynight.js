/* Argentino – Dino Ride · day/night cycle: sun & moon, sky colours, lights, night sky, fireflies, sleepy Zzz */
(function () {
  'use strict';
  const G = window.G;
  const W = G.WORLD;

  const DN = (G.DAYNIGHT = {
    START_HOUR: 9.5,
    HOUR_SECONDS: 40, // real seconds per in-game hour during the day (a full day is about 13 minutes)
    NIGHT_SPEEDUP: 2, // night hours pass twice as fast
    NAP_TO: 21, // going to bed while it is light: wake up at night
    WAKE_AT: 7.5, // going to bed while it is dark: wake up in the morning
  });

  // [hour, zenith, horizon, fog, ambient sky, ambient ground, ambient intensity, cloud glow]
  const KEYS = [
    [0, 0x0b1a3a, 0x22345c, 0x1c2a4a, 0x6f86c8, 0x26303a, 0.42, 0x0d1424],
    [4.9, 0x0b1a3a, 0x22345c, 0x1c2a4a, 0x6f86c8, 0x26303a, 0.42, 0x0d1424],
    [5.6, 0x25366a, 0x8c6f9c, 0x655b84, 0x8f8fc8, 0x383a40, 0.5, 0x3a2f48],
    [6.4, 0x4b7cc0, 0xf4b48c, 0xe6b89a, 0xffd6b4, 0x5c6a3a, 0.64, 0x7a5048],
    [7.6, 0x3d8bd6, 0xcfe7f2, 0xcfe7f2, 0xd6ecff, 0x6b7f4a, 0.8, 0x666666],
    [16.8, 0x3d8bd6, 0xcfe7f2, 0xcfe7f2, 0xd6ecff, 0x6b7f4a, 0.8, 0x666666],
    [17.9, 0x4a70b4, 0xf6a062, 0xeaa67e, 0xffc8a0, 0x5c5a3a, 0.64, 0x8a5040],
    [18.8, 0x27366a, 0x9a6a8e, 0x695a7e, 0x8a86c0, 0x33343a, 0.5, 0x3a2a40],
    [19.6, 0x0b1a3a, 0x22345c, 0x1c2a4a, 0x6f86c8, 0x26303a, 0.42, 0x0d1424],
    [24, 0x0b1a3a, 0x22345c, 0x1c2a4a, 0x6f86c8, 0x26303a, 0.42, 0x0d1424],
  ].map((k) => ({
    h: k[0], zen: new THREE.Color(k[1]), hor: new THREE.Color(k[2]), fog: new THREE.Color(k[3]),
    hs: new THREE.Color(k[4]), hg: new THREE.Color(k[5]), hi: k[6], ce: new THREE.Color(k[7]),
  }));

  const LOW_SUN = new THREE.Color(0xffa867), DAY_SUN = new THREE.Color(0xfff0d4), WHITE = new THREE.Color(0xffffff);
  const SUN_DISC_LOW = new THREE.Color(0xffb070), GLOW_LOW = new THREE.Color(0xff9550), GLOW_DAY = new THREE.Color(0xfff3d8);
  const MOON_GLOW = new THREE.Color(0x8796c8);
  const TILT = 0.62; // the noon sun stands ~55° high in the south

  // sunrise in the east (+X) at 6:00, noon in the south (+Z), sunset in the west at 18:00
  function sunDirection(h, out) {
    const th = ((h - 6) / 12) * Math.PI;
    return out.set(Math.cos(th), Math.sin(th) * Math.cos(TILT), Math.sin(th) * Math.sin(TILT));
  }

  function moonTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(54, 52, 6, 64, 64, 46);
    g.addColorStop(0, '#fffdf2');
    g.addColorStop(1, '#dcd6c2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,140,120,0.32)';
    for (const k of [[48, 50, 9], [79, 44, 6], [72, 77, 11], [49, 83, 6], [88, 64, 4]]) {
      ctx.beginPath();
      ctx.arc(k[0], k[1], k[2], 0, Math.PI * 2);
      ctx.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  // twinkling stars on the sky dome (two layers: many small, some bright)
  class NightSky {
    constructor(scene) {
      const rnd = G.mulberry32(2718), tex = G.glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.5)');
      this.layers = [[560, 2.4], [150, 4.2]].map((L) => {
        const n = L[0], pos = new Float32Array(n * 3), col = new Float32Array(n * 4), base = new Float32Array(n), ph = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          let x, y, z, l;
          do { x = rnd() * 2 - 1; y = rnd(); z = rnd() * 2 - 1; l = Math.hypot(x, y, z); } while (l > 1 || l < 0.2 || y < 0.1 * l);
          pos[i * 3] = (x / l) * 950; pos[i * 3 + 1] = (y / l) * 950; pos[i * 3 + 2] = (z / l) * 950;
          const tint = rnd();
          col[i * 4] = tint > 0.85 ? 0.8 : 1;
          col[i * 4 + 1] = tint < 0.15 ? 0.9 : tint > 0.85 ? 0.88 : 1;
          col[i * 4 + 2] = tint < 0.15 ? 0.72 : 1;
          base[i] = 0.5 + rnd() * 0.5;
          ph[i] = rnd() * 6.28;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const ca = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('color', ca);
        const mat = new THREE.PointsMaterial({
          size: L[1], sizeAttenuation: false, map: tex, vertexColors: true, transparent: true, depthWrite: false, fog: false, opacity: 0,
        });
        const pts = new THREE.Points(g, mat);
        pts.frustumCulled = false;
        pts.renderOrder = -9.5;
        pts.visible = false;
        scene.add(pts);
        return { pts, mat, ca, base, ph, n };
      });
    }
    update(t, camPos, amount) {
      for (const L of this.layers) {
        L.pts.visible = amount > 0.01;
        if (!L.pts.visible) continue;
        L.pts.position.copy(camPos);
        L.mat.opacity = amount;
        const a = L.ca.array;
        for (let i = 0; i < L.n; i++) a[i * 4 + 3] = L.base[i] * (0.7 + 0.3 * Math.sin(t * (1.3 + (i % 7) * 0.35) + L.ph[i]));
        L.ca.needsUpdate = true;
      }
    }
  }

  // glowing fireflies that hover around the dino at night
  class Fireflies {
    constructor(scene, world, n) {
      this.world = world;
      this.n = n;
      this.rnd = G.mulberry32(99);
      this.home = new Float32Array(n * 3);
      this.ph = new Float32Array(n);
      this.sp = new Float32Array(n);
      this.pos = new Float32Array(n * 3);
      this.col = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        this.col[i * 4] = 0.85; this.col[i * 4 + 1] = 1; this.col[i * 4 + 2] = 0.42;
        this.ph[i] = this.rnd() * 6.28;
        this.sp[i] = 0.4 + this.rnd() * 0.8;
      }
      const g = new THREE.BufferGeometry();
      this.pa = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
      this.ca = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', this.pa);
      g.setAttribute('color', this.ca);
      this.points = new THREE.Points(g, new THREE.PointsMaterial({
        size: 0.5, map: G.glowTexture('rgba(255,255,220,1)', 'rgba(220,255,120,0.5)'), vertexColors: true,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }));
      this.points.frustumCulled = false;
      this.points.visible = false;
      scene.add(this.points);
      this.ready = false;
    }
    spawn(i, cx, cz, rMin, rMax) {
      const a = this.rnd() * Math.PI * 2, r = rMin + this.rnd() * (rMax - rMin);
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      this.home[i * 3] = x;
      this.home[i * 3 + 1] = Math.max(this.world.heightAt(x, z), W.WATER_Y) + 0.6 + this.rnd() * 3.2;
      this.home[i * 3 + 2] = z;
    }
    update(t, cx, cz, amount) {
      this.points.visible = amount > 0.01;
      if (!this.points.visible) { this.ready = false; return; }
      const h = this.home, p = this.pos, c = this.col;
      for (let i = 0; i < this.n; i++) {
        if (!this.ready) this.spawn(i, cx, cz, 6, 70);
        else {
          const dx = h[i * 3] - cx, dz = h[i * 3 + 2] - cz;
          if (dx * dx + dz * dz > 80 * 80) this.spawn(i, cx, cz, 45, 75);
        }
        const s = this.sp[i], f = this.ph[i];
        p[i * 3] = h[i * 3] + Math.sin(t * s + f) * 1.4;
        p[i * 3 + 1] = h[i * 3 + 1] + Math.sin(t * s * 1.7 + f * 2) * 0.5;
        p[i * 3 + 2] = h[i * 3 + 2] + Math.cos(t * s * 0.8 + f) * 1.4;
        const b = Math.max(0, Math.sin(t * (1.1 + s) + f * 3));
        c[i * 4 + 3] = amount * (0.12 + 0.88 * b * b * b);
      }
      this.ready = true;
      this.pa.needsUpdate = true;
      this.ca.needsUpdate = true;
    }
  }

  // "Z" bubbles that float up from sleeping dinos
  class Zzz {
    constructor(scene) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      ctx.font = 'bold 50px "Arial Rounded MT Bold", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(30,40,90,0.9)';
      ctx.strokeText('Z', 32, 34);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Z', 32, 34);
      const tex = new THREE.CanvasTexture(c);
      this.items = [];
      for (let i = 0; i < 14; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
        s.visible = false;
        scene.add(s);
        this.items.push({ s, life: 0, max: 3, size: 1, x: 0, y: 0, z: 0, ph: 0 });
      }
      this.next = 0;
    }
    emit(x, y, z, size) {
      const it = this.items[this.next];
      this.next = (this.next + 1) % this.items.length;
      Object.assign(it, { life: 3, max: 3, size, x, y, z, ph: Math.random() * 6 });
      it.s.visible = true;
    }
    update(dt) {
      for (const it of this.items) {
        if (it.life <= 0) continue;
        it.life -= dt;
        if (it.life <= 0) { it.s.visible = false; continue; }
        const k = 1 - it.life / it.max;
        it.s.position.set(it.x + Math.sin(k * 5 + it.ph) * 0.6 * it.size, it.y + k * 3.2 * it.size, it.z);
        it.s.scale.setScalar(it.size * (0.6 + k * 1.1));
        it.s.material.opacity = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.95;
      }
    }
  }

  class DayNight {
    // o: {scene, world, hemi, sun, moon, lamps: [{light, max}]}
    constructor(o) {
      this.scene = o.scene;
      this.world = o.world;
      this.hemi = o.hemi;
      this.sunLight = o.sun;
      this.moonLight = o.moon;
      this.lamps = o.lamps || [];
      this.hours = DN.START_HOUR;
      this.night = 0;
      this.moonDir = new THREE.Vector3();
      this.glowCol = new THREE.Color();
      this.c = { zen: new THREE.Color(), hor: new THREE.Color(), fog: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), hi: 0, ce: new THREE.Color() };
      const sky = o.world.sky.geometry, p = sky.attributes.position;
      this.skyCol = sky.attributes.color;
      this.skyCol.setUsage(THREE.DynamicDrawUsage);
      this.skyDir = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1;
        this.skyDir[i * 3] = p.getX(i) / l;
        this.skyDir[i * 3 + 1] = p.getY(i) / l;
        this.skyDir[i * 3 + 2] = p.getZ(i) / l;
      }
      this.stars = new NightSky(o.scene);
      this.fireflies = new Fireflies(o.scene, o.world, 150);
      this.zzz = new Zzz(o.scene);
      this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture(), transparent: true, depthWrite: false, fog: false }));
      this.moon.scale.setScalar(64);
      this.moon.renderOrder = -8;
      this.moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: G.glowTexture('rgba(220,230,255,0.9)', 'rgba(150,170,255,0.25)'), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      }));
      this.moonHalo.scale.setScalar(260);
      this.moonHalo.renderOrder = -9;
      o.scene.add(this.moonHalo, this.moon);
      this.update(0, 0, new THREE.Vector3(), new THREE.Vector3());
    }

    setHours(h) { this.hours = ((h % 24) + 24) % 24; }
    advance(dt) {
      const fast = this.hours >= 19.6 || this.hours < 5;
      this.setHours(this.hours + (dt / DN.HOUR_SECONDS) * (fast ? DN.NIGHT_SPEEDUP : 1));
    }
    get dark() { return this.night > 0.5; }
    timeText() {
      const m = Math.floor(this.hours * 60) % 1440;
      return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    }
    icon() {
      const h = this.hours;
      if (this.night > 0.6) return '🌙';
      if (h < 7 || h > 17.4) return h < 12 ? '🌅' : '🌇';
      return '☀️';
    }

    sample(h) {
      let i = 0;
      while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
      const a = KEYS[i], b = KEYS[i + 1], k = G.clamp((h - a.h) / (b.h - a.h), 0, 1), c = this.c;
      c.zen.copy(a.zen).lerp(b.zen, k);
      c.hor.copy(a.hor).lerp(b.hor, k);
      c.fog.copy(a.fog).lerp(b.fog, k);
      c.hs.copy(a.hs).lerp(b.hs, k);
      c.hg.copy(a.hg).lerp(b.hg, k);
      c.ce.copy(a.ce).lerp(b.ce, k);
      c.hi = G.lerp(a.hi, b.hi, k);
    }

    // camPos: where the camera is (sky, stars, moon follow it); center: the player's dino (lights, fireflies)
    update(dt, t, camPos, center) {
      const sd = sunDirection(this.hours, W.SUN_DIR), se = sd.y;
      const md = this.moonDir.copy(sd).negate();
      md.y += 0.3;
      md.normalize();
      this.night = 1 - G.smoothstep(-0.2, 0.05, se);
      const night = this.night, day = G.smoothstep(0.05, 0.4, se);
      this.sample(this.hours);
      const c = this.c, w = this.world;
      this.scene.fog.color.copy(c.fog);
      this.scene.background.copy(c.fog);
      this.hemi.color.copy(c.hs);
      this.hemi.groundColor.copy(c.hg);
      this.hemi.intensity = c.hi;
      this.sunLight.intensity = 0.85 * G.smoothstep(-0.03, 0.2, se);
      this.sunLight.color.copy(LOW_SUN).lerp(DAY_SUN, day);
      this.moonLight.intensity = 0.3 * night * G.smoothstep(-0.05, 0.2, md.y);
      this.moonLight.position.copy(center).addScaledVector(md, 160);
      this.moonLight.target.position.copy(center);
      w.clouds[0].material.emissive.copy(c.ce);
      const sm = w.sun.material;
      sm.opacity = G.smoothstep(-0.06, 0.04, se);
      sm.color.copy(SUN_DISC_LOW).lerp(WHITE, day);
      w.sun.scale.setScalar(G.lerp(330, 240, day));
      w.sun.visible = sm.opacity > 0.01;
      const mo = G.smoothstep(-0.04, 0.08, md.y);
      this.moon.position.copy(camPos).addScaledVector(md, 870);
      this.moon.material.opacity = mo * (0.25 + 0.75 * night);
      this.moon.visible = this.moon.material.opacity > 0.01;
      this.moonHalo.position.copy(this.moon.position);
      this.moonHalo.material.opacity = mo * night * 0.5;
      this.moonHalo.visible = this.moonHalo.material.opacity > 0.01;
      this.paintSky(se, md);
      this.stars.update(t, camPos, G.smoothstep(0.35, 0.95, night));
      this.fireflies.update(t, center.x, center.z, G.smoothstep(0.55, 1, night));
      const lamp = G.smoothstep(0.15, 0.7, night);
      for (const l of this.lamps) l.light.intensity = l.max * lamp;
      w.birdVis = 1 - G.smoothstep(0.3, 0.7, night);
      w.daylight = 1 - night; // waterfall mist etc.
      if (w.volcanoGlow) w.volcanoGlow.material.opacity = 0.55 + 0.4 * night;
      this.zzz.update(dt);
    }

    paintSky(se, md) {
      const c = this.c, d = this.skyDir, a = this.skyCol.array, n = this.skyCol.count;
      const sx = W.SUN_DIR.x, sy = W.SUN_DIR.y, sz = W.SUN_DIR.z;
      // the sun's halo is strongest at sunrise/sunset and fades when the sun is far below the horizon
      const glow = (0.3 + 0.7 * (1 - G.smoothstep(0.08, 0.5, Math.abs(se)))) * G.smoothstep(-0.3, -0.02, se);
      const gc = this.glowCol.copy(GLOW_LOW).lerp(GLOW_DAY, G.smoothstep(0.08, 0.45, se));
      const mg = 0.3 * this.night;
      for (let i = 0; i < n; i++) {
        const x = d[i * 3], y = d[i * 3 + 1], z = d[i * 3 + 2];
        const k = G.smoothstep(-0.02, 0.55, y);
        let r = c.hor.r + (c.zen.r - c.hor.r) * k, g = c.hor.g + (c.zen.g - c.hor.g) * k, b = c.hor.b + (c.zen.b - c.hor.b) * k;
        if (y < -0.02) {
          const f = G.smoothstep(-0.02, -0.2, y);
          r += (c.fog.r - r) * f; g += (c.fog.g - g) * f; b += (c.fog.b - b) * f;
        }
        const ds = x * sx + y * sy + z * sz;
        if (ds > 0 && glow > 0) {
          const q = Math.pow(ds, 6) * glow * 0.85;
          r += (gc.r - r) * q; g += (gc.g - g) * q; b += (gc.b - b) * q;
        }
        if (mg > 0) {
          const dm = x * md.x + y * md.y + z * md.z;
          if (dm > 0.9) {
            const q = Math.pow(dm, 40) * mg;
            r += MOON_GLOW.r * q; g += MOON_GLOW.g * q; b += MOON_GLOW.b * q;
          }
        }
        a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b;
      }
      this.skyCol.needsUpdate = true;
    }
  }

  G.DayNight = DayNight;
})();
