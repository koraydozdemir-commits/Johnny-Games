import { test } from "node:test";
import assert from "node:assert/strict";
import { CREATURE_PARTS, PART_SECTIONS, abilitiesOf, creaturePart, dietOfParts, partGeometry } from "../creature/parts.js";
import { MOUTH_IDS, MOUTH_STATS, STARTER_MOUTHS, biteCooldown, compareMouths, feedsOn, mouthDiet, mouthsOfDiet } from "../creature/mouths.js";
import { abilityScale } from "../creature/balance.js";
import { validateCreature } from "../creature/format.js";
import { infoHtml, mouthTableHtml, tileHtml } from "../creature/editor-catalogue.js";

const mouthParts = CREATURE_PARTS.filter((p) => p.slot === "mouth");

test("every mouth part has stats, and every stat row is a real mouth", () => {
  assert.deepEqual(mouthParts.map((p) => p.id).sort(), [...MOUTH_IDS].sort());
  for (const p of mouthParts) assert.ok(MOUTH_STATS[p.id], p.id);
});

test("a mouth's diet is derived from what it can eat, and matches its part", () => {
  for (const p of mouthParts) assert.equal(p.diet, mouthDiet(p.id), p.id + " diet");
  assert.equal(dietOfParts(["mouth_fang_1", "sense_lantern_1"]), "meat");
  assert.equal(dietOfParts(["mouth_nibbler_1"]), "plant");
  assert.equal(dietOfParts(["mouth_snuffler_1"]), "omni");
  assert.equal(dietOfParts(["jaws"]), "meat", "old names still resolve");
  for (const id of mouthsOfDiet("plant")) assert.deepEqual([feedsOn(id, "meat"), feedsOn(id, "plant") > 0], [0, true], id);
  for (const id of mouthsOfDiet("meat")) assert.deepEqual([feedsOn(id, "plant"), feedsOn(id, "meat") > 0], [0, true], id);
  for (const id of mouthsOfDiet("omni")) assert.ok(feedsOn(id, "plant") > 0 && feedsOn(id, "meat") > 0, id);
});

test("ten mouth types of four levels: carnivore 3, omnivore 4, herbivore 3; the first of each row starts unlocked", () => {
  assert.equal(MOUTH_IDS.length, 40);
  assert.equal(mouthsOfDiet("meat").length, 12);
  assert.equal(mouthsOfDiet("omni").length, 16);
  assert.equal(mouthsOfDiet("plant").length, 12);
  assert.equal(STARTER_MOUTHS.length, 10);
  assert.ok(STARTER_MOUTHS.every((id) => id.endsWith("_1")));
});

test("every mouth has its own model, not a recolour of another", () => {
  const sizes = new Map();
  for (const id of MOUTH_IDS) {
    const g = partGeometry(id, 0x7fb0d0);
    const n = g.attributes.position.count;
    assert.ok(n > 40, id + " has a real model");
    g.computeBoundingBox();
    const d = g.boundingBox.getSize(new g.boundingBox.min.constructor());
    sizes.set(id, [n, +d.x.toFixed(2), +d.y.toFixed(2), +d.z.toFixed(2)].join("/"));
  }
  assert.equal(new Set(sizes.values()).size, MOUTH_IDS.length, "no two mouths share a silhouette");
});

test("later levels of a mouth never lose much damage per second (heavier bites may be slower)", () => {
  for (const id of MOUTH_IDS.filter((m) => m.endsWith("_1"))) {
    const row = [1, 2, 3, 4].map((n) => id.replace(/_1$/, "_" + n));
    for (let i = 1; i < 4; i++) {
      const dps = (r) => abilityScale(abilitiesOf([r], 0).bite) * MOUTH_STATS[r].rate;
      assert.ok(dps(row[i]) >= dps(row[i - 1]) * 0.9, row[i] + " damage per second");
    }
  }
});

test("the bite cooldown follows the mouth", () => {
  assert.ok(biteCooldown("mouth_hook_4", 1) > biteCooldown("mouth_hook_1", 1), "heavy hooks are slower");
  assert.ok(biteCooldown("mouth_nibbler_3", 1) < biteCooldown("mouth_nibbler_1", 1), "better nibblers are quicker");
  assert.equal(biteCooldown("nope", 1.2), 1.2);
});

test("comparing mouths reports better and worse per statistic", () => {
  const c = Object.fromEntries(compareMouths("mouth_fang_1", "mouth_fang_4").map((r) => [r.key, r.delta]));
  assert.ok(c.rate < 0 && c.meat > 0, "fang 4 bites slower but feeds better");
  assert.ok(compareMouths("mouth_fang_1", "mouth_fang_1").every((r) => r.delta === 0));
});

test("the equipped mouth decides diet and ability levels on a real design", () => {
  const base = { spine: [{ x: -1, y: 0, r: 0.4 }, { x: 0, y: 0, r: 0.6 }, { x: 1, y: 0, r: 0.4 }], legs: [{ t: 0.5, length: 1 }], foot: "foot_hoof_1" };
  for (const id of MOUTH_IDS) {
    const rec = validateCreature({ ...base, parts: [{ id, t: 1, angle: 0 }] });
    const ids = rec.parts.map((p) => p.id);
    assert.deepEqual(ids, [id], "a mouth survives validation");
    assert.equal(dietOfParts(ids), mouthDiet(id));
    const a = abilitiesOf(ids, 1, 0);
    assert.ok(a.bite >= 1 && a.sing >= 1, id + " brings bite and sing with it");
  }
  assert.equal(validateCreature({ ...base, parts: [{ id: "mouth_fang_1" }, { id: "mouth_nibbler_1" }] }).parts.filter((p) => creaturePart(p.id).slot === "mouth").length, 1);
});

test("old creatures keep their mouths: every mouth id from earlier versions still resolves", () => {
  for (const id of ["beak", "jaws", "snout", "fluteBeak", "trunk", "tuskMaw", "mandibles", "crusher", "sawBeak"]) assert.ok(creaturePart(id)?.slot === "mouth", id);
});

test("every part is in a catalogue category, and categories are not empty", () => {
  const sections = new Set(PART_SECTIONS.map(([id]) => id));
  for (const p of CREATURE_PARTS) assert.ok(sections.has(p.section), p.id + " has no category");
  for (const [id] of PART_SECTIONS) if (id !== "limbs") assert.ok(CREATURE_PARTS.some((p) => p.section === id), id + " is empty");
});

test("catalogue markup: locked parts are empty slots that reveal nothing; levels are not labelled", () => {
  const def = creaturePart("mouth_fang_3");
  const locked = tileHtml(def, { thumb: "", unlocked: false, seen: false, inUse: false, focused: false });
  assert.match(locked, /empty/);
  assert.doesNotMatch(locked, new RegExp(def.name));
  const open = tileHtml(def, { thumb: "", unlocked: true, seen: true, inUse: false, focused: false });
  assert.match(open, new RegExp(def.name));
  assert.doesNotMatch(open, /level|tier|Lv/i);
  const card = infoHtml(creaturePart("mouth_fang_2"), { unlocked: true, seen: true, inUse: false, previewing: true, mouthNow: "mouth_fang_1", now: {}, after: {}, exclusive: true, blocked: "" });
  assert.match(card, /data-act="equip"/);
  assert.match(mouthTableHtml("mouth_fang_2", "mouth_fang_1"), /class="up"|class="down"|class="eq"|<td|<div/, "comparison is shown");
});

test("no emoji in the catalogue markup", () => {
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const id of MOUTH_IDS) {
    const def = creaturePart(id);
    const html = tileHtml(def, { thumb: "", unlocked: true, seen: true, inUse: false, focused: false }) + infoHtml(def, { unlocked: true, seen: true, inUse: false, previewing: false, mouthNow: "mouth_fang_1", now: {}, after: {}, exclusive: true, blocked: "" });
    assert.doesNotMatch(html, emoji, id);
  }
});
