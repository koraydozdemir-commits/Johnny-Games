import test from "node:test";
import assert from "node:assert/strict";
import { STEPS, COLONY_COST } from "../space/home.js";

const ctx = (o = {}) => ({ S: { starId: 1046, drive: 0, cleared: new Set() }, homeId: 1046, colonies: [], maxOre: 0, maxSpecimens: 0, any: () => false, met: () => false, ...o });

test("home's requests are unique, paid, and start with nothing done", () => {
  assert.equal(new Set(STEPS.map((s) => s.id)).size, STEPS.length);
  for (const s of STEPS) assert.ok(s.pay > 0 && s.ask.length > 10);
  assert.ok(STEPS.every((s) => s.done(ctx()) === false));
});

test("each request completes on its own action", () => {
  const by = (id) => STEPS.find((s) => s.id === id);
  assert.ok(by("sample").done(ctx({ maxSpecimens: 1 })));
  assert.ok(by("ore").done(ctx({ maxOre: 5 })));
  assert.ok(by("away").done(ctx({ S: { starId: 7, drive: 0, cleared: new Set() } })));
  assert.ok(by("contact").done(ctx({ met: () => true })));
  assert.ok(by("drive").done(ctx({ S: { starId: 1046, drive: 1, cleared: new Set() } })));
  assert.ok(by("pirates").done(ctx({ S: { starId: 1046, drive: 0, cleared: new Set([3]) } })));
  assert.ok(by("colony").done(ctx({ colonies: ["1:a"] })));
  assert.ok(by("route").done(ctx({ any: (f) => f({ route: true }) })));
  assert.ok(by("ally").done(ctx({ any: (f) => f({ allied: true }) })));
});

test("a colony is affordable from what the early requests pay", () => {
  const early = STEPS.slice(0, 4).reduce((a, s) => a + s.pay, 40);
  assert.ok(early >= COLONY_COST.credits);
});
