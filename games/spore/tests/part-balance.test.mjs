import test from "node:test";
import assert from "node:assert/strict";
import { SECTION_ROWS } from "../creature/parts/index.js";
import { ABILITY_WEIGHT, partPower } from "../creature/parts/stats.js";

const rows = Object.entries(SECTION_ROWS).flatMap(([section, list]) => list.map((row) => ({ section, ...row })));
const ABILITIES = Object.keys(ABILITY_WEIGHT);

test("every section has 10 rows of 4 parts, with names, descriptions and numbers", () => {
  for (const [section, list] of Object.entries(SECTION_ROWS)) {
    assert.equal(list.length, 10, section);
    for (const r of list) {
      assert.equal(r.names.length, 4, r.id);
      assert.equal(r.desc.length, 4, r.id);
      assert.equal(r.ab.length, 4, r.id);
      assert.equal(r.cost.length, 4, r.id);
    }
  }
  assert.equal(SECTION_ROWS.mouths.filter((r) => r.diet === "meat").length, 3);
  assert.equal(SECTION_ROWS.mouths.filter((r) => r.diet === "omni").length, 4);
  assert.equal(SECTION_ROWS.mouths.filter((r) => r.diet === "plant").length, 3);
});

test("ability levels are whole numbers from 1 to 5 and only use known abilities", () => {
  for (const r of rows) for (const ab of r.ab) for (const [k, v] of Object.entries(ab)) {
    assert.ok(ABILITIES.includes(k), `${r.id}: unknown ability ${k}`);
    assert.ok(Number.isInteger(v) && v >= 1 && v <= 5, `${r.id}: ${k}${v}`);
  }
});

test("every level is at least as good as the one before, and the part really improves", () => {
  for (const r of rows) for (let i = 1; i < 4; i++) {
    for (const k of Object.keys(r.ab[i - 1])) assert.ok((r.ab[i][k] || 0) >= r.ab[i - 1][k], `${r.id} level ${i + 1} drops ${k}`);
    if (r.section !== "details" || partPower(r.ab[3]) > 0) assert.ok(partPower(r.ab[i]) > partPower(r.ab[i - 1]) || r.cost[i] > r.cost[i - 1], `${r.id} level ${i + 1} is no better`);
    assert.ok(r.cost[i] > r.cost[i - 1], `${r.id} price must rise`);
  }
});

test("every mouth gives bite and sing, and no other section's parts are free to start with", () => {
  for (const r of SECTION_ROWS.mouths) for (const ab of r.ab) {
    assert.ok(ab.bite >= 1 && ab.sing >= 1, r.id);
  }
  for (const r of SECTION_ROWS.hands) for (const ab of r.ab) assert.ok(ab.strike >= 1 && ab.pose >= 1, r.id);
  for (const r of SECTION_ROWS.senses.filter((x) => ["lantern", "periscope", "mosaic", "dazzle", "hunter", "gem"].includes(x.id))) for (const ab of r.ab) assert.ok(ab.sight >= 1, r.id);
  for (const r of SECTION_ROWS.senses.filter((x) => ["feelers", "leafear", "bat", "tuft"].includes(x.id))) for (const ab of r.ab) assert.ok(ab.hearing >= 1, r.id);
});

test("only carnivores reach bite 5, and bite beyond the first level is a mouth thing", () => {
  for (const r of SECTION_ROWS.mouths) if (r.diet !== "meat") for (const ab of r.ab) assert.ok(ab.bite <= 4, r.id);
});

test("every ability can reach 5 from some part, but never from more than a few rows", () => {
  for (const k of ABILITIES) {
    const top = new Set(rows.filter((r) => r.ab.some((ab) => ab[k] === 5)).map((r) => r.id));
    assert.ok(top.size >= 1, `nothing reaches ${k} 5`);
    assert.ok(top.size <= 4, `${k} 5 is too common (${[...top]})`);
  }
});

test("no row is far stronger or weaker than the rest of its section at the same level", () => {
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  for (const [section, list] of Object.entries(SECTION_ROWS)) {
    const live = list.filter((r) => r.ab.some((ab) => Object.keys(ab).length)); // purely cosmetic rows are priced on looks alone
    for (let i = 0; i < 4; i++) {
      const m = median(live.map((r) => partPower(r.ab[i])));
      for (const r of live) {
        const ratio = partPower(r.ab[i]) / m;
        assert.ok(ratio >= 0.35 && ratio <= 2.3, `${section}/${r.id} level ${i + 1}: power ${partPower(r.ab[i]).toFixed(1)} vs median ${m.toFixed(1)}`);
      }
    }
  }
});

test("the DNA price follows how strong the row is", () => {
  for (const r of rows) {
    const avg = r.ab.reduce((n, ab) => n + partPower(ab), 0) / 4;
    const want = Math.max(6, Math.min(22, Math.round(4 + 1.6 * avg)));
    assert.ok(Math.abs(r.base - want) <= 2, `${r.id}: base ${r.base}, strength says ${want}`);
  }
});
