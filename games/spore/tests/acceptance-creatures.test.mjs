/**
 * The editor-control update: a free spine (upright bodies, necks), body width, one-sided limbs,
 * bigger and smaller parts, and the acceptance creatures the Creature Creator must be able to build
 * (dev/build-creatures.mjs builds them in the real editor; here the designs themselves are checked).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { LIMITS, bendAt, repairSpine, validateCreature, walkersOf, armsOf, tailsOf } from "../creature/format.js";
import { limbSides, limbPaired } from "../creature/limbs.js";
import { movementOf } from "../creature/anatomy.js";
import { abilitiesOf } from "../creature/parts.js";
import { creaturePartIds } from "../creature/format.js";
import { ACCEPTANCE, recipeRecord } from "../dev/acceptance-creatures.js";

test("the spine can stand upright and curl into a neck, in the order it was drawn", () => {
  const upright = [
    { x: 0, y: 0, r: 0.3 },
    { x: 0.02, y: 0.5, r: 0.3 },
    { x: 0, y: 1, r: 0.4 },
    { x: 0.3, y: 1.6, r: 0.2 },
  ];
  const s = repairSpine(upright);
  assert.equal(s.length, 4, "nothing dropped");
  assert.deepEqual(
    s.map((n) => [n.x, n.y]),
    upright.map((n) => [n.x, n.y]),
    "not sorted front to back any more",
  );
  assert.ok(validateCreature({ spine: upright }).spine.every((n, i) => n.y === upright[i].y));
  assert.equal(LIMITS.maxY >= 3.5, true, "tall enough for a long neck");
});

test("the spine can't fold through itself or bunch up", () => {
  const folded = repairSpine([
    { x: 0, y: 0, r: 0.3 },
    { x: 1, y: 0, r: 0.3 },
    { x: 0.1, y: 0.05, r: 0.3 }, // straight back on itself
    { x: 2, y: 0, r: 0.3 },
  ]);
  for (let i = 1; i < folded.length - 1; i++) assert.ok(bendAt(folded[i - 1], folded[i], folded[i + 1]) <= LIMITS.maxBend);
  const bunched = repairSpine([
    { x: 0, y: 0, r: 0.3 },
    { x: 0.05, y: 0, r: 0.3 },
    { x: 1, y: 0, r: 0.3 },
    { x: 2, y: 0, r: 0.3 },
  ]);
  for (let i = 1; i < bunched.length; i++) assert.ok(Math.hypot(bunched[i].x - bunched[i - 1].x, bunched[i].y - bunched[i - 1].y) >= LIMITS.minGap);
  assert.ok(repairSpine([]).length >= LIMITS.minNodes, "an empty spine is repaired");
});

test("width is kept per vertebra and clamped; a round vertebra stores none", () => {
  const s = repairSpine([
    { x: 0, y: 0, r: 0.3, w: 1.5 },
    { x: 1, y: 0, r: 0.3, w: 9 },
    { x: 2, y: 0, r: 0.3, w: 1 },
  ]);
  assert.equal(s[0].w, 1.5);
  assert.equal(s[1].w, LIMITS.maxW);
  assert.equal("w" in s[2], false);
});

test("a limb can be one-sided; on the midline it stays single either way", () => {
  const one = validateCreature({ limbs: [{ t: 0.8, angle: 1.4, solo: true, nodes: [{ x: 0, y: 0, r: 0.1 }, { x: 0.5, y: -0.5, r: 0.08 }], end: "hand_pincer_3" }] }).limbs[0];
  assert.equal(one.solo, true);
  assert.equal(limbPaired(one), false);
  assert.deepEqual(limbSides(one), [1]);
  const mid = validateCreature({ limbs: [{ t: 0, angle: 0, solo: true, nodes: [{ x: 0, y: 0, r: 0.1 }, { x: -0.5, y: 0, r: 0.08 }], end: null }] }).limbs[0];
  assert.equal("solo" in mid, false);
  assert.deepEqual(limbSides(mid), [0]);
  assert.deepEqual(limbSides({ angle: 1.5 }), [1, -1]);
});

test("parts can be made much bigger or smaller than before", () => {
  const r = validateCreature({ parts: [{ id: "mouth_fang_1", t: 1, angle: 0, scale: 2.4 }, { id: "detail_wings_3", t: 0.5, angle: 1, scale: 0.45 }] });
  assert.equal(r.parts[0].scale, 2.4);
  assert.equal(r.parts[1].scale, 0.45);
  assert.equal(validateCreature({ parts: [{ id: "mouth_fang_1", scale: 9 }] }).parts[0].scale, LIMITS.maxScale);
});

const EXPECT = {
  human: { walkers: 1, arms: 1, plan: "biped" },
  bird: { walkers: 1, arms: 0, plan: "biped" },
  kangaroo: { walkers: 1, arms: 1, tails: 1, plan: "biped" },
  centaur: { walkers: 2, arms: 1, tails: 1, plan: "quadruped" },
  spider: { walkers: 4, arms: 0, plan: "manylegged" },
  snake: { walkers: 0, arms: 0, plan: "legless" },
  crab: { walkers: 3, arms: 1, plan: "hexapod" },
  longneck: { walkers: 2, arms: 0, plan: "quadruped" },
};
for (const c of ACCEPTANCE) {
  test(`acceptance creature: ${c.name}`, () => {
    const r = validateCreature(recipeRecord(c));
    assert.deepEqual(validateCreature(r), r, "a saved design loads back the same");
    assert.equal(r.spine.length, c.spine.length, "every vertebra kept");
    assert.equal(r.limbs.length, c.limbs.length, "every limb kept");
    assert.equal(r.parts.length, c.parts.length, "every part kept");
    assert.ok(r.parts.some((p) => p.id.startsWith("mouth_")), "it has a mouth");
    const e = EXPECT[c.key];
    assert.equal(walkersOf(r).length, e.walkers, "legs that reach the ground");
    assert.equal(armsOf(r).length, e.arms, "arms");
    if (e.tails) assert.equal(tailsOf(r).length, e.tails, "tails");
    assert.equal(movementOf(r, abilitiesOf(creaturePartIds(r))).plan, e.plan);
  });
}
test("the crab's claw is on one side only", () => {
  const r = validateCreature(recipeRecord(ACCEPTANCE.find((c) => c.key === "crab")));
  const claws = r.limbs.filter((l) => l.end === "hand_pincer_3");
  assert.equal(claws.length, 1);
  assert.deepEqual(limbSides(claws[0]), [1]);
});
test("the human and the bird stand upright; the long-neck's head is high", () => {
  const top = (k) => Math.max(...validateCreature(recipeRecord(ACCEPTANCE.find((c) => c.key === k))).spine.map((n) => n.y));
  assert.ok(top("human") > 1.5);
  assert.ok(top("bird") > 1.4);
  assert.ok(top("longneck") > 3);
});
