import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMB, LIMB_PRESETS, limbFromPreset, limbGrounded, limbPaired, limbRole, reachDown, scaleNodes, validateLimb } from "../creature/limbs.js";
import { creatureFromCell, tailsOf, validateCreature, walkersOf } from "../creature/format.js";

test("every preset is a valid limb whose role follows its end", () => {
  for (const p of LIMB_PRESETS) {
    const l = limbFromPreset(p);
    assert.deepEqual(validateLimb(l).nodes.map((n) => [n.x, n.y]), l.nodes.map((n) => [n.x, n.y]), p.id + " is already valid");
    assert.ok(l.nodes.length >= LIMB.minNodes && l.nodes.length <= LIMB.maxNodes, p.id);
    assert.equal(limbRole(l), p.end === "foot" ? "leg" : p.end === "hand" ? "arm" : "tail", p.id);
  }
});

test("the same limb is a leg, an arm or a tail depending on its end", () => {
  const l = limbFromPreset("walker");
  assert.equal(limbRole(l), "leg");
  assert.equal(limbRole({ ...l, end: "hand_claw_1" }), "arm");
  assert.equal(limbRole({ ...l, end: null }), "tail");
});

test("limbs near the midline are single; off to the side they come in pairs", () => {
  assert.equal(limbPaired(limbFromPreset("tail")), false);
  assert.equal(limbPaired(limbFromPreset("walker")), true);
  assert.equal(validateLimb({ ...limbFromPreset("walker"), angle: 0.1 }).angle, 0, "snaps onto the top line");
});

test("a leg grounds the body only when it hangs below its root", () => {
  assert.ok(limbGrounded(limbFromPreset("walker")));
  assert.ok(reachDown(limbFromPreset("long").nodes) > reachDown(limbFromPreset("stubby").nodes));
  const rec = validateCreature({ ...creatureFromCell({ diet: "plant" }), limbs: [limbFromPreset("tail"), limbFromPreset("arms")] });
  assert.equal(walkersOf(rec).length, 0, "no feet: crawls");
  assert.equal(tailsOf(rec).length, 1);
});

test("joints cannot pile up or leave reach, and scaling keeps thickness in range", () => {
  const l = validateLimb({ t: 0.5, angle: 2, nodes: [{ x: 0, y: 0, r: 0.1 }, { x: 0.01, y: 0, r: 0.1 }, { x: 9, y: -9, r: 5 }] });
  assert.equal(l.nodes.length, 2, "a joint on top of the root is dropped");
  assert.ok(Math.abs(l.nodes[1].x) <= LIMB.maxReach && l.nodes[1].r <= LIMB.maxR);
  const big = scaleNodes(limbFromPreset("walker").nodes, 2, 9);
  assert.ok(big.slice(1).every((n) => n.r <= LIMB.maxR));
});
