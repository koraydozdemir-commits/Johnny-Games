import { test } from "node:test";
import assert from "node:assert/strict";
import { LEGACY_PART_IDS, PARTDB, PARTDB_VERSION, ROWS, modernPartId, nextInRow, partById, rowStart } from "../creature/partdb.js";
import { partGeometry } from "../creature/parts.js";
import { ALL_PART_IDS, rollFossil, starterParts } from "../creature/unlocks.js";

test("the part database is 6 sections of 10 rows of 4, with permanent, unique ids", () => {
  assert.equal(PARTDB.length, 240);
  assert.equal(new Set(PARTDB.map((p) => p.id)).size, 240);
  assert.equal(Object.values(ROWS).flat().length, 60);
  for (const rows of Object.values(ROWS)) assert.equal(rows.length, 10);
  for (const p of PARTDB) assert.match(p.id, /^[a-z]+_[a-z]+_[1-4]$/, p.id);
  assert.equal(PARTDB_VERSION, 1, "bump only with a migration for saves");
});

test("ids never change meaning: rows list levels 1 to 4 in order", () => {
  const fang = ["mouth_fang_1", "mouth_fang_2", "mouth_fang_3", "mouth_fang_4"];
  fang.forEach((id, i) => assert.equal(partById(id).level, i + 1));
  assert.equal(nextInRow("mouth_fang_1").id, "mouth_fang_2");
  assert.equal(nextInRow("mouth_fang_4"), null);
  assert.equal(rowStart("mouths", "fang").id, "mouth_fang_1");
});

test("every old part name still resolves to a part", () => {
  for (const [old, now] of Object.entries(LEGACY_PART_IDS)) {
    assert.ok(partById(now), old + " → " + now);
    assert.equal(modernPartId(old), now);
    assert.equal(partById(old).id, now);
  }
  assert.equal(modernPartId("weapon_horn_2"), "weapon_horn_2");
  assert.equal(modernPartId("nonsense"), null);
});

test("models are deterministic: the same part always builds the same shape", () => {
  for (const id of ALL_PART_IDS) {
    const a = partGeometry(id, 0x7fb0d0),
      b = partGeometry(id, 0x7fb0d0);
    assert.equal(a, b, "cached");
    assert.ok(a.attributes.position.count > 12, id);
  }
});

test("a higher level of a row is a visibly different model", () => {
  for (const r of ["weapon_horn", "detail_wings", "sense_lantern", "foot_hoof", "hand_claw"]) {
    const sizes = [1, 2, 3, 4].map((n) => partGeometry(r + "_" + n, 0x7fb0d0).attributes.position.count);
    assert.ok(new Set(sizes).size > 1, r + " levels look alike");
  }
});

test("starter parts follow the agreed rules, are seeded, and fossils find new things", () => {
  const a = starterParts(12345, "meat");
  assert.deepEqual([...a], [...starterParts(12345, "meat")], "same seed, same starters");
  assert.ok(![...a].some((id) => id.startsWith("mouth_") && partById(id).diet !== "meat"), "only mouths for the diet");
  assert.equal([...a].filter((id) => id.startsWith("mouth_")).length, 3);
  assert.equal([...a].filter((id) => id.startsWith("mouth_") && !id.endsWith("_1")).length, 0);
  const owned = new Set(a);
  const got = rollFossil({ owned, worn: new Set([...owned].slice(0, 3)), diet: "meat" }, () => 0.9);
  assert.ok(["better", "new", "spare", "dna"].includes(got.kind));
  if (got.id) assert.ok(!owned.has(got.id) || got.kind === "spare");
});
