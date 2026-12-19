/* Argentino – Dino Ride · the valley: terrain, pond, sky, plants, rocks, volcano, stars, birds, effects */
(function () {
  'use strict';
  const G = window.G;
  const V = G.V;

  const W = (G.WORLD = {
    SIZE: 560,
    SEG: 140, // 4 m cells -> nice big low-poly facets
    WATER_Y: -1.0,
    BOUND_R: 146,
    START: { x: 0, z: 46, heading: Math.PI }, // dino faces north (-Z)
    POND: { x: 58, z: -40, r: 48, depth: -4.2 },
    HILL: { x: -8, z: -100, r: 30, h: 10 },
    NPC_HOME: { x: -58, z: -10, r: 32 },
    RAPTOR_HOME: { x: -64, z: 76 }, // where the raptor pack starts; from there it roams the whole valley
    BAND: { x: -8, z: -108.5, r: 15 }, // the hill band's little stage on top of the lookout hill (just north of star 9)
    VOLCANO: { x: -70, z: -430, top: 135 },
    // "Treetop Falls Hideaway" (3D model made with Meshy AI) in the mountains behind the start.
    // Model space -> world: rotate by rot around Y, scale by k, model origin at (x, z). Heights: the rock below model
    // height y1 is squeezed by `squash` (blending to full height at y2), so the mountain is lower but the treehouse
    // keeps its shape. Its garden faces the valley: the cascade from the garden pool feeds the river.
    ISLAND: { x: 1.4, z: 178.6, rot: Math.PI, k: 28, squash: 0.55, y1: -0.1, y2: 0.1 },
    BAY: { x: 12.9, z: 176 }, // the mountain bay behind the start, around the island (fixed, keeps the valley's shape)
    // shallow river from the waterfall pool (first points) to the pond (last point is in the pond)
    RIVER: [[0, 159], [0, 151], [2, 138], [8, 124], [17, 108], [28, 88], [37, 66], [44, 44], [50, 22], [55, 4], [57.5, -12]],
    STARS: [
      [0, 6], [-40, -46], [58, -40], [104, -4], [84, 62],
      [28, 108], [-48, 100], [-104, 40], [-92, -66], [-8, -100],
    ],
    TOUR: [0, 1, 9, 2, 3, 4, 5, 6, 7, 8], // a route through all stars that is kept free of trees
    SUN_DIR: new THREE.Vector3(-0.45, 0.78, 0.43).normalize(),
    FOG: 0xcfe7f2,
  });

  const noiseA = G.makeNoise2D(1234), noiseB = G.makeNoise2D(987), noiseC = G.makeNoise2D(4242);

  // the mountain ring is pushed back a little behind the island, so it stands on a meadow at the foot of the mountains
  const ISL_DIR = Math.atan2(W.BAY.z, W.BAY.x);
  function bayShift(x, z) {
    const d = Math.abs(G.wrapAngle(Math.atan2(z, x) - ISL_DIR)) / 0.34;
    return d < 1 ? 22 * (1 - d * d) * (1 - d * d) : 0;
  }

  function naturalHeight(x, z) {
    const r = Math.hypot(x, z);
    let h = (G.fbm(noiseA, x * 0.011, z * 0.011, 3) * 0.5 + 0.5) * 7.0; // rolling meadows
    h += noiseB(x * 0.05, z * 0.05) * 0.45;
    const dh = Math.hypot(x - W.HILL.x, z - W.HILL.z) / W.HILL.r; // lookout hill in the north
    h += W.HILL.h * Math.exp(-dh * dh * 1.4);
    const ds = Math.hypot(x - W.START.x, z - W.START.z); // flat start area
    h = G.lerp(2.2, h, G.smoothstep(14, 50, ds));
    const dpm = Math.hypot(x - W.POND.x, z - W.POND.z), dp = dpm / W.POND.r; // gentle pond basin
    h = G.lerp(1.2, h, G.smoothstep(W.POND.r * 0.9, W.POND.r * 1.6, dpm));
    if (dp < 1) {
      const b = (1 - dp * dp) * (1 - dp * dp);
      h = h * (1 - b) + W.POND.depth * b;
    }
    const sh = r > 140 ? bayShift(x, z) : 0;
    const m = G.smoothstep(148 + sh, 225 + sh, r); // mountain ring around the valley
    if (m > 0) {
      const ridge = 1 - Math.abs(noiseC(x * 0.018, z * 0.018));
      h += m * m * (48 + 34 * ridge * ridge + 16 * noiseA(x * 0.008 + 50, z * 0.008));
    }
    return h;
  }

  // ---------- the river: a spline from the waterfall pool to the pond ----------
  const RIV = (function () {
    const P = W.RIVER, xs = [], zs = [];
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2));
      for (let k = 0; k < n; k++) {
        xs.push(cr(p0[0], p1[0], p2[0], p3[0], k / n));
        zs.push(cr(p0[1], p1[1], p2[1], p3[1], k / n));
      }
    }
    xs.push(P[P.length - 1][0]);
    zs.push(P[P.length - 1][1]);
    const n = xs.length, s = new Float32Array(n), hw = new Float32Array(n), depth = new Float32Array(n), surf = new Float32Array(n);
    for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
    const L = s[n - 1], nat = xs.map((x, i) => naturalHeight(x, zs[i]));
    for (let i = 0; i < n; i++) {
      hw[i] = s[i] < 10 ? 7 : s[i] < 22 ? G.lerp(7, 4.8, (s[i] - 10) / 12) : G.lerp(4.8, 6, (s[i] - 22) / (L - 22)); // pool, then river
      depth[i] = s[i] < 16 ? 1.1 : 0.8; // shallow everywhere: the dino wades through
      let sum = 0, cnt = 0; // smoothed ground along the river, a bit below it
      for (let j = 0; j < n; j++) if (Math.abs(s[j] - s[i]) < 12) { sum += nat[j]; cnt++; }
      surf[i] = sum / cnt - 0.7;
    }
    let pool = Infinity; // flat pool under the waterfall, then the water only flows downhill
    for (let i = 0; i < n && s[i] < 16; i++) pool = Math.min(pool, surf[i]);
    for (let i = 0; i < n; i++) {
      surf[i] = s[i] < 16 ? pool : Math.min(surf[i], surf[i - 1]);
      surf[i] = Math.max(W.WATER_Y, G.lerp(surf[i], W.WATER_Y, G.smoothstep(L - 30, L, s[i]))); // ends at the pond
    }
    const pad = 24;
    return {
      x: xs, z: zs, s, hw, depth, surf, n, L, pool,
      x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad,
    };
  })();
  const RQ = { d: 0, i: 0, end: false };
  // nearest point on the river centre line: distance d and (fractional) sample index i
  function riverQuery(x, z) {
    if (x < RIV.x0 || x > RIV.x1 || z < RIV.z0 || z > RIV.z1) return null;
    const X = RIV.x, Z = RIV.z;
    let best = Infinity, bi = 0;
    for (let i = 0; i < RIV.n - 1; i++) {
      const ax = X[i], az = Z[i], abx = X[i + 1] - ax, abz = Z[i + 1] - az;
      let t = ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - ax - abx * t, dz = z - az - abz * t, d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = i + t; }
    }
    RQ.d = Math.sqrt(best);
    RQ.i = bi;
    RQ.end = bi > RIV.n - 1.001; // past the mouth (inside the pond)
    return RQ;
  }
  const rv = (arr, fi) => {
    const i = Math.min(Math.floor(fi), arr.length - 2), t = fi - i;
    return arr[i] + (arr[i + 1] - arr[i]) * t;
  };
  // water surface height at (x, z) (pond or river), -Infinity on dry land
  function waterLevel(x, z) {
    let lvl = Math.hypot(x - W.POND.x, z - W.POND.z) < W.POND.r * 1.25 ? W.WATER_Y : -Infinity;
    const q = riverQuery(x, z);
    if (q && !q.end && q.d < rv(RIV.hw, q.i) + 2.5) lvl = Math.max(lvl, rv(RIV.surf, q.i));
    return lvl;
  }
  // distance from the river's edge (negative = in the water)
  function riverEdgeDist(x, z) {
    const q = riverQuery(x, z);
    return q ? q.d - rv(RIV.hw, q.i) : 1e9;
  }

  // ---------- the island's footprint (its base stands just below the pool's water level) ----------
  const islandBox = (I, M) => {
    const c = Math.cos(I.rot), s = Math.sin(I.rot), xs = [], zs = [];
    for (const mx of [M.min[0], M.max[0]]) for (const mz of [M.min[2], M.max[2]]) {
      xs.push(I.x + (mx * c + mz * s) * I.k);
      zs.push(I.z + (-mx * s + mz * c) * I.k);
    }
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  };
  const ISL = (function () {
    const I = W.ISLAND, M = G.MODELS && G.MODELS.treetopFalls;
    const o = { ok: !!M, c: Math.cos(I.rot), s: Math.sin(I.rot), k: I.k, B: RIV.pool - 0.15, x0: 0, x1: 0, z0: 0, z1: 0 };
    if (M) {
      Object.assign(o, islandBox(I, M));
      // where the island stood before it was turned: the forest grew around that spot, so it is still used for planting
      o.old = islandBox({ x: 12.9, z: 176, rot: Math.PI / 2, k: 28 }, M);
      o.base = M.base;
      o.h1 = (I.y1 - M.base) * I.k;
      o.h2 = (I.y2 - M.base) * I.k;
    }
    return o;
  })();
  // height above the island's base: the rock below h1 is squeezed, then the slope blends back to full height by h2
  function islandHeight(h) {
    const a = W.ISLAND.squash, h1 = ISL.h1, h2 = ISL.h2;
    if (h <= h1) return h * a;
    if (h >= h2) return h1 * a + (h2 - h1) * (a + 1) / 2 + (h - h2);
    const t = (h - h1) / (h2 - h1);
    return h1 * a + (h2 - h1) * (a * t + (1 - a) * t * t / 2);
  }
  function islandToWorld(mx, my, mz, out) {
    out.x = W.ISLAND.x + (mx * ISL.c + mz * ISL.s) * ISL.k;
    out.y = ISL.B + islandHeight((my - ISL.base) * ISL.k);
    out.z = W.ISLAND.z + (-mx * ISL.s + mz * ISL.c) * ISL.k;
    return out;
  }
  const boxDist = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));
  function islandDist(x, z) {
    if (!ISL.ok) return 1e9;
    return boxDist(ISL, x, z);
  }
  const oldIslandDist = (x, z) => (ISL.ok ? boxDist(ISL.old, x, z) : 1e9);
  const STAGE_Y = naturalHeight(W.BAND.x, W.BAND.z) + 0.3;

  function rawHeight(x, z) {
    let h = naturalHeight(x, z);
    const di = islandDist(x, z); // flat ground under and around the island
    if (di < 16) h = G.lerp(ISL.B + 0.4, h, G.smoothstep(1.5, 16, di));
    const db = Math.hypot(x - W.BAND.x, z - W.BAND.z); // a little flat stage for the band on the hilltop
    if (db < 17) h = G.lerp(STAGE_Y, h, G.smoothstep(11, 17, db));
    const q = riverQuery(x, z); // river bed, low banks and a gentle river valley
    if (q) {
      const hw = rv(RIV.hw, q.i), d = q.d;
      if (d < hw + 16) {
        const surf = rv(RIV.surf, q.i);
        const target = d < hw ? surf - 0.05 - rv(RIV.depth, q.i) * (1 - (d / hw) * (d / hw)) : surf + 0.7 * G.smoothstep(hw, hw + 3.5, d);
        const nh = G.lerp(target, h, G.smoothstep(hw + 3.5, hw + 16, d));
        if (!(h < W.WATER_Y + 0.3 && nh > h)) h = nh; // never fill up the pond
      }
    }
    return h;
  }

  const COL = {
    bed: new THREE.Color(0x8a8658), sand: new THREE.Color(0xe0cd94), grass1: new THREE.Color(0x74a84a),
    grass2: new THREE.Color(0x5a9238), grass3: new THREE.Color(0x8fbb58), dry: new THREE.Color(0xa9a865),
    rock: new THREE.Color(0x8b8175), rock2: new THREE.Color(0x6f675e), snow: new THREE.Color(0xf4f7fa),
  };
  const cOut = new THREE.Color();
  function terrainColor(x, z, h, ny) {
    const r = Math.hypot(x, z);
    const n = noiseB(x * 0.045 + 7, z * 0.045 - 3) * 0.5 + 0.5;
    const n2 = noiseC(x * 0.012, z * 0.012) * 0.5 + 0.5;
    const lvl = Math.max(W.WATER_Y, waterLevel(x, z)); // pond or river
    if (h < lvl - 0.2) return cOut.copy(COL.bed).lerp(COL.sand, G.smoothstep(lvl === W.WATER_Y ? W.POND.depth : lvl - 1.2, lvl, h) * 0.6);
    if (h < lvl + 0.5) return cOut.copy(COL.sand);
    cOut.copy(COL.grass2).lerp(COL.grass1, n);
    if (n2 > 0.62) cOut.lerp(COL.grass3, (n2 - 0.62) * 2);
    if (n2 < 0.3) cOut.lerp(COL.dry, (0.3 - n2) * 1.2);
    const sh = r > 140 ? bayShift(x, z) : 0;
    const mount = G.smoothstep(150 + sh, 190 + sh, r);
    if (mount > 0) {
      const rockiness = G.clamp((1 - ny) * 3.2 + mount * 0.35, 0, 1) * mount;
      cOut.lerp(n > 0.5 ? COL.rock : COL.rock2, rockiness);
      if (h > 62 + n * 10 && ny > 0.55) cOut.copy(COL.snow);
    }
    return cOut;
  }

  // ---------- plants & rocks (all merged into big low-poly meshes) ----------
  function araucaria(b, x, y, z, s, rnd) {
    const H = (15 + rnd() * 6) * s;
    b.add(G.geo.cyl(0.55, 1, 6), G.M(x, y + H / 2 - 0.3, z, 0, rnd() * 6, 0, 0.45 * s, H, 0.45 * s), 0x6b4f3a, 0.06);
    for (let k = 0; k < 2; k++) {
      const a = rnd() * Math.PI * 2, by = y + H * (0.55 + rnd() * 0.15);
      b.add(G.geo.cyl(0.5, 1, 4), G.M(x + Math.sin(a) * 0.8 * s, by + 0.6 * s, z + Math.cos(a) * 0.8 * s, 0.9, a, 0, 0.12 * s, 2.0 * s, 0.12 * s), 0x5e4532, 0.05);
    }
    b.add(G.geo.cyl(1, 0.55, 7), G.M(x, y + H - 2.6 * s, z, 0, rnd() * 6, 0, 4.2 * s, 0.7 * s, 4.2 * s), 0x23552b, 0.07);
    const layers = [[4.8, 1.6, -1.7, 0x2c6634], [3.7, 1.4, -0.6, 0x34763b], [2.3, 1.3, 0.5, 0x3f8743]];
    for (const L of layers) b.add(G.geo.cone(7), G.M(x, y + H + L[2] * s, z, 0, rnd() * 6, 0, L[0] * s, L[1] * s, L[0] * s), L[3], 0.08);
    return H;
  }
  function conifer(b, x, y, z, s, rnd) {
    const H = (9 + rnd() * 5) * s;
    b.add(G.geo.cyl(0.7, 1, 5), G.M(x, y + 1.3 * s, z, 0, 0, 0, 0.35 * s, 2.6 * s, 0.35 * s), 0x5e4330, 0.05);
    for (let k = 0; k < 4; k++) {
      const t = k / 4;
      const r = (3.2 - t * 2.2) * s, h = ((H - 2 * s) / 4) * 1.7;
      b.add(G.geo.cone(7), G.M(x, y + 2 * s + t * (H - 3.5 * s) + h / 2, z, 0, rnd() * 6, 0, r, h, r), G.mix(0x2c6a38, 0x4a8f45, t + rnd() * 0.2), 0.06);
    }
    return H;
  }
  function roundTree(b, x, y, z, s, rnd) {
    const H = (6.5 + rnd() * 3) * s;
    b.add(G.geo.cyl(0.6, 1, 6), G.M(x, y + H * 0.35, z, 0, 0, 0, 0.42 * s, H * 0.7, 0.42 * s), 0x6e5038, 0.05);
    const base = rnd() < 0.5 ? 0x5c9c3b : 0x72b048;
    b.add(G.geo.ico(1), G.M(x, y + H * 0.8, z, 0, rnd() * 6, 0, 3.1 * s, 2.7 * s, 3.1 * s), base, 0.07);
    b.add(G.geo.ico(0), G.M(x + 1.8 * s, y + H * 0.68, z + 0.7 * s, rnd(), rnd() * 6, 0, 2.0 * s), G.mix(base, 0x3f7f30, 0.35), 0.07);
    b.add(G.geo.ico(0), G.M(x - 1.4 * s, y + H * 0.9, z - 1.0 * s, rnd(), rnd() * 6, 0, 1.8 * s), G.mix(base, 0xa5d060, 0.3), 0.07);
    return H;
  }
  function cycad(b, x, y, z, s, rnd) {
    const th = (0.9 + rnd() * 1.4) * s;
    b.add(G.geo.cyl(0.8, 1, 6), G.M(x, y + th / 2, z, 0, 0, 0, 0.32 * s, th, 0.32 * s), 0x7c5c36, 0.08);
    b.add(G.geo.cyl(1, 1, 6), G.M(x, y + th * 0.95, z, 0, 0.3, 0, 0.4 * s, 0.25 * s, 0.4 * s), 0x8a6a40, 0.08);
    const n = 7 + ((rnd() * 4) | 0);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rnd() * 0.3;
      const len = (1.7 + rnd() * 0.8) * s;
      const p = -0.35 + rnd() * 0.8;
      const dx = Math.sin(a) * Math.cos(p), dz = Math.cos(a) * Math.cos(p), dy = -Math.sin(p);
      b.add(G.geo.oct(), G.M(x + dx * len * 0.5, y + th + 0.2 * s + dy * len * 0.5, z + dz * len * 0.5, p, a, 0, 0.3 * s, 0.05 * s, len * 0.5), G.mix(0x3f8f35, 0x6fb04a, rnd()), 0.08);
    }
  }
  function bush(b, x, y, z, s, rnd) {
    const c = G.mix(0x4a8a32, 0x6aa842, rnd()).clone();
    b.add(G.geo.ico(0), G.M(x, y + 0.55 * s, z, rnd(), rnd() * 6, 0, 1.3 * s, 0.95 * s, 1.3 * s), c, 0.1);
    b.add(G.geo.ico(0), G.M(x + 0.8 * s, y + 0.4 * s, z + 0.3 * s, rnd(), rnd() * 6, 0, 0.8 * s), c.offsetHSL(0, 0, 0.04), 0.1);
    if (rnd() < 0.35) {
      for (let k = 0; k < 5; k++) {
        const a = rnd() * Math.PI * 2, e = 0.2 + rnd() * 0.9;
        b.add(G.geo.oct(), G.M(x + Math.sin(a) * Math.cos(e) * 1.25 * s, y + 0.55 * s + Math.sin(e) * 0.9 * s, z + Math.cos(a) * Math.cos(e) * 1.25 * s, 0, 0, 0, 0.13 * s), 0xe0403a, 0.05);
      }
    }
  }
  const rockGeos = [];
  function rockGeo(i) {
    if (!rockGeos.length) for (let k = 0; k < 6; k++) rockGeos.push(G.jitterGeometry(k % 2 ? G.geo.dod() : G.geo.ico(0), 0.18, 900 + k));
    return rockGeos[i % 6];
  }
  function rock(b, x, y, z, r, rnd) {
    b.add(rockGeo((rnd() * 6) | 0), G.M(x, y + r * 0.3, z, rnd() * 0.5, rnd() * 6, rnd() * 0.5, r * (1 + rnd() * 0.4), r * (0.65 + rnd() * 0.3), r * (1 + rnd() * 0.3)), G.mix(0x8e8a82, 0x6d6a64, rnd()), 0.06);
    if (r > 1 && rnd() < 0.45) b.add(rockGeo(1), G.M(x, y + r * 0.75, z, 0, rnd() * 6, 0, r * 0.7, r * 0.22, r * 0.6), 0x6c9a3e, 0.06);
  }
  function flower(b, x, y, z, color, rnd) {
    const h = 0.3 + rnd() * 0.25;
    b.add(G.geo.cyl(1, 1, 3, true), G.M(x, y + h / 2, z, 0, rnd(), 0, 0.025, h, 0.025), 0x4c8a2c, 0.05);
    b.add(G.geo.oct(), G.M(x, y + h, z, 0, rnd() * 3, 0, 0.18, 0.07, 0.18), color, 0.08);
  }
  function tuft(b, x, y, z, rnd) {
    const c = G.mix(0x6aa83c, 0x9ccc58, rnd()).getHex();
    for (let k = 0; k < 3; k++) {
      const a = rnd() * Math.PI * 2, h = 0.35 + rnd() * 0.45;
      const ox = Math.cos(a) * 0.09, oz = -Math.sin(a) * 0.09;
      b.triC(V(x - ox, y - 0.05, z - oz), V(x + ox, y - 0.05, z + oz), V(x + Math.sin(a) * 0.18, y + h, z + Math.cos(a) * 0.18), c, 0.08);
    }
  }
  function mushroom(b, x, y, z, s, rnd) {
    const h = (0.35 + rnd() * 0.3) * s;
    b.add(G.geo.cyl(0.8, 1, 6), G.M(x, y + h / 2, z, 0, 0, 0, 0.09 * s, h, 0.09 * s), 0xf3ead6, 0.04);
    b.add(G.geo.cone(7), G.M(x, y + h + 0.08 * s, z, 0, rnd(), 0, 0.32 * s, 0.26 * s, 0.32 * s), 0xe0453a, 0.05);
    for (let k = 0; k < 3; k++) {
      const a = rnd() * Math.PI * 2;
      b.add(G.geo.oct(), G.M(x + Math.sin(a) * 0.16 * s, y + h + 0.1 * s, z + Math.cos(a) * 0.16 * s, 0, 0, 0, 0.05 * s), 0xffffff, 0.02);
    }
  }
  function log(b, x, y, z, s, rnd) {
    const a = rnd() * Math.PI, len = (4 + rnd() * 3) * s, r = (0.4 + rnd() * 0.2) * s;
    b.add(G.geo.cyl(1, 1, 7), G.M(x, y + r * 0.8, z, Math.PI / 2, a, 0, r, len, r), 0x6e5038, 0.06);
    b.add(G.geo.cyl(1, 1, 7), G.M(x + Math.sin(a) * len * 0.5, y + r * 0.8, z + Math.cos(a) * len * 0.5, Math.PI / 2, a, 0, r * 0.85, 0.04, r * 0.85), 0xc9a27a, 0.02);
    b.add(G.geo.ico(0), G.M(x, y + r * 1.6, z, 0, rnd(), 0, 0.5 * s, 0.25 * s, 0.6 * s), 0x5f9a3a, 0.08);
  }

  class SpatialGrid {
    constructor(cell) { this.cell = cell; this.map = new Map(); }
    key(i, j) { return i * 100003 + j; }
    add(x, z) {
      const k = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell));
      let a = this.map.get(k);
      if (!a) this.map.set(k, (a = []));
      a.push(x, z);
    }
    near(x, z, d) {
      const c = this.cell, i0 = Math.floor((x - d) / c), i1 = Math.floor((x + d) / c);
      const j0 = Math.floor((z - d) / c), j1 = Math.floor((z + d) / c);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const a = this.map.get(this.key(i, j));
        if (!a) continue;
        for (let k = 0; k < a.length; k += 2) if ((a[k] - x) * (a[k] - x) + (a[k + 1] - z) * (a[k + 1] - z) < d * d) return true;
      }
      return false;
    }
  }

  // point sprites with per-particle colour + alpha (sparkles, splashes, fireworks)
  let sparkTex = null;
  class Sparkles {
    constructor(scene, max, size, additive) {
      sparkTex = sparkTex || G.glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)');
      this.max = max;
      this.pos = new Float32Array(max * 3);
      this.col = new Float32Array(max * 4);
      this.base = new Float32Array(max * 3);
      this.vel = new Float32Array(max * 3);
      this.life = new Float32Array(max);
      this.maxLife = new Float32Array(max);
      this.grav = new Float32Array(max);
      for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -99999;
      const g = new THREE.BufferGeometry();
      this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
      this.colAttr = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', this.posAttr);
      g.setAttribute('color', this.colAttr);
      const mat = new THREE.PointsMaterial({
        size, map: sparkTex, vertexColors: true, transparent: true, depthWrite: false,
        blending: additive === false ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false,
      });
      this.points = new THREE.Points(g, mat);
      this.points.frustumCulled = false;
      this.points.renderOrder = 5;
      scene.add(this.points);
      this.next = 0;
      this.active = false;
    }
    emit(x, y, z, vx, vy, vz, color, life, grav) {
      const i = this.next, i3 = i * 3;
      this.next = (this.next + 1) % this.max;
      const c = G.mix(color, color, 0);
      this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
      this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
      this.base[i3] = c.r; this.base[i3 + 1] = c.g; this.base[i3 + 2] = c.b;
      this.col[i * 4] = c.r; this.col[i * 4 + 1] = c.g; this.col[i * 4 + 2] = c.b; this.col[i * 4 + 3] = 1;
      this.life[i] = this.maxLife[i] = life;
      this.grav[i] = grav;
      this.active = true;
    }
    burst(x, y, z, n, speed, colors, life, grav) {
      for (let k = 0; k < n; k++) {
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        const sp = speed * (0.55 + Math.random() * 0.45);
        this.emit(x, y, z, Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, colors[k % colors.length], life * (0.7 + Math.random() * 0.5), grav);
      }
    }
    update(dt) {
      if (!this.active) return;
      let any = false;
      const drag = Math.exp(-1.3 * dt);
      for (let i = 0; i < this.max; i++) {
        if (this.life[i] <= 0) continue;
        const i3 = i * 3;
        this.life[i] -= dt;
        if (this.life[i] <= 0) {
          this.pos[i3 + 1] = -99999;
          this.col[i * 4 + 3] = 0;
          continue;
        }
        any = true;
        this.vel[i3 + 1] -= this.grav[i] * dt;
        this.vel[i3] *= drag; this.vel[i3 + 1] *= drag; this.vel[i3 + 2] *= drag;
        this.pos[i3] += this.vel[i3] * dt;
        this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
        this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
        const k = this.life[i] / this.maxLife[i];
        this.col[i * 4 + 3] = Math.min(1, k * 1.6) * (0.75 + 0.25 * Math.sin(this.life[i] * 37 + i));
      }
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
      this.active = any;
    }
  }

  // dust clouds when the dino stomps (opaque low-poly puffs that grow and shrink)
  class Puffs {
    constructor(scene, n) {
      this.items = [];
      const mat = new THREE.MeshLambertMaterial({ color: 0xdccfa8 });
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(G.geo.ico(0), mat);
        m.visible = false;
        scene.add(m);
        this.items.push({ m, life: 0, max: 1, size: 1, v: new THREE.Vector3() });
      }
      this.next = 0;
    }
    emit(x, y, z, size, vx, vy, vz, life) {
      const it = this.items[this.next];
      this.next = (this.next + 1) % this.items.length;
      it.m.position.set(x, y, z);
      it.m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      it.v.set(vx, vy, vz);
      it.size = size;
      it.life = it.max = life;
      it.m.visible = true;
    }
    update(dt) {
      for (const it of this.items) {
        if (it.life <= 0) continue;
        it.life -= dt;
        if (it.life <= 0) { it.m.visible = false; continue; }
        const k = 1 - it.life / it.max;
        it.m.position.addScaledVector(it.v, dt);
        it.v.multiplyScalar(Math.exp(-2.5 * dt));
        it.m.scale.setScalar(Math.max(0.001, it.size * Math.sin(Math.min(1, k * 1.25) * Math.PI) * (0.6 + k)));
      }
    }
  }

  class Ripples {
    constructor(scene, n) {
      const geo = new THREE.RingGeometry(0.82, 1.0, 20);
      geo.rotateX(-Math.PI / 2);
      this.items = [];
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
        m.visible = false;
        scene.add(m);
        this.items.push({ m, life: 0, max: 1, size: 1 });
      }
      this.next = 0;
    }
    emit(x, y, z, size, life) {
      const it = this.items[this.next];
      this.next = (this.next + 1) % this.items.length;
      it.m.position.set(x, y, z);
      it.size = size;
      it.life = it.max = life || 1.6;
      it.m.visible = true;
    }
    update(dt) {
      for (const it of this.items) {
        if (it.life <= 0) continue;
        it.life -= dt;
        if (it.life <= 0) { it.m.visible = false; continue; }
        const k = 1 - it.life / it.max;
        it.m.scale.setScalar(it.size * (0.4 + k * 2.6));
        it.m.material.opacity = 0.55 * (1 - k);
      }
    }
  }

  // ---------- the world ----------
  class World {
    constructor(scene) {
      this.scene = scene;
      this.obstacles = []; // {x, z, r (body level), rh (head level), kind}
      this.buildTerrain();
      this.buildWater();
      this.buildIsland();
      this.buildRiver();
      this.buildSky();
      this.buildVegetation();
      this.buildVolcano();
      this.buildClouds();
      this.buildStars();
      this.buildBirds();
      this.sparkles = new Sparkles(scene, 700, 0.4);
      this.fireworks = new Sparkles(scene, 1200, 1.4, false);
      this.puffs = new Puffs(scene, 48);
      this.ripples = new Ripples(scene, 18);
    }

    heightAt(x, z) {
      const fx = (x + this.half) / this.cell, fz = (z + this.half) / this.cell;
      const i = Math.floor(fx), j = Math.floor(fz);
      if (i < 0 || j < 0 || i >= W.SEG || j >= W.SEG) return rawHeight(x, z);
      const u = fx - i, v = fz - j, N = this.N, hg = this.hgrid;
      const h00 = hg[j * N + i], h10 = hg[j * N + i + 1], h01 = hg[(j + 1) * N + i], h11 = hg[(j + 1) * N + i + 1];
      if (v >= u) return h00 + (h11 - h01) * u + (h01 - h00) * v;
      return h00 + (h10 - h00) * u + (h11 - h10) * v;
    }

    buildTerrain() {
      const S = W.SEG, N = S + 1, cell = W.SIZE / S, half = W.SIZE / 2;
      this.N = N; this.cell = cell; this.half = half;
      const hg = (this.hgrid = new Float32Array(N * N));
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hg[j * N + i] = rawHeight(-half + i * cell, -half + j * cell);
      const pos = new Float32Array(S * S * 18), col = new Float32Array(S * S * 18);
      const rnd = G.mulberry32(5);
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
      let k = 0;
      const put = (v, cc, jj) => {
        pos[k] = v.x; pos[k + 1] = v.y; pos[k + 2] = v.z;
        col[k] = cc.r * jj; col[k + 1] = cc.g * jj; col[k + 2] = cc.b * jj;
        k += 3;
      };
      const tri = (ax, az, ha, bx, bz, hb, cx, cz, hc) => {
        a.set(ax, ha, az); b.set(bx, hb, bz); c.set(cx, hc, cz);
        e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2).normalize();
        const cc = terrainColor((ax + bx + cx) / 3, (az + bz + cz) / 3, (ha + hb + hc) / 3, e1.y);
        const jj = 1 + (rnd() * 2 - 1) * 0.035;
        put(a, cc, jj); put(b, cc, jj); put(c, cc, jj);
      };
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const x0 = -half + i * cell, z0 = -half + j * cell, x1 = x0 + cell, z1 = z0 + cell;
        const h00 = hg[j * N + i], h10 = hg[j * N + i + 1], h01 = hg[(j + 1) * N + i], h11 = hg[(j + 1) * N + i + 1];
        tri(x0, z0, h00, x0, z1, h01, x1, z1, h11);
        tri(x0, z0, h00, x1, z1, h11, x1, z0, h10);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      this.terrain = new THREE.Mesh(geo, G.mat.vc);
      this.terrain.receiveShadow = true;
      this.scene.add(this.terrain);
    }

    buildWater() {
      const P = W.POND, size = P.r * 1.5;
      const geo = new THREE.PlaneGeometry(size, size, 26, 26);
      geo.rotateX(-Math.PI / 2);
      this.waterBase = Float32Array.from(geo.attributes.position.array);
      const mat = new THREE.MeshPhongMaterial({
        color: 0x3aa0d8, specular: 0x6f9fc0, shininess: 45, transparent: true, opacity: 0.82, flatShading: true,
      });
      this.water = new THREE.Mesh(geo, mat);
      this.water.position.set(P.x, W.WATER_Y, P.z);
      this.water.receiveShadow = true;
      this.scene.add(this.water);
    }
    updateWater(t) {
      const p = this.water.geometry.attributes.position, base = this.waterBase, arr = p.array;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        arr[i * 3 + 1] = Math.sin(x * 0.35 + t * 1.3) * 0.07 + Math.cos(z * 0.42 + t * 1.05) * 0.06 + Math.sin((x + z) * 0.2 + t * 0.7) * 0.04;
      }
      p.needsUpdate = true;
    }
    isWater(x, z) { return this.heightAt(x, z) < this.waterLevelAt(x, z) - 0.05; }
    // water surface at (x, z): pond, river or waterfall pool (-Infinity on dry land)
    waterLevelAt(x, z) { return waterLevel(x, z); }

    // ---------- "Treetop Falls Hideaway": the island in the mountains behind the start ----------
    buildIsland() {
      const M = G.MODELS && G.MODELS.treetopFalls;
      if (!M) return;
      const dec = (b64, T) => {
        const s = atob(b64), u = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
        return new T(u.buffer);
      };
      const q = dec(M.pos, Uint16Array), idx = dec(M.idx, Uint16Array), col = dec(M.col, Uint8Array);
      const nf = idx.length / 3, sc = [0, 1, 2].map((a) => (M.max[a] - M.min[a]) / 65535), v = new THREE.Vector3();
      // every corner once in world space; then the passages are smoothed (the pools' water stays exactly level)
      const nv = q.length / 3, vp = new Float32Array(nv * 3), fixed = new Uint8Array(nv);
      for (let i = 0; i < nv; i++) {
        islandToWorld(M.min[0] + q[i * 3] * sc[0], M.min[1] + q[i * 3 + 1] * sc[1], M.min[2] + q[i * 3 + 2] * sc[2], v);
        vp[i * 3] = v.x; vp[i * 3 + 1] = v.y; vp[i * 3 + 2] = v.z;
      }
      const isWater = (f) => col[f * 3 + 2] > 153 && col[f * 3 + 2] > col[f * 3] + 59;
      for (let f = 0; f < nf; f++) if (isWater(f)) for (let k = 0; k < 3; k++) fixed[idx[f * 3 + k]] = 1;
      const shape = G.IslandParts ? G.IslandParts.shaper(ISL.B) : null;
      this.isleShape = shape;
      if (shape) for (let i = 0; i < nv; i++) if (!fixed[i]) vp[i * 3 + 1] = shape.y(vp[i * 3], vp[i * 3 + 1], vp[i * 3 + 2]);
      let pos = new Float32Array(nf * 9), cols = new Float32Array(nf * 9), n = 0;
      const keep = G.IslandParts ? G.IslandParts.keep(ISL.B) : null; // a few faces have to go (railings at the bridges, ...)
      const trail = new THREE.Color(0xd9c59a), rnd = G.mulberry32(77);
      for (let f = 0; f < nf; f++) {
        let cx = 0, cy = 0, cz = 0;
        for (let k = 0; k < 3; k++) {
          const i = idx[f * 3 + k] * 3, o = (n * 3 + k) * 3;
          pos[o] = vp[i]; pos[o + 1] = vp[i + 1]; pos[o + 2] = vp[i + 2];
          cx += vp[i] / 3; cy += vp[i + 1] / 3; cz += vp[i + 2] / 3;
        }
        let r = col[f * 3] / 255, g = col[f * 3 + 1] / 255, b = col[f * 3 + 2] / 255;
        const j = 0.94 + rnd() * 0.12;
        if (shape && !isWater(f) && shape.paint(cx, cy, cz)) { r = trail.r * j; g = trail.g * j; b = trail.b * j; } // the sandy trail
        for (let k = 0; k < 3; k++) { const o = (n * 3 + k) * 3; cols[o] = r; cols[o + 1] = g; cols[o + 2] = b; }
        if (!keep || keep(cx, cy, cz, col[f * 3] / 255, col[f * 3 + 1] / 255, col[f * 3 + 2] / 255)) n++;
      }
      pos = pos.slice(0, n * 9);
      cols = cols.slice(0, n * 9);
      this.islandPos = pos;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.computeVertexNormals(); // non-indexed -> flat low-poly facets
      geo.computeBoundingSphere();
      this.island = new THREE.Mesh(geo, G.mat.vc);
      this.island.castShadow = true;
      this.island.receiveShadow = true;
      this.scene.add(this.island);
      // the dino can't push its head into the rock (its body never gets that far: BOUND_R)
      for (let x = ISL.x0 + 5; x < ISL.x1 - 2; x += 10) this.obstacles.push({ x, z: ISL.z0 + 9.2, r: 9, rh: 9, kind: 'island' });
      this.islandParts = []; // stairs, spiral staircase, cascade rocks ...: you walk on them / bump into them like on the island
      this.islandBase = ISL.B;
      this.isle = G.IslandParts ? G.IslandParts.build(this, ISL.B) : null;
      this.fallsFoot = this.isle ? this.isle.cascade.foot.clone() : new THREE.Vector3(W.RIVER[0][0], RIV.pool, W.RIVER[0][1]);
    }
    // the grid the kid walks on over the island (built the first time it is needed)
    islandWalk() {
      if (this.walk || !this.island) return this.walk || null;
      // the grid covers the island and everything added to it (the stairs reach out into the meadow)
      const b = new THREE.Box3(new THREE.Vector3(ISL.x0, 0, ISL.z0), new THREE.Vector3(ISL.x1, 0, ISL.z1));
      for (const part of this.islandParts) b.union(new THREE.Box3().setFromObject(part));
      // the ground: in deep water the height you swim at (1 m below the surface, like the kid in player.js), not the bed
      const m = 4, w = new G.IslandWalk(b.min.x - m, b.min.z - m, b.max.x + m, b.max.z + m, (x, z) => Math.max(this.heightAt(x, z), this.waterLevelAt(x, z) - 1));
      const g = this.island.geometry, c = g.attributes.color.array;
      w.add(g.attributes.position.array, (t) => c[t * 9 + 2] > 0.6 && c[t * 9 + 2] > c[t * 9] + 0.23); // the garden pools
      for (const part of this.islandParts) {
        const p = part.geometry.attributes.position.array;
        part.updateMatrixWorld(true);
        const e = part.matrixWorld.elements, out = new Float32Array(p.length);
        for (let i = 0; i < p.length; i += 3) {
          out[i] = e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12];
          out[i + 1] = e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13];
          out[i + 2] = e[2] * p[i] + e[6] * p[i + 1] + e[10] * p[i + 2] + e[14];
        }
        w.add(out, null, !!part.userData.solid, true);
      }
      if (this.isleShape) w.corridor = this.isleShape.walk; // on the passages you walk on their smooth surface
      w.finish();
      // you can always walk back down to the meadow: no ledges you could drop onto but never leave again
      const st = this.isle && this.isle.stairs;
      if (st) w.noTraps(st.x, st.z0 - 1.5, this.heightAt(st.x, st.z0 - 1.5));
      return (this.walk = w);
    }
    // tests: show which floors of the island the kid can reach from (sx, sz) (green) and which not (red).
    // up: start on the highest floor up to that many metres above the ground there (e.g. in the garden)
    debugWalk(sx, sz, up) {
      const w = this.islandWalk();
      if (!w) return null;
      if (this.walkPts) this.scene.remove(this.walkPts);
      const sy = up ? w.floor(sx, sz, this.heightAt(sx, sz) + up) : this.heightAt(sx, sz), seen = w.reach(sx, sz, sy), got = new Set(seen.keys());
      const pos = [], col = [], stat = { reached: 0, missed: 0, top: 0 };
      for (let c = 0; c < w.fl.length; c++) {
        const f = w.fl[c];
        if (!f) continue;
        const i = c % w.nx, j = (c / w.nx) | 0, x = w.x0 + (i + 0.5) * G.IslandWalk.CELL, z = w.z0 + (j + 0.5) * G.IslandWalk.CELL;
        for (let k = 0; k < f.length; k += 3) {
          if (f[k] < Math.max(this.heightAt(x, z), this.waterLevelAt(x, z) - 1) + 0.3) continue;
          const ok = got.has(c * 4096 + Math.round(f[k] * 20));
          pos.push(x, f[k] + 0.12, z);
          col.push(ok ? 0.1 : 1, ok ? 0.9 : 0.15, ok ? 0.2 : 0.1);
          stat[ok ? 'reached' : 'missed']++;
          if (ok) stat.top = Math.max(stat.top, f[k] - ISL.B);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      this.walkPts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, depthTest: true }));
      this.scene.add(this.walkPts);
      stat.base = ISL.B;
      return stat;
    }
    nearIsland(x, z, m) { return islandDist(x, z) < (m === undefined ? 10 : m); }
    // the bay the island stands in: its footprint and the strip of meadow in front of it (beyond the valley's edge)
    inBay(x, z) { return x > ISL.x0 - 0.5 && x < ISL.x1 + 0.5 && z > ISL.z0 - 8 && z < ISL.z1; }
    // heights of all of the island's surfaces right above/below (x, z) (to put things onto it)
    islandHits(x, z) {
      const p = this.islandPos, out = [];
      if (!p) return out;
      for (let o = 0; o < p.length; o += 9) {
        const ax = p[o], az = p[o + 2], bx = p[o + 3], bz = p[o + 5], cx = p[o + 6], cz = p[o + 8];
        if ((x < ax && x < bx && x < cx) || (x > ax && x > bx && x > cx) || (z < az && z < bz && z < cz) || (z > az && z > bz && z > cz)) continue;
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(d) < 1e-9) continue;
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
        if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
        out.push(u * p[o + 1] + w * p[o + 4] + (1 - u - w) * p[o + 7]);
      }
      return out.sort((a, b) => a - b);
    }
    // the island's highest surface at or below height y at (x, z) (NaN: none)
    islandBelow(x, z, y) {
      let h = NaN;
      for (const v of this.islandHits(x, z)) if (v <= y) h = v;
      return h;
    }
    // loudness of rushing water at a listener position (waterfall loud, river soft)
    waterLoudness(x, z) {
      let v = 0;
      if (this.fallsFoot) v = Math.pow(1 - G.clamp(Math.hypot(x - this.fallsFoot.x, z - this.fallsFoot.z) / 120, 0, 1), 2);
      const q = riverQuery(x, z);
      if (q && !q.end) v = Math.max(v, 0.28 * (1 - G.clamp((q.d - rv(RIV.hw, q.i)) / 30, 0, 1)));
      return v;
    }

    // ---------- the river's water surface: a ribbon from the pool to the pond ----------
    buildRiver() {
      const P = W.POND, X = RIV.x, Z = RIV.z;
      let n = 0;
      while (n < RIV.n && Math.hypot(X[n] - P.x, Z[n] - P.z) > P.r * 0.61) n++; // the pond's own water takes over
      n = Math.min(RIV.n, n + 1);
      const C = 5, pos = new Float32Array(n * C * 3), index = [];
      this.riverRows = n;
      this.riverS = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(RIV.n - 1, i + 1);
        let tx = X[b] - X[a], tz = Z[b] - Z[a];
        const tl = Math.hypot(tx, tz);
        tx /= tl; tz /= tl;
        const half = RIV.hw[i] + 2.2;
        for (let c = 0; c < C; c++) {
          const o = (c / (C - 1) * 2 - 1) * half, k = (i * C + c) * 3;
          pos[k] = X[i] - tz * o; pos[k + 1] = RIV.surf[i] + 0.03; pos[k + 2] = Z[i] + tx * o;
        }
        this.riverS[i] = RIV.s[i];
        if (i < n - 1) for (let c = 0; c < C - 1; c++) {
          const p0 = i * C + c, p1 = p0 + 1, p2 = p0 + C, p3 = p2 + 1;
          index.push(p0, p1, p2, p1, p3, p2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * C * 3), 3).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(index);
      geo.computeBoundingSphere();
      this.riverBase = Float32Array.from(pos);
      this.river = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({
        vertexColors: true, specular: 0x6f9fc0, shininess: 45, transparent: true, opacity: 0.82, flatShading: true,
      }));
      this.river.receiveShadow = true;
      this.scene.add(this.river);
    }
    updateRiver(t) {
      if (!this.river) return;
      const g = this.river.geometry, p = g.attributes.position.array, col = g.attributes.color.array, base = this.riverBase, C = 5;
      for (let i = 0; i < this.riverRows; i++) {
        const s = this.riverS[i], pool = s < 18 ? 1 - s / 18 : 0;
        for (let c = 0; c < C; c++) {
          const k = (i * C + c) * 3;
          p[k + 1] = base[k + 1] + Math.sin(s * 0.45 - t * 2.4 + c * 1.7) * 0.05 + Math.cos(s * 0.21 + t * 1.3 + c) * 0.04 + pool * Math.sin(t * 6 + c * 2 + s) * 0.08;
          const f = Math.sin(s * 0.35 - t * 2.1 + c * 2.4 + Math.sin(s * 0.11) * 2); // foam streaks drifting downstream
          const w = Math.min(1, G.smoothstep(0.72, 1, f) * 0.45 + pool * (0.35 + 0.25 * Math.sin(t * 3 + c + s)));
          col[k] = 0.23 + 0.62 * w; col[k + 1] = 0.63 + 0.3 * w; col[k + 2] = 0.85 + 0.15 * w;
        }
      }
      g.attributes.position.needsUpdate = true;
      g.attributes.color.needsUpdate = true;
    }

    buildSky() {
      const geo = new THREE.SphereGeometry(1000, 32, 16);
      const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
      const top = new THREE.Color(0x3d8bd6), mid = new THREE.Color(0x8ec6ee), hor = new THREE.Color(W.FOG), c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) / 1000;
        if (y > 0.22) c.copy(mid).lerp(top, G.smoothstep(0.22, 0.9, y));
        else c.copy(hor).lerp(mid, G.smoothstep(0.02, 0.22, y));
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      this.sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
      this.sky.renderOrder = -10;
      this.scene.add(this.sky);
      const sunTex = G.glowTexture('rgba(255,255,245,1)', 'rgba(255,240,190,0.45)');
      this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
      this.sun.scale.setScalar(240);
      this.sun.renderOrder = -9;
      this.scene.add(this.sun);
    }

    buildVegetation() {
      const rnd = G.mulberry32(2024);
      const big = new G.Builder(11);
      const small = new G.Builder(12);
      const grid = new SpatialGrid(16);
      const S = W.START, NH = W.NPC_HOME;
      const freeOf = (x, z, starClear, startClear) => {
        if (Math.hypot(x - S.x, z - S.z) < startClear) return false;
        for (const s of W.STARS) if (Math.hypot(x - s[0], z - s[1]) < starClear) return false;
        return true;
      };
      const dry = (x, z, margin) => this.heightAt(x, z) > Math.max(W.WATER_Y, waterLevel(x, z)) + margin && oldIslandDist(x, z) > 1.5;
      // the hill band's stage stays clear (and for trees also the view of the jam camera, south of it), and so does the
      // island (it was turned after the forest was planted). Things there are still "placed" (same random numbers as
      // always, so the rest of the valley stays exactly as it was), then cut out of the builder again.
      const onStage = (x, z, trees) => {
        const bx = x - W.BAND.x, bz = z - W.BAND.z;
        return Math.hypot(bx, bz) < W.BAND.r + (trees ? 3 : 0) || (trees && bz > 0 && bz < 28 && Math.abs(bx) < 9);
      };
      const offStage = (b, n0, x, z, trees, near) => {
        if (!onStage(x, z, trees) && islandDist(x, z) > (near || (trees ? 3 : 1.5))) return false;
        b.pos.length = n0;
        b.col.length = n0;
        return true;
      };
      const forest = (x, z) => G.fbm(noiseC, x * 0.012 + 40, z * 0.012 - 13, 2);
      const disc = (R) => {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * R;
        return [Math.cos(a) * r, Math.sin(a) * r];
      };
      // keep wide tree-free corridors along a tour through all stars, so every star can be reached
      const tour = [[S.x, S.z]].concat(W.TOUR.map((i) => W.STARS[i]));
      const corridor = (x, z) => {
        let best = 1e9;
        for (let i = 0; i < tour.length - 1; i++) {
          const a = tour[i], b = tour[i + 1], abx = b[0] - a[0], abz = b[1] - a[1];
          const t = G.clamp(((x - a[0]) * abx + (z - a[1]) * abz) / (abx * abx + abz * abz), 0, 1);
          best = Math.min(best, Math.hypot(x - a[0] - abx * t, z - a[1] - abz * t));
        }
        return best;
      };
      this.trees = [];

      // big trees inside the valley (they block the dino)
      for (let n = 0; n < 2600; n++) {
        const [x, z] = disc(140);
        const f = forest(x, z);
        if (rnd() > (f > 0.08 ? 0.6 : 0.07)) continue;
        if (!dry(x, z, 0.9) || !freeOf(x, z, 12, 26) || corridor(x, z) < 9 || riverEdgeDist(x, z) < 7) continue;
        if (Math.hypot(x - NH.x, z - NH.z) < NH.r * 0.75 || Math.hypot(x - W.POND.x, z - W.POND.z) < W.POND.r + 8) continue;
        if (grid.near(x, z, f > 0.08 ? 10.5 : 13)) continue;
        const y = this.heightAt(x, z) - 0.2;
        const s = 0.85 + rnd() * 0.35;
        const type = noiseA(x * 0.02 + 99, z * 0.02);
        const n0 = big.pos.length;
        let ob;
        if (type > 0.1) {
          const H = araucaria(big, x, y, z, s, rnd);
          ob = { x, z, y, h: H + 1, r: 0.8 * s, rh: H > 13 ? 4.4 * s : 0, kind: 'tree' };
        } else if (type < -0.2) {
          const H = conifer(big, x, y, z, s, rnd);
          ob = { x, z, y, h: H, r: 1.7 * s, rh: H > 12.5 ? 1.2 : 0, kind: 'tree' };
        } else {
          const H = roundTree(big, x, y, z, s, rnd);
          ob = { x, z, y, h: H + 1, r: 1.9 * s, rh: 0, kind: 'tree' };
        }
        if (!offStage(big, n0, x, z, true)) this.obstacles.push(ob);
        grid.add(x, z);
      }
      // conifers on the mountain slopes (scenery only)
      for (let n = 0; n < 700; n++) {
        const a = rnd() * Math.PI * 2, r = 152 + rnd() * 75;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const h = this.heightAt(x, z);
        if (h > 52 || grid.near(x, z, 9) || oldIslandDist(x, z) < 12 || riverEdgeDist(x, z) < 8) continue;
        const n0 = big.pos.length;
        conifer(big, x, h - 0.3, z, 0.9 + rnd() * 0.5, rnd);
        offStage(big, n0, x, z, false, 12);
        grid.add(x, z);
      }
      // boulders (block the dino)
      let stageRocks = 0; // counted like placed ones, so everything after them stays where it was
      for (let n = 0; n < 400 && this.obstacles.filter((o) => o.kind === 'rock').length + stageRocks < 30; n++) {
        const [x, z] = disc(138);
        const west = x < -40 && z > 10;
        if (!west && rnd() > 0.35) continue;
        if (!dry(x, z, 0.3) || !freeOf(x, z, 12, 26) || corridor(x, z) < 9 || grid.near(x, z, 8) || riverEdgeDist(x, z) < 5) continue;
        const r = 1.5 + rnd() * 1.8;
        const n0 = big.pos.length;
        rock(big, x, this.heightAt(x, z), z, r, rnd);
        if (offStage(big, n0, x, z, true)) stageRocks++;
        else this.obstacles.push({ x, z, r: r * 1.15, rh: 0, kind: 'rock' });
        grid.add(x, z);
      }
      // ferns & cycads, bushes, small rocks, logs, mushrooms (the dino just walks through them)
      for (let n = 0; n < 260; n++) {
        const [x, z] = disc(142);
        if (!dry(x, z, 0.4) || !freeOf(x, z, 5, 12) || grid.near(x, z, 3)) continue;
        if (forest(x, z) < -0.1 && rnd() < 0.6) continue;
        const n0 = small.pos.length;
        cycad(small, x, this.heightAt(x, z) - 0.1, z, 0.8 + rnd() * 0.6, rnd);
        offStage(small, n0, x, z);
      }
      for (let n = 0; n < 260; n++) {
        const [x, z] = disc(145);
        if (!dry(x, z, 0.3) || !freeOf(x, z, 5, 10) || grid.near(x, z, 2.5)) continue;
        const n0 = small.pos.length;
        bush(small, x, this.heightAt(x, z) - 0.15, z, 0.7 + rnd() * 0.7, rnd);
        offStage(small, n0, x, z);
      }
      for (let n = 0; n < 160; n++) {
        const [x, z] = disc(145);
        if (!dry(x, z, 0.1) || !freeOf(x, z, 4, 8)) continue;
        const n0 = small.pos.length;
        rock(small, x, this.heightAt(x, z) - 0.1, z, 0.25 + rnd() * 0.6, rnd);
        offStage(small, n0, x, z);
      }
      for (let n = 0; n < 30; n++) {
        const [x, z] = disc(135);
        if (forest(x, z) < 0 || !dry(x, z, 0.5) || !freeOf(x, z, 8, 20) || grid.near(x, z, 4)) continue;
        const n0 = small.pos.length;
        log(small, x, this.heightAt(x, z) - 0.15, z, 0.9 + rnd() * 0.3, rnd);
        offStage(small, n0, x, z);
      }
      for (let n = 0; n < 120; n++) {
        const [x, z] = disc(140);
        if (forest(x, z) < 0.05 || !dry(x, z, 0.4) || !freeOf(x, z, 3, 8)) continue;
        const k = 2 + ((rnd() * 3) | 0), n0 = small.pos.length;
        for (let i = 0; i < k; i++) {
          const mx = x + (rnd() - 0.5) * 1.6, mz = z + (rnd() - 0.5) * 1.6;
          mushroom(small, mx, this.heightAt(mx, mz) - 0.03, mz, 0.7 + rnd() * 0.8, rnd);
        }
        offStage(small, n0, x, z);
      }
      // flower patches
      const flowerCols = [0xffd93b, 0xff7eb6, 0xffffff, 0xb07cff, 0xff8a3d, 0xff5a5a, 0x7fd0ff];
      for (let p = 0; p < 34; p++) {
        const [cx, cz] = disc(138);
        if (!dry(cx, cz, 0.6)) continue;
        const c1 = flowerCols[(rnd() * flowerCols.length) | 0], c2 = flowerCols[(rnd() * flowerCols.length) | 0];
        for (let i = 0; i < 20; i++) {
          const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 6;
          const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
          if (!dry(x, z, 0.4)) continue;
          const n0 = small.pos.length;
          flower(small, x, this.heightAt(x, z) - 0.05, z, rnd() < 0.7 ? c1 : c2, rnd);
          if (islandDist(x, z) < 1.5) small.pos.length = small.col.length = n0;
        }
      }
      // grass tufts
      for (let n = 0; n < 2400; n++) {
        const [x, z] = disc(150);
        if (!dry(x, z, 0.35)) continue;
        const n0 = small.pos.length;
        tuft(small, x, this.heightAt(x, z), z, rnd);
        if (islandDist(x, z) < 1.5) small.pos.length = small.col.length = n0;
      }
      // reeds around the pond, lily pads on it
      const P = W.POND;
      for (let n = 0; n < 900; n++) {
        const a = rnd() * Math.PI * 2, r = P.r * (0.3 + rnd() * 0.45);
        const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        const h = this.heightAt(x, z);
        if (h < W.WATER_Y - 0.5 || h > W.WATER_Y + 0.5 || rnd() > 0.25) continue;
        for (let i = 0; i < 3; i++) {
          const rx = x + (rnd() - 0.5) * 0.8, rz = z + (rnd() - 0.5) * 0.8, rh = 1.2 + rnd() * 1.0;
          small.add(G.geo.cone(4), G.M(rx, h + rh / 2, rz, (rnd() - 0.5) * 0.2, 0, (rnd() - 0.5) * 0.2, 0.06, rh, 0.06), 0x5c9440, 0.08);
          if (rnd() < 0.6) small.add(G.geo.cyl(1, 1, 5), G.M(rx, h + rh * 0.75, rz, 0, 0, 0, 0.07, 0.35, 0.07), 0x7a4e2a, 0.05);
        }
      }
      let pads = 0;
      for (let n = 0; n < 300 && pads < 18; n++) {
        const a = rnd() * Math.PI * 2, r = P.r * rnd() * 0.55;
        const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
        if (this.heightAt(x, z) > W.WATER_Y - 1.0) continue;
        const pr = 0.7 + rnd() * 0.6;
        small.add(G.geo.cyl(1, 1, 7), G.M(x, W.WATER_Y + 0.1, z, 0, rnd() * 6, 0, pr, 0.05, pr), 0x4f9a3a, 0.08);
        if (rnd() < 0.4) small.add(G.geo.oct(), G.M(x + 0.2, W.WATER_Y + 0.25, z, 0, 0, 0, 0.22, 0.15, 0.22), 0xff9ccf, 0.05);
        pads++;
      }
      // reeds along the river banks
      for (let i = 0; i < RIV.n - 1; i++) {
        if (RIV.s[i] < 14 || rnd() > 0.6) continue;
        const tx = RIV.x[i + 1] - RIV.x[i], tz = RIV.z[i + 1] - RIV.z[i], tl = Math.hypot(tx, tz);
        for (const side of [-1, 1]) {
          if (rnd() > 0.5) continue;
          const o = side * (RIV.hw[i] + rnd() * 2.2 - 0.6);
          const x = RIV.x[i] - (tz / tl) * o, z = RIV.z[i] + (tx / tl) * o, h = this.heightAt(x, z);
          if (h < RIV.surf[i] - 0.45 || h > RIV.surf[i] + 0.6) continue;
          for (let k = 0; k < 3; k++) {
            const rx = x + (rnd() - 0.5) * 0.8, rz = z + (rnd() - 0.5) * 0.8, rh = 1.2 + rnd() * 1.0;
            small.add(G.geo.cone(4), G.M(rx, h + rh / 2, rz, (rnd() - 0.5) * 0.2, 0, (rnd() - 0.5) * 0.2, 0.06, rh, 0.06), 0x5c9440, 0.08);
            if (rnd() < 0.6) small.add(G.geo.cyl(1, 1, 5), G.M(rx, h + rh * 0.75, rz, 0, 0, 0, 0.07, 0.35, 0.07), 0x7a4e2a, 0.05);
          }
        }
      }

      const bigMesh = big.mesh(G.mat.vc, true, true);
      this.scene.add(bigMesh);
      const smallMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      const smallMesh = small.mesh(smallMat, false, true);
      this.scene.add(smallMesh);
    }

    buildVolcano() {
      const Vc = W.VOLCANO;
      const b = new G.Builder(77);
      const cone = G.jitterGeometry(new THREE.CylinderGeometry(24, 170, 150, 12, 4, true), 6, 99);
      b.add(cone, G.M(Vc.x, Vc.top - 75, Vc.z), (x, y) => (y > Vc.top - 25 ? G.mix(0x5a4842, 0x463632, 0.5) : G.mix(0x7a6a5c, 0x8d7f70, G.smoothstep(-10, 100, y))), 0.06);
      b.add(new THREE.CylinderGeometry(22, 22, 2, 12), G.M(Vc.x, Vc.top - 3, Vc.z), 0x3a2c28, 0.05);
      const m = b.mesh(G.mat.vc, false, false);
      this.scene.add(m);
      const lava = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 1, 12), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
      lava.position.set(Vc.x, Vc.top - 1.2, Vc.z);
      this.scene.add(lava);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: G.glowTexture('rgba(255,170,80,1)', 'rgba(255,110,40,0.35)'), transparent: true, opacity: 0.55,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }));
      glow.position.set(Vc.x, Vc.top + 6, Vc.z);
      glow.scale.set(110, 60, 1);
      this.scene.add(glow);
      this.volcanoGlow = glow;
      const smokeGeo = G.jitterGeometry(G.geo.ico(1), 0.15, 5);
      smokeGeo.computeVertexNormals();
      this.smoke = [];
      for (let i = 0; i < 12; i++) {
        const mm = new THREE.Mesh(smokeGeo, new THREE.MeshLambertMaterial({ color: 0x9a948d, transparent: true, opacity: 0.5, depthWrite: false }));
        mm.userData.u = i / 12;
        mm.userData.o = Math.random() * 6;
        this.scene.add(mm);
        this.smoke.push(mm);
      }
    }

    buildClouds() {
      const rnd = G.mulberry32(31);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x666666 });
      this.clouds = [];
      for (let i = 0; i < 16; i++) {
        const b = new G.Builder(500 + i);
        const n = 4 + ((rnd() * 4) | 0);
        for (let k = 0; k < n; k++) {
          const r = 6 + rnd() * 7;
          b.add(G.geo.ico(1), G.M((k - n / 2) * 7 + rnd() * 4, rnd() * 4, rnd() * 8 - 4, rnd(), rnd(), 0, r, r * 0.65, r),
            (x, y) => G.mix(0xd9e3ec, 0xffffff, G.smoothstep(-3, 4, y)), 0.03);
        }
        const m = new THREE.Mesh(b.build(), mat);
        m.position.set(rnd() * 900 - 450, 85 + rnd() * 50, rnd() * 900 - 450);
        m.rotation.y = rnd() * Math.PI;
        m.userData.speed = 1.5 + rnd() * 2.5;
        this.scene.add(m);
        this.clouds.push(m);
      }
    }

    buildStars() {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.52 : 1.25;
        if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 1 });
      geo.center();
      const mat = new THREE.MeshLambertMaterial({ color: 0xffd23a, emissive: 0x9a6400 });
      const haloTex = G.glowTexture('rgba(255,250,215,1)', 'rgba(255,215,90,0.45)');
      const beamGeo = new THREE.CylinderGeometry(0.55, 0.55, 140, 10, 4, true);
      const bp = beamGeo.attributes.position, bc = new Float32Array(bp.count * 3);
      for (let i = 0; i < bp.count; i++) {
        const k = Math.pow(1 - (bp.getY(i) + 70) / 140, 1.6); // bright at the ground, fading out upwards
        bc[i * 3] = k; bc[i * 3 + 1] = k * 0.85; bc[i * 3 + 2] = k * 0.45;
      }
      beamGeo.setAttribute('color', new THREE.BufferAttribute(bc, 3));
      this.stars = W.STARS.map((p, i) => {
        const x = p[0], z = p[1];
        const ground = this.heightAt(x, z);
        const y = ground + 11.6; // hovers at terrace height when the dino stands below it
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        g.add(m);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffe27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        halo.scale.setScalar(6.5);
        g.add(halo);
        const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
          color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
        }));
        beam.position.y = ground - y + 70;
        g.add(beam);
        this.scene.add(g);
        return { x, z, y, group: g, mesh: m, halo, beam, collected: false, anim: 1, phase: i * 0.7 };
      });
    }
    resetStars() {
      for (const s of this.stars) {
        s.collected = false;
        s.anim = 1;
        s.group.visible = true;
        s.group.scale.setScalar(1);
      }
    }
    collectStar(s) {
      s.collected = true;
      s.anim = 0;
      const p = s.group.position;
      this.sparkles.burst(p.x, p.y, p.z, 70, 9, [0xffe066, 0xffffff, 0xffb02e], 1.3, 3);
    }
    updateStars(dt, t, camPos) {
      for (const s of this.stars) {
        if (!s.group.visible) continue;
        if (!s.collected) {
          s.mesh.rotation.y += dt * 1.6;
          s.group.position.y = s.y + Math.sin(t * 1.8 + s.phase) * 0.35;
          const d = Math.hypot(camPos.x - s.x, camPos.z - s.z);
          s.beam.material.opacity = 0.35 * G.smoothstep(14, 55, d);
          s.halo.material.opacity = 0.75 + 0.25 * Math.sin(t * 4 + s.phase);
        } else {
          s.anim = Math.min(1, s.anim + dt / 0.9);
          const k = s.anim;
          s.mesh.rotation.y += dt * 14;
          s.group.position.y = s.y + k * k * 9;
          s.group.scale.setScalar(Math.max(0.001, (1 + Math.sin(k * Math.PI) * 0.9) * (1 - k)));
          s.beam.material.opacity *= Math.exp(-6 * dt);
          if (k >= 1) s.group.visible = false;
        }
      }
    }

    buildBirds() {
      const rnd = G.mulberry32(77);
      const wingMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      const wb = new G.Builder(5);
      const A = V(0, 0, 0.55), B = V(0, 0, -0.75), C = V(1.7, 0.12, 0.35), D = V(3.7, 0, -0.2), E = V(1.5, 0, -0.9);
      wb.triC(A, C, B, 0xc8703e); wb.triC(C, E, B, 0xb5653a); wb.triC(C, D, E, 0xa85c35);
      const wingGeo = wb.build();
      this.birds = [];
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group();
        const b = new G.Builder(300 + i);
        b.add(G.geo.cone(5), G.M(0, 0, 0.3, Math.PI / 2, 0, 0, 0.32, 2.2, 0.32), 0xd98b4a);
        b.add(G.geo.cone(5), G.M(0, 0.05, -1.1, -Math.PI / 2, 0, 0, 0.22, 1.3, 0.22), 0xc07a3e);
        b.add(G.geo.cone(4), G.M(0, 0.12, 1.9, Math.PI / 2, 0, 0, 0.13, 1.1, 0.13), 0xf0c060);
        b.add(G.geo.cone(3), G.M(0, 0.45, 1.0, -1.05, 0, 0, 0.05, 1.0, 0.2), 0xe0453a);
        g.add(b.mesh(G.mat.vc, false, false));
        const wl = new THREE.Group(), wr = new THREE.Group();
        wl.add(new THREE.Mesh(wingGeo, wingMat));
        const mr = new THREE.Mesh(wingGeo, wingMat);
        mr.scale.x = -1;
        wr.add(mr);
        wl.position.set(0.15, 0.05, 0.4);
        wr.position.set(-0.15, 0.05, 0.4);
        g.add(wl, wr);
        g.scale.setScalar(1.3);
        this.scene.add(g);
        this.birds.push({ g, wl, wr, cx: rnd() * 200 - 100, cz: rnd() * 200 - 100, R: 35 + rnd() * 55, y: 42 + rnd() * 26,
          w: (0.12 + rnd() * 0.08) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 6.28, flap: 1 });
      }
    }
    // birdVis (set by the day/night cycle): 1 = flying around, 0 = flown away for the night
    updateBirds(dt, t) {
      const vis = this.birdVis === undefined ? 1 : this.birdVis;
      for (const b of this.birds) {
        b.g.visible = vis > 0.01;
        if (!b.g.visible) continue;
        const a = b.ph + t * b.w;
        b.g.position.set(b.cx + Math.cos(a) * b.R, b.y + Math.sin(t * 0.5 + b.ph) * 4 + (1 - vis) * 90, b.cz + Math.sin(a) * b.R);
        b.g.scale.setScalar(1.3 * vis);
        const dx = -Math.sin(a) * b.w, dz = Math.cos(a) * b.w;
        b.g.rotation.set(0, Math.atan2(dx, dz), Math.sign(b.w) * 0.35, 'YXZ');
        b.flap = G.damp(b.flap, Math.sin(t * 0.6 + b.ph) > -0.3 ? 1 : 0, 2, dt);
        const f = Math.sin(t * 7 + b.ph) * 0.6 * b.flap + 0.1;
        b.wl.rotation.z = f;
        b.wr.rotation.z = -f;
      }
    }

    // top-down picture for the minimap (north = up)
    makeMapCanvas(range, size) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(size, size);
      for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
        const x = ((px + 0.5) / size * 2 - 1) * range, z = ((py + 0.5) / size * 2 - 1) * range;
        const h = this.heightAt(x, z), r = Math.hypot(x, z), lvl = Math.max(W.WATER_Y, waterLevel(x, z));
        let rr, gg, bb;
        if (h < lvl) { rr = 64; gg = 158; bb = 214; }
        else if (h < lvl + 0.5) { rr = 226; gg = 208; bb = 150; }
        else {
          const k = G.clamp(h / 14, 0, 1);
          rr = 112 + k * 40; gg = 176 + k * 20; bb = 74 + k * 20;
        }
        if (r > W.BOUND_R) { const m = G.smoothstep(W.BOUND_R, W.BOUND_R + 25, r); rr = G.lerp(rr, 138, m); gg = G.lerp(gg, 128, m); bb = G.lerp(bb, 116, m); }
        const o = (py * size + px) * 4;
        img.data[o] = rr; img.data[o + 1] = gg; img.data[o + 2] = bb; img.data[o + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const toPx = (v) => (v / range * 0.5 + 0.5) * size;
      if (ISL.ok) { // the island: rock with the big tree on it
        ctx.fillStyle = 'rgba(118,106,94,0.95)';
        ctx.fillRect(toPx(ISL.x0), toPx(ISL.z0), toPx(ISL.x1) - toPx(ISL.x0), toPx(ISL.z1) - toPx(ISL.z0));
        const tree = islandToWorld(0.06, 0, -0.4, new THREE.Vector3());
        ctx.fillStyle = 'rgba(70,140,55,0.95)';
        ctx.beginPath();
        ctx.arc(toPx(tree.x), toPx(tree.z), 15 / range * size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const o of this.obstacles) {
        if (o.kind === 'island' || o.kind === 'band') continue;
        ctx.fillStyle = o.kind === 'tree' ? 'rgba(38,92,40,0.85)' : 'rgba(110,105,98,0.9)';
        ctx.beginPath();
        ctx.arc(toPx(o.x), toPx(o.z), Math.max(1.6, (o.kind === 'tree' ? 2.4 : o.r) / range * size * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, W.BOUND_R / range * size * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      return c;
    }

    update(dt, t, camPos) {
      this.updateWater(t);
      this.updateRiver(t);
      if (G.IslandParts) G.IslandParts.update(this, this.isle, dt, t, camPos);
      this.sky.position.copy(camPos);
      this.sun.position.copy(camPos).addScaledVector(W.SUN_DIR, 900);
      for (const c of this.clouds) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 480) c.position.x -= 960;
      }
      const Vc = W.VOLCANO;
      for (const m of this.smoke) {
        const u = (m.userData.u + t / 18) % 1;
        m.position.set(Vc.x + Math.sin(u * 5 + m.userData.o) * 6 + u * 50, Vc.top + u * 120, Vc.z + Math.cos(m.userData.o) * 6);
        m.scale.setScalar(9 + u * 28);
        m.rotation.y = u * 2 + m.userData.o;
        m.material.opacity = 0.55 * (1 - u) * G.smoothstep(0, 0.08, u);
      }
      this.updateBirds(dt, t);
      this.updateStars(dt, t, camPos);
      this.sparkles.update(dt);
      this.fireworks.update(dt);
      this.puffs.update(dt);
      this.ripples.update(dt);
    }
  }

  G.World = World;
})();
