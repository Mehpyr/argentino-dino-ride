/* Argentino – Dino Ride · shared helpers (math, noise, low-poly geometry builder) */
(function () {
  'use strict';
  const G = (window.G = window.G || {});

  // ---------- math ----------
  G.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.damp = (a, b, lambda, dt) => G.lerp(a, b, 1 - Math.exp(-lambda * dt));
  G.smoothstep = (a, b, x) => {
    const t = G.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  G.moveToward = (a, b, d) => (Math.abs(b - a) <= d ? b : a + Math.sign(b - a) * d);
  G.wrapAngle = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  G.angleDiff = (from, to) => G.wrapAngle(to - from);
  G.dampAngle = (a, b, lambda, dt) => a + G.angleDiff(a, b) * (1 - Math.exp(-lambda * dt));

  // ---------- value noise ----------
  G.makeNoise2D = function (seed) {
    const rnd = G.mulberry32(seed);
    const perm = new Uint16Array(512);
    const vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = rnd(); }
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = perm[i]; perm[i] = perm[j]; perm[j] = t;
    }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = vals[perm[X + perm[Y]]], b = vals[perm[X + 1 + perm[Y]]];
      const c = vals[perm[X + perm[Y + 1]]], d = vals[perm[X + 1 + perm[Y + 1]]];
      return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) * 2 - 1;
    };
  };
  G.fbm = function (noise, x, y, octaves) {
    let sum = 0, amp = 1, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += noise(x * freq, y * freq) * amp;
      norm += amp; amp *= 0.5; freq *= 2.03;
    }
    return sum / norm;
  };

  // ---------- geometry cache ----------
  const cache = {};
  const geo = (key, make) => cache[key] || (cache[key] = make());
  G.geo = {
    box: () => geo('box', () => new THREE.BoxGeometry(1, 1, 1)),
    cyl: (rt, rb, seg, open) =>
      geo('cyl' + rt + '_' + rb + '_' + seg + '_' + (open ? 1 : 0), () => new THREE.CylinderGeometry(rt, rb, 1, seg, 1, !!open)),
    sph: (w, h) => geo('sph' + w + '_' + h, () => new THREE.SphereGeometry(1, w, h)),
    ico: (d) => geo('ico' + d, () => new THREE.IcosahedronGeometry(1, d)),
    oct: () => geo('oct', () => new THREE.OctahedronGeometry(1, 0)),
    tet: () => geo('tet', () => new THREE.TetrahedronGeometry(1, 0)),
    dod: () => geo('dod', () => new THREE.DodecahedronGeometry(1, 0)),
    cone: (seg) => geo('cone' + seg, () => new THREE.ConeGeometry(1, 1, seg, 1)),
    torus: (tube, rs, ts) => geo('tor' + tube + '_' + rs + '_' + ts, () => new THREE.TorusGeometry(1, tube, rs, ts)),
  };

  // Rocks etc.: displace vertices consistently (same position -> same offset) so faces stay closed.
  G.jitterGeometry = function (geometry, amount, seed) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const rnd = G.mulberry32(seed);
    const p = g.attributes.position;
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3);
      let off = seen.get(key);
      if (!off) { off = [(rnd() * 2 - 1) * amount, (rnd() * 2 - 1) * amount, (rnd() * 2 - 1) * amount]; seen.set(key, off); }
      p.setXYZ(i, p.getX(i) + off[0], p.getY(i) + off[1], p.getZ(i) + off[2]);
    }
    return g;
  };

  // ---------- matrices ----------
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
  // position, rotation (euler order YXZ: yaw, then pitch, then roll), scale
  G.M = function (x, y, z, rx, ry, rz, sx, sy, sz) {
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x || 0, y || 0, z || 0);
    _s.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
    return new THREE.Matrix4().compose(_p, _q, _s);
  };
  // unit cylinder (height 1 along Y) stretched from point a to point b, radius scale r
  G.MB = function (a, b, r, rz) {
    _d.subVectors(b, a);
    const len = _d.length();
    _q.setFromUnitVectors(_up, _d.normalize());
    _p.addVectors(a, b).multiplyScalar(0.5);
    _s.set(r, len, rz === undefined ? r : rz);
    return new THREE.Matrix4().compose(_p, _q, _s);
  };
  G.V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------- low-poly builder: merges primitives into one flat-shaded, vertex-coloured geometry ----------
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  const _col = new THREE.Color();
  class Builder {
    constructor(seed) {
      this.pos = [];
      this.col = [];
      this.rng = G.mulberry32(seed || 7);
    }
    // color: hex | THREE.Color | function(cx, cy, cz) -> THREE.Color (face centroid, after transform)
    add(geometry, matrix, color, jitter) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      const p = g.attributes.position;
      const flip = matrix.determinant() < 0;
      const isFn = typeof color === 'function';
      if (!isFn) _col.set(color);
      const jit = jitter === undefined ? 0.05 : jitter;
      for (let i = 0; i < p.count; i += 3) {
        _a.fromBufferAttribute(p, i).applyMatrix4(matrix);
        _b.fromBufferAttribute(p, i + 1).applyMatrix4(matrix);
        _c.fromBufferAttribute(p, i + 2).applyMatrix4(matrix);
        const c = isFn ? color((_a.x + _b.x + _c.x) / 3, (_a.y + _b.y + _c.y) / 3, (_a.z + _b.z + _c.z) / 3) : _col;
        const j = 1 + (this.rng() * 2 - 1) * jit;
        if (flip) this.tri(_a, _c, _b, c.r * j, c.g * j, c.b * j);
        else this.tri(_a, _b, _c, c.r * j, c.g * j, c.b * j);
      }
      if (g !== geometry) g.dispose();
      return this;
    }
    tri(a, b, c, r, g, bl) {
      this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      this.col.push(r, g, bl, r, g, bl, r, g, bl);
    }
    triC(a, b, c, color, jitter) {
      _col.set(color);
      const j = 1 + (this.rng() * 2 - 1) * (jitter === undefined ? 0.05 : jitter);
      this.tri(a, b, c, _col.r * j, _col.g * j, _col.b * j);
    }
    quadC(a, b, c, d, color, jitter) {
      _col.set(color);
      const j = 1 + (this.rng() * 2 - 1) * (jitter === undefined ? 0.05 : jitter);
      this.tri(a, b, c, _col.r * j, _col.g * j, _col.b * j);
      this.tri(a, c, d, _col.r * j, _col.g * j, _col.b * j);
    }
    get empty() { return this.pos.length === 0; }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      g.computeVertexNormals(); // non-indexed -> flat face normals
      g.computeBoundingSphere();
      return g;
    }
    mesh(material, cast, receive) {
      const m = new THREE.Mesh(this.build(), material || G.mat.vc);
      m.castShadow = cast !== false;
      m.receiveShadow = receive !== false;
      return m;
    }
  }
  G.Builder = Builder;

  // colour helpers
  const tmpA = new THREE.Color(), tmpB = new THREE.Color(), tmpOut = new THREE.Color();
  G.mix = function (c1, c2, t) {
    tmpA.set(c1); tmpB.set(c2);
    return tmpOut.copy(tmpA).lerp(tmpB, G.clamp(t, 0, 1));
  };
  G.mix3 = function (c1, c2, c3, t) {
    t = G.clamp(t, 0, 1);
    return t < 0.5 ? G.mix(c1, c2, t * 2) : G.mix(c2, c3, (t - 0.5) * 2);
  };

  G.mat = {
    vc: new THREE.MeshLambertMaterial({ vertexColors: true }),
  };

  // Small radial-gradient sprite texture (halos, glows, puffs)
  G.glowTexture = function (inner, outer) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner || 'rgba(255,255,255,1)');
    g.addColorStop(0.35, outer || 'rgba(255,240,180,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  };
})();
