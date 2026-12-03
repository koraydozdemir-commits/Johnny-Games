/* The ground under a landed ship. Pure (no THREE, no DOM), so it can be tested and reused.
   Everything here is a function of the planet's own profile (ecolib/planet-profile.js: colours, relief,
   water, flora) and a seed, so the same world always looks the same and matches the other stages.
   Scene coordinates are small and start near (0, 0); the world's noise is sampled from an offset that
   depends on where on the globe you came down. */

export const LANDABLE_TYPES = new Set(["terrestrial", "oceanic", "jungle", "swamp", "desert", "tundra", "ice", "frozen", "volcanic", "toxic", "rocky", "barren", "crystal"]);
/** Gas giants have nothing to stand on. */
export const canLand = (info) => !!info && info.type !== "gas" && LANDABLE_TYPES.has(info.type);

/* ---- noise ------------------------------------------------------------------------------------ */
export const hash2 = (a, b, s) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));

export function vnoise(x, z, s) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(x - ix), fz = smooth(z - iz);
  const a = hash2(ix, iz, s), b = hash2(ix + 1, iz, s), c = hash2(ix, iz + 1, s), d = hash2(ix + 1, iz + 1, s);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
/** Fractal noise, roughly -1..1. */
export function fbm(x, z, s, oct = 5) {
  let amp = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += (vnoise(x * f, z * f, s + i * 101) - 0.5) * 2 * amp;
    norm += amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}
/** Bowls with raised rims, scattered on a grid. Returns height in world units. */
function craters(x, z, s, size) {
  const cx = Math.floor(x / size), cz = Math.floor(z / size);
  let out = 0;
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++) {
      const ix = cx + dx, iz = cz + dz;
      if (hash2(ix, iz, s + 7) > 0.5) continue;
      const px = (ix + 0.2 + 0.6 * hash2(ix, iz, s + 8)) * size, pz = (iz + 0.2 + 0.6 * hash2(ix, iz, s + 9)) * size;
      const rad = size * (0.16 + 0.26 * hash2(ix, iz, s + 10));
      const d = Math.hypot(x - px, z - pz) / rad;
      if (d > 1.5) continue;
      const bowl = d < 1 ? -(1 - d * d) * 0.9 : 0;
      const rim = 0.32 * Math.exp(-((d - 1) * (d - 1)) / 0.03);
      out += (bowl + rim) * rad * 0.3;
    }
  return out;
}

/* ---- the shape of each kind of world ---------------------------------------------------------- */
// amp: hill height; scale: how wide features are (1/units); ridge: mountain ranges; dune: wind ridges; crater: impact bowls.
const SHAPE = {
  terrestrial: { amp: 15, scale: 0.011, ridge: 0.9, dune: 0, crater: 0 },
  oceanic: { amp: 12, scale: 0.01, ridge: 0.5, dune: 0, crater: 0 },
  jungle: { amp: 14, scale: 0.012, ridge: 0.7, dune: 0, crater: 0 },
  swamp: { amp: 7, scale: 0.013, ridge: 0.15, dune: 0, crater: 0 },
  desert: { amp: 11, scale: 0.01, ridge: 0.5, dune: 1, crater: 0.2 },
  tundra: { amp: 13, scale: 0.011, ridge: 0.8, dune: 0, crater: 0 },
  ice: { amp: 11, scale: 0.012, ridge: 0.7, dune: 0, crater: 0.15 },
  frozen: { amp: 9, scale: 0.012, ridge: 0.5, dune: 0, crater: 0.4 },
  volcanic: { amp: 17, scale: 0.013, ridge: 1.1, dune: 0, crater: 0.5 },
  toxic: { amp: 11, scale: 0.012, ridge: 0.5, dune: 0, crater: 0 },
  rocky: { amp: 13, scale: 0.012, ridge: 0.8, dune: 0, crater: 0.8 },
  barren: { amp: 9, scale: 0.011, ridge: 0.4, dune: 0, crater: 1 },
  crystal: { amp: 14, scale: 0.012, ridge: 1.0, dune: 0, crater: 0.1 },
};
const DRY_TYPES = new Set(["barren", "rocky"]);
const COLD_TYPES = new Set(["ice", "frozen", "tundra"]);

/** Where on the globe you came down decides which stretch of the world's noise you stand on. */
export function originFor(dir) {
  const lon = Math.atan2(dir.z, dir.x), lat = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  return { ox: Math.round(lon * 3000), oz: Math.round(lat * 3000) };
}

/**
 * The ground of one world.
 * @param {object} profile  from planetProfile()
 * @param {number} seed     the planet's surfaceSeed
 * @param {{ox:number,oz:number}} [origin]
 */
export function makeTerrain(profile, seed, origin = { ox: 0, oz: 0 }) {
  const type = SHAPE[profile.terrain?.type] ? profile.terrain.type : "rocky";
  const P = SHAPE[type];
  const s = (Math.floor(seed) | 0) || 1;
  const amp = P.amp * (0.7 + 0.3 * (profile.relief || 1)) * (profile.relief > 1.2 ? 1.15 : 1);
  const w = P.scale;
  const { ox, oz } = origin;

  // Liquid: water follows the planet's coverage; volcanic worlds have lava; dry worlds nothing.
  const cover = profile.water?.coverage ?? 0;
  let liquid = null, sea = -Infinity;
  if (type === "volcanic") (liquid = { kind: "lava", color: 0xff5a14, opacity: 1 }), (sea = -0.25 * amp);
  else if (!DRY_TYPES.has(type) && cover >= 0.06) {
    sea = (cover - 0.4) * amp * 1.5;
    liquid = { kind: COLD_TYPES.has(type) && type !== "tundra" ? "ice" : type === "toxic" ? "acid" : "water", color: profile.water.color, opacity: COLD_TYPES.has(type) && type !== "tundra" ? 0.92 : 0.8 };
  }

  const raw = (x, z) => {
    const X = x + ox, Z = z + oz;
    let h = fbm(X * w, Z * w, s, 5) * amp;
    if (P.ridge) {
      const r = 1 - Math.abs(fbm(X * w * 0.4 + 17, Z * w * 0.4 + 9, s + 1, 4) * 1.6);
      h += Math.pow(clamp(r, 0, 1), 3) * amp * P.ridge * 1.1;
    }
    if (P.dune) h += (0.5 + 0.5 * Math.sin((X * 0.55 + Z * 0.8) * 0.18 + fbm(X * 0.02, Z * 0.02, s + 3, 3) * 5)) * amp * 0.35 * P.dune;
    if (P.crater) h += craters(X, Z, s, 150) * P.crater;
    return h;
  };
  const pads = [];
  const h = (x, z) => {
    let v = raw(x, z);
    for (const p of pads) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.r1) v += (p.y - v) * (d < p.r0 ? 1 : 1 - smooth((d - p.r0) / (p.r1 - p.r0)));
    }
    return v;
  };
  /** Level a patch of ground (a landing pad, a city). It is kept dry. */
  const addPad = (x, z, r0, r1) => {
    const p = { x, z, r0, r1, y: Math.max(raw(x, z), sea + 1.6) };
    pads.push(p);
    return p;
  };
  const slope = (x, z) => {
    const dx = (h(x + 1, z) - h(x - 1, z)) / 2, dz = (h(x, z + 1) - h(x, z - 1)) / 2;
    return Math.hypot(dx, dz);
  };

  /* colours, as sRGB 0..1 */
  const T = profile.terrain;
  const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  const C = { light: rgb(T.grassLight), dark: rgb(T.grassDark), dirt: rgb(T.dirt), rock: rgb(T.rock), cliff: rgb(T.cliff), sand: rgb(T.sand), seabed: rgb(T.seabed), snow: rgb(T.snow), water: rgb(profile.water?.color ?? 0x2f8fc0) };
  const cold = COLD_TYPES.has(type) || (profile.temperature?.c ?? 15) < 0;
  const cover01 = clamp(profile.fertility ?? 0.3, 0, 1);
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const colorAt = (y, sl, x, z) => {
    const X = x + ox, Z = z + oz;
    const patch = vnoise(X * 0.09, Z * 0.09, s + 40), fine = vnoise(X * 0.6, Z * 0.6, s + 41);
    if (liquid && y < sea) return mixc(C.seabed, C.water, clamp((sea - y) / 7, 0, 1) * 0.75);
    let c = mixc(C.dark, C.light, clamp(patch * 1.2 - 0.1 + (fine - 0.5) * 0.25, 0, 1));
    c = mixc(c, C.dirt, smoothstep(0.55, 0.85, vnoise(X * 0.04, Z * 0.04, s + 42)) * (1 - cover01 * 0.6));
    if (liquid && y < sea + 1.5) c = mixc(C.sand, c, smoothstep(sea, sea + 1.5, y));
    const hi = y / amp;
    c = mixc(c, C.rock, smoothstep(0.5, 0.85, hi + (fine - 0.5) * 0.2));
    if (cold || hi > 1.15) c = mixc(c, C.snow, smoothstep(cold ? 0.35 : 0.95, cold ? 0.7 : 1.3, hi + (fine - 0.5) * 0.15));
    c = mixc(c, C.cliff, smoothstep(0.5, 0.95, sl));
    const g = 0.92 + (fine - 0.5) * 0.16;
    return [c[0] * g, c[1] * g, c[2] * g];
  };

  return { type, amp, sea, liquid, h, raw, slope, colorAt, addPad, pads, origin, profile, seed: s };
}

/** A dry, gentle place near (x0, z0) to put the ship down. */
export function landingSpot(T, x0 = 0, z0 = 0) {
  const ok = (x, z) => {
    const y = T.h(x, z);
    if (T.liquid && y < T.sea + 1.2) return false;
    for (const [dx, dz] of [[10, 0], [-10, 0], [0, 10], [0, -10]]) {
      const yy = T.h(x + dx, z + dz);
      if (Math.abs(yy - y) > 3.2 || (T.liquid && yy < T.sea + 0.6)) return false;
    }
    return true;
  };
  for (let r = 0; r <= 400; r += 10) {
    const n = r ? Math.ceil(r / 5) : 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r * 0.37;
      const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
      if (ok(x, z)) return { x, z, y: T.h(x, z) };
    }
  }
  return { x: x0, z: z0, y: Math.max(T.h(x0, z0), T.sea + 2) }; // a world that is all ocean: the ship still gets a pad
}

/* ---- what stands on the ground ---------------------------------------------------------------- */
export const PROP_CELL = 9;
/**
 * Plants, rocks and crystals around (cx, cz), one candidate per cell, placed by hash so the same
 * ground always grows the same things. `avoid` is a list of {x, z, r} to keep clear.
 */
export function scatter(T, cx, cz, half, avoid = []) {
  const f = T.profile.flora || {};
  const rocky = { rocky: 0.5, barren: 0.55, volcanic: 0.45, desert: 0.3, frozen: 0.3, ice: 0.25, crystal: 0.15 }[T.type] ?? 0.12;
  const crystal = T.type === "crystal" ? Math.max(f.crystal || 0, 0.9) : f.crystal || 0;
  const weights = [["tree", f.trees || 0], ["shrub", (f.shrubs || 0) * 0.8], ["fungus", f.fungi || 0], ["cactus", f.succulents || 0], ["spire", crystal], ["alien", f.alien || 0], ["rock", rocky * 1.6]];
  const total = weights.reduce((a, [, v]) => a + v, 0);
  const chance = clamp(total * 0.34, 0, 0.7);
  const out = [];
  const i0 = Math.floor((cx - half) / PROP_CELL), i1 = Math.floor((cx + half) / PROP_CELL);
  const j0 = Math.floor((cz - half) / PROP_CELL), j1 = Math.floor((cz + half) / PROP_CELL);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      if (hash2(i, j, T.seed + 200) > chance) continue;
      const x = (i + 0.15 + 0.7 * hash2(i, j, T.seed + 201)) * PROP_CELL, z = (j + 0.15 + 0.7 * hash2(i, j, T.seed + 202)) * PROP_CELL;
      if (avoid.some((a) => Math.hypot(x - a.x, z - a.z) < a.r)) continue;
      const y = T.h(x, z);
      if (T.liquid && y < T.sea + 0.9) continue;
      if (T.slope(x, z) > 0.75) continue;
      let pick = hash2(i, j, T.seed + 203) * total, kind = "rock";
      for (const [k, v] of weights) if ((pick -= v) <= 0) { kind = k; break; }
      // Trees thin out on high ground, as they do.
      if (kind === "tree" && y / T.amp > 0.7 && hash2(i, j, T.seed + 204) < 0.7) continue;
      out.push({ kind, x, y, z, s: 0.7 + hash2(i, j, T.seed + 205) * 0.9, rot: hash2(i, j, T.seed + 206) * 6.283, v: hash2(i, j, T.seed + 207) });
    }
  return out;
}

export const ORE_CELL = 48;
/** Glowing ore deposits: about one cell in two. Ids are stable so a mined one stays mined. */
export function oreIn(T, cx, cz, half, avoid = []) {
  const out = [];
  const i0 = Math.floor((cx - half) / ORE_CELL), i1 = Math.floor((cx + half) / ORE_CELL);
  const j0 = Math.floor((cz - half) / ORE_CELL), j1 = Math.floor((cz + half) / ORE_CELL);
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      if (hash2(i, j, T.seed + 300) > 0.55) continue;
      const x = (i + 0.2 + 0.6 * hash2(i, j, T.seed + 301)) * ORE_CELL, z = (j + 0.2 + 0.6 * hash2(i, j, T.seed + 302)) * ORE_CELL;
      if (avoid.some((a) => Math.hypot(x - a.x, z - a.z) < a.r)) continue;
      const y = T.h(x, z);
      if (T.liquid && y < T.sea + 0.8) continue;
      if (T.slope(x, z) > 0.9) continue;
      out.push({ id: i + "," + j, x, y, z, amount: 6 + Math.floor(hash2(i, j, T.seed + 303) * 5) });
    }
  return out;
}

/** The sky and light for the time of day. `day` is 0..1 around the clock; the sun never fully sets. */
export function sunAt(day, azimuth = 0) {
  const el = 0.55 + 0.4 * Math.sin(day * Math.PI * 2); // 0.15..0.95 radians
  return { el, dir: { x: Math.cos(el) * Math.sin(azimuth), y: Math.sin(el), z: Math.cos(el) * Math.cos(azimuth) } };
}

/** One line for the top bar. */
export const describeGround = (info, profile) => `${info.name} · ${profile.label}${info.gravity ? " · " + info.gravity + " g" : ""}`;
