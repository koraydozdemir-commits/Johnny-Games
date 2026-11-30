import test from "node:test";
import assert from "node:assert/strict";
import { archetypeFor, loadPlayer } from "../space/player.js";
import { homeOf, readSpace } from "../space/world.js";
import { makeGalaxy, makeSystem } from "../space/galaxy/gen.js";
import { makeGalaxy as menuGalaxy, makeSystem as menuSystem } from "../galaxy/gen.js";
import { makeEmpires } from "../space/empires.js";
import { summarize } from "../universe/model.js";

test("all ten archetypes can be earned, and missing history makes an Explorer", () => {
  const seen = new Set();
  const c = ["red", "green", "blue"];
  for (const a of c) for (const b of c) for (const d of c) for (const e of c) seen.add(archetypeFor([a, b, d, e]));
  seen.add(archetypeFor(["red", null, "red", "red"]));
  assert.equal(seen.size, 10);
});

test("the player is read from the stage saves", () => {
  const keys = {
    "johnny-spore-cell-stage": JSON.stringify({ progress: { cellStageComplete: true, dietCard: "carnivore" } }),
    "johnny-spore-creature-stage": JSON.stringify({ card: "predator", record: { name: "Zog" } }),
    "johnny-spore-tribe-stage": JSON.stringify({ path: "conquest" }),
    "johnny-spore-civ-stage": JSON.stringify({ won: true, card: "military" }),
  };
  const p = loadPlayer({ getItem: (k) => keys[k] ?? null });
  assert.deepEqual([p.name, p.archetype, p.unified], ["Zog", "Warrior", true]);
  assert.equal(loadPlayer({ getItem: () => "{broken" }).archetype, "Explorer");
});

test("Space uses the universe's own galaxy: same stars, names and planets as the main menu", () => {
  for (const seed of [1, 77, 123456]) {
    const a = menuGalaxy(seed), b = makeGalaxy(seed);
    assert.deepEqual(b.starts, a.starts);
    for (const id of [...a.starts, 5, 900]) {
      assert.equal(b.stars[id].name, a.stars[id].name);
      assert.deepEqual(makeSystem(seed, b.stars[id]).planets.map((p) => p.name), menuSystem(seed, a.stars[id]).planets.map((p) => p.name));
    }
    assert.deepEqual(homeOf(seed, { starId: a.starts[2], planetId: a.starts[2] + ":3" }), { homeStar: a.starts[2], homeIndex: 3 });
    assert.ok(a.stars[homeOf(seed, null).homeStar]);
  }
});

test("a flight belongs to its galaxy, and only a launched one makes the species a Space species", () => {
  assert.equal(readSpace(JSON.stringify({ seed: 2 }), 3), null);
  assert.equal(readSpace("{broken", 3), null);
  const civ = JSON.stringify({ won: true, cities: [{ owner: "you" }] });
  const at = (launched) => summarize({ "johnny-spore-civ-stage": civ, "johnny-spore-space-stage": JSON.stringify({ launched }) }).stage;
  assert.deepEqual([at(false), at(true)], ["Civilization", "Space"]);
});

test("no other empire ever holds your home star", () => {
  for (const seed of [1, 2, 3, 77, 999, 123456]) {
    const g = makeGalaxy(seed);
    for (const id of g.starts) assert.equal(makeEmpires(g, id).of(id), null);
  }
});
