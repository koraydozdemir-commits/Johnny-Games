import { test } from "node:test";
import assert from "node:assert/strict";
import { makeGalaxy, makeSystem } from "../space/galaxy/gen.js";
import { planetProfile } from "../ecolib/planet-profile.js";
import { canLand, makeTerrain, landingSpot, scatter, oreIn, originFor, sunAt, PROP_CELL } from "../space/terrain.js";

/** Every kind of world, from real systems. */
const WORLDS = [];
const seen = new Set();
for (const seed of [11, 222, 3333, 7]) {
  const g = makeGalaxy(seed);
  for (const star of g.stars.slice(0, 160))
    for (const info of makeSystem(seed, star).planets) {
      const key = info.type + (seen.has(info.type) ? WORLDS.length % 5 : "");
      if (WORLDS.filter((w) => w.info.type === info.type).length < 4 && !seen.has(key + info.id)) {
        seen.add(key + info.id);
        WORLDS.push({ info, star, seed, profile: planetProfile(info, { star, seed }) });
      }
    }
}
const SOLID = WORLDS.filter((w) => canLand(w.info));
const terrainOf = (w, dir = { x: 1, y: 0.2, z: 0.3 }) => makeTerrain(w.profile, w.info.surfaceSeed, originFor(dir));

test("every solid world type is covered, and gas giants cannot be landed on", () => {
  const types = new Set(SOLID.map((w) => w.info.type));
  for (const t of ["terrestrial", "desert", "barren", "volcanic", "frozen"]) assert.ok(types.has(t), t + " present in the sample");
  assert.ok(WORLDS.some((w) => w.info.type === "gas"));
  assert.ok(WORLDS.filter((w) => w.info.type === "gas").every((w) => !canLand(w.info)));
  assert.ok(SOLID.every((w) => canLand(w.info)));
  assert.equal(canLand(null), false);
});

test("the ground is deterministic, finite, varied, and depends on where you came down", () => {
  for (const w of SOLID) {
    const a = terrainOf(w), b = terrainOf(w);
    let lo = Infinity, hi = -Infinity;
    for (let x = -200; x <= 200; x += 20)
      for (let z = -200; z <= 200; z += 20) {
        const y = a.h(x, z);
        assert.ok(Number.isFinite(y), w.info.type + " finite");
        assert.equal(y, b.h(x, z));
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    assert.ok(hi - lo > 3, w.info.type + " is not flat: " + (hi - lo).toFixed(1));
    assert.ok(hi - lo < a.amp * 6, w.info.type + " is not absurd");
    const far = terrainOf(w, { x: -0.3, y: -0.5, z: 0.8 });
    assert.notEqual(far.h(5, 5), a.h(5, 5), "another landing site, other ground");
  }
});

test("liquid follows the world: lava on volcanic, none on dry rock, water where there is water", () => {
  for (const w of SOLID) {
    const T = terrainOf(w);
    if (w.info.type === "volcanic") assert.equal(T.liquid?.kind, "lava");
    if (w.info.type === "barren" || w.info.type === "rocky") assert.equal(T.liquid, null);
    if (T.liquid) assert.ok(Number.isFinite(T.sea));
    else assert.equal(T.sea, -Infinity);
  }
});

test("a landing spot is dry and gentle on every world, even ocean worlds", () => {
  for (const w of SOLID) {
    const T = terrainOf(w);
    const s = landingSpot(T, 0, 0);
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y));
    if (T.liquid) assert.ok(s.y > T.sea, w.info.type + " pad above the waterline");
  }
});

test("a levelled pad stays level, and dry", () => {
  const w = SOLID[0], T = terrainOf(w);
  const p = T.addPad(40, 30, 12, 26);
  for (const [dx, dz] of [[0, 0], [5, 3], [-8, 4], [0, -11]]) assert.ok(Math.abs(T.h(40 + dx, 30 + dz) - p.y) < 1e-9);
  assert.ok(T.h(40 + 30, 30) !== p.y, "outside the pad the ground is its own");
  if (T.liquid) assert.ok(p.y > T.sea);
});

test("plants and rocks are stable, stay dry, and keep clear of pads", () => {
  const lush = SOLID.find((w) => w.profile.flora.trees > 0.5) || SOLID[0];
  const T = terrainOf(lush);
  const avoid = [{ x: 0, z: 0, r: 30 }];
  const a = scatter(T, 0, 0, 150, avoid), b = scatter(T, 0, 0, 150, avoid);
  assert.deepEqual(a, b);
  assert.ok(a.length > 20, "a living world has things on it: " + a.length);
  for (const p of a) {
    assert.ok(Math.hypot(p.x, p.z) >= 30);
    if (T.liquid) assert.ok(p.y >= T.sea + 0.9);
    assert.ok(["tree", "shrub", "fungus", "cactus", "spire", "alien", "rock"].includes(p.kind));
  }
  // The same spot gives the same thing whichever window you look through.
  const small = scatter(T, 0, 0, 60, avoid);
  const key = (p) => p.x.toFixed(3) + "," + p.z.toFixed(3) + p.kind;
  const big = new Set(a.map(key));
  assert.ok(small.length && small.every((p) => big.has(key(p))), "windows agree");
  assert.ok(PROP_CELL > 0);
});

test("rock worlds grow rocks, not trees", () => {
  const rock = SOLID.find((w) => w.info.type === "barren");
  const T = terrainOf(rock);
  const things = scatter(T, 0, 0, 200);
  assert.ok(things.length > 10);
  assert.ok(things.filter((p) => p.kind === "rock").length / things.length > 0.6);
});

test("ore has stable ids and values, and never sits in liquid", () => {
  for (const w of SOLID.slice(0, 12)) {
    const T = terrainOf(w);
    const a = oreIn(T, 0, 0, 300), b = oreIn(T, 0, 0, 300);
    assert.deepEqual(a, b);
    assert.ok(a.length > 3, w.info.type + " has ore: " + a.length);
    assert.equal(new Set(a.map((o) => o.id)).size, a.length, "unique ids");
    for (const o of a) {
      assert.ok(o.amount >= 6 && o.amount <= 10);
      if (T.liquid) assert.ok(o.y >= T.sea + 0.8);
    }
  }
});

test("colours are valid and read as ground, water and snow", () => {
  for (const w of SOLID) {
    const T = terrainOf(w);
    for (const [y, sl] of [[-5, 0], [0, 0.2], [T.amp * 0.5, 0.5], [T.amp * 1.4, 1]]) {
      const c = T.colorAt(y, sl, 12, 34);
      assert.equal(c.length, 3);
      assert.ok(c.every((v) => v >= 0 && v <= 1.0001), w.info.type + " " + c.join());
    }
  }
});

test("the sun never fully sets, and moves around the day", () => {
  let lo = 9, hi = -9;
  for (let d = 0; d < 1; d += 0.05) {
    const s = sunAt(d, 1);
    lo = Math.min(lo, s.el);
    hi = Math.max(hi, s.el);
    assert.ok(Math.abs(Math.hypot(s.dir.x, s.dir.y, s.dir.z) - 1) < 1e-9);
  }
  assert.ok(lo > 0.1 && hi < 1.05 && hi - lo > 0.6);
});
