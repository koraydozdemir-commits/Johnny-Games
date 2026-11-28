import { test } from "node:test";
import assert from "node:assert/strict";
import { CREATURE_CARDS, TRAIT_COLORS, creatureCard } from "../traits.js";
import { LIMITS, creatureFromCell, creaturePartIds, legsOf, limbsOf, armsOf, validateCreature } from "../creature/format.js";
import { abilitiesOf, creaturePart, dietOfParts } from "../creature/parts.js";
import { limbFromPreset, limbRole } from "../creature/limbs.js";
import { designCost } from "../creature/editor.js";

test("the Creature card follows alliances versus extinctions", () => {
  assert.equal(creatureCard(0, 8), "predator");
  assert.equal(creatureCard(8, 0), "charmer");
  assert.equal(creatureCard(4, 4), "adaptable");
  assert.equal(creatureCard(0, 0), "adaptable");
  assert.equal(CREATURE_CARDS.predator.color, TRAIT_COLORS.red);
  assert.equal(CREATURE_CARDS.charmer.color, TRAIT_COLORS.green);
  assert.equal(CREATURE_CARDS.adaptable.color, TRAIT_COLORS.blue);
});

test("a cell crawls out with its diet's mouth, eyes, pads and two leg pairs", () => {
  const cell = { name: "Zib", diet: "meat", colors: { base: 1, pattern: 2, accent: 3 }, body: { nodes: [{ x: -1, r: 0.4 }, { x: 0, r: 0.6 }, { x: 1, r: 0.4 }] }, parts: [{ id: "spike" }] };
  const c = creatureFromCell(cell);
  assert.equal(c.name, "Zib");
  assert.equal(legsOf(c).length, 2);
  assert.ok(legsOf(c).every((l) => l.end === "foot_hoof_1"));
  assert.equal(dietOfParts(c.parts.map((p) => p.id)), "meat");
  assert.ok(c.parts.some((p) => p.id === "weapon_spines_1"), "cell spikes become back spines");
  assert.equal(c.spine.length, 5);
});

test("validation repairs broken records", () => {
  const r = validateCreature({ spine: [{ x: 9, r: 5 }], legs: Array(9).fill({ t: 2, length: 9 }), parts: [{ id: "jaws" }, { id: "beak" }, { id: "nope" }], foot: "jaws" });
  assert.ok(r.spine.length >= LIMITS.minNodes);
  assert.ok(r.spine.every((n) => n.r <= LIMITS.maxR && n.x <= 3));
  assert.equal(r.limbs.length, 3, "old saves had three leg pairs at most");
  assert.equal(validateCreature({ limbs: Array(9).fill({ t: 0.5 }) }).limbs.length, LIMITS.maxLimbs);
  assert.ok(r.limbs.every((l) => l.t <= 1 && l.nodes.every((n) => Math.abs(n.x) <= 3.4 && Math.abs(n.y) <= 3.4)));
  assert.equal(r.parts.filter((p) => creaturePart(p.id).slot === "mouth").length, 1, "one mouth only");
  assert.ok(r.limbs.every((l) => l.end === "foot_hoof_1"), "a mouth cannot be a foot");
});

test("abilities take the best part, not the sum", () => {
  const a = abilitiesOf(["hand_blade_3", "hand_pincer_2", "foot_hoof_1"], 2);
  assert.equal(a.strike, 4);
  assert.ok(a.speed >= 1);
});

test("DNA cost charges new parts, hands, limbs and vertebrae only", () => {
  const base = creatureFromCell({ diet: "plant" });
  assert.equal(designCost(base, base), 0);
  const more = validateCreature({ ...base, parts: [...base.parts, { id: "weapon_spines_1", t: 0.5, angle: 0 }], limbs: [...base.limbs, limbFromPreset("walker", { t: 0.5 })] });
  assert.equal(designCost(base, more), creaturePart("weapon_spines_1").cost + 8);
  const armed = validateCreature({ ...base, limbs: [...base.limbs, limbFromPreset("arms", { end: "hand_claw_1" })] });
  assert.equal(designCost(base, armed), 8 + creaturePart("hand_claw_1").cost, "an arm pair plus its hands");
  const pawed = validateCreature({ ...base, limbs: [...base.limbs, limbFromPreset("arms")] });
  assert.equal(designCost(base, pawed), 8, "the starting hand is free");
  const fewer = validateCreature({ ...base, parts: base.parts.slice(0, 1) });
  assert.equal(designCost(base, fewer), 0, "removing is free");
  assert.deepEqual(creaturePartIds(base).sort(), ["foot_hoof_1", "mouth_nibbler_1", "sense_lantern_1"]);
});

import { atLevel, evolveSpecies, generateSpecies, socialNeed } from "../creature/species.js";
test("species evolve deterministically and keep their level", () => {
  const sp = generateSpecies(1234, "plant", 2);
  const a = evolveSpecies(evolveSpecies(sp)),
    b = evolveSpecies(evolveSpecies(sp));
  assert.equal(a.generation, 3);
  assert.deepEqual(a.record, b.record, "same seed, same evolution");
  assert.equal(a.name, sp.name);
  assert.ok(a.scale > sp.scale && a.maxHealth > sp.maxHealth);
  const move = sp.favourite[0];
  assert.equal(a.level, sp.level);
  assert.equal(socialNeed(a, move), socialNeed(sp, move), "evolving changes the look, not the challenge");
  assert.ok(socialNeed(sp, move) < sp.level || sp.level === 1, "a species asks for one below its level");
});

test("species level up and down with the player and keep their look", () => {
  const sp = generateSpecies(4321, "meat", 2);
  let last = null;
  for (let level = 1; level <= 5; level++) {
    const s = atLevel(sp, level);
    assert.equal(s.level, level);
    assert.deepEqual(s.record, sp.record, "same creature, different strength");
    assert.equal(s.name, sp.name);
    if (last) {
      assert.ok(s.scale > last.scale && s.maxHealth > last.maxHealth, "higher levels are bigger and tougher");
      assert.ok(s.abilities.bite >= last.abilities.bite);
      assert.ok(socialNeed(s, s.favourite[0]) >= socialNeed(last, last.favourite[0]));
    }
    last = s;
  }
  assert.equal(atLevel(sp, 9).level, 5, "clamped to 1..5");
  assert.equal(atLevel(sp, -2).level, 1);
  assert.equal(socialNeed(atLevel(sp, 1), atLevel(sp, 1).favourite[0]), 1);
  assert.equal(socialNeed(atLevel(sp, 5), atLevel(sp, 5).favourite[0]), 4, "never more than one below the top");
});

test("what a limb does comes from what is on its end", () => {
  const base = creatureFromCell({ diet: "meat" });
  const arm = limbFromPreset("arms", { end: "hand_pincer_2" });
  const r = validateCreature({ ...base, limbs: [...limbsOf(base), arm, limbFromPreset("tail"), limbFromPreset("walker", { end: "hand_claw_1" })] });
  assert.deepEqual(r.limbs.map(limbRole), ["leg", "leg", "arm", "tail", "arm"], "a foot walks, a grasper reaches, nothing sways");
  assert.equal(armsOf(r).length, 2);
  assert.ok(creaturePartIds(r).includes("hand_pincer_2") && creaturePartIds(r).includes("hand_claw_1"));
  const ab = abilitiesOf(creaturePartIds(r));
  assert.equal(ab.strike, 3, "hands count once they are on a limb");
  assert.ok(ab.pose >= 1, "hands let you pose");
  const odd = validateCreature({ ...base, limbs: [{ t: 2, angle: -9, nodes: [{ x: 0, y: 0, r: 1 }, { x: 50, y: -50, r: 0 }], end: "spines" }] });
  assert.equal(odd.limbs[0].t, 1, "clamped onto the body");
  assert.ok(odd.limbs[0].nodes.every((n) => Math.abs(n.x) <= 3.4 && Math.abs(n.y) <= 3.4 && n.r > 0 && n.r <= 0.3), "joints stay in reach and keep a thickness");
  assert.equal(odd.limbs[0].end, null, "only graspers and feet fit on an end");
  assert.equal(validateCreature({ ...base, limbs: [limbFromPreset("tentacle")] }).limbs[0].end, null, "a limb may have nothing on the end");
});

test("old saves' legs, arms and single-piece arms become limbs with the same parts", () => {
  const base = creatureFromCell({ diet: "omni" });
  const old = validateCreature({
    spine: base.spine,
    legs: [{ t: 0.3, length: 1.2 }],
    foot: "foot_hoof_2",
    arms: [{ t: 0.7, angle: 1.4, length: 1.1, bend: 0.5, hand: "hand_claw_1" }],
    parts: [{ id: "bladeArms", t: 0.5, angle: 1.3 }],
  });
  assert.equal(old.parts.some((p) => ["arm", "bladeArms"].includes(p.id)), false, "no longer body parts");
  assert.deepEqual(legsOf(old).map((l) => l.end), ["foot_hoof_2"]);
  assert.deepEqual(armsOf(old).map((l) => l.end), ["hand_claw_1", "hand_blade_3"]);
  assert.equal(armsOf(old)[0].angle, 1.4, "mirrored pairs keep their flank");
  assert.ok(legsOf(old)[0].nodes.length >= 3, "legs become joints you can move");
});

test("eyes left at the old default spot move up onto the head", () => {
  const r = validateCreature({ ...creatureFromCell({ diet: "plant" }), parts: [{ id: "beak", t: 1, angle: 0 }, { id: "eyes", t: 0.86, angle: 0.75 }] });
  assert.deepEqual([r.parts[1].t, r.parts[1].angle], [0.92, 0.62]);
  const moved = validateCreature({ ...r, parts: [{ id: "eyes", t: 0.8, angle: 0.75 }] });
  assert.deepEqual([moved.parts[0].t, moved.parts[0].angle], [0.8, 0.75], "eyes the player placed stay put");
});
