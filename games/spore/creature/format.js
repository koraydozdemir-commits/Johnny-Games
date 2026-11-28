/**
 * Creature record v1: everything needed to build, save and hand on a land creature.
 *
 * {
 *   format, version, name,
 *   colors: { base, belly, pattern, accent }, pattern,
 *   spine: [{ x, y, r }]   tail to head, side profile (x forward, y up), radius per vertebra
 *   limbs: [{ t, angle, splay, nodes: [{ x, y, r }], end }] legs, arms, tails and tentacles are all the same
 *          thing: a jointed chain (see limbs.js) that ends in a foot, a hand or nothing. One mirrored pair per
 *          entry (a single limb when it sits on the top or belly line).
 *   parts: [{ id, t, angle, scale, roll, solo? }] angle around the body: 0 top, +-PI/2 flanks, PI belly;
 *          off-midline parts mirror (a twin on the other flank) unless solo is true (one-sided, for
 *          asymmetric designs; the twin is only a look, so abilities are the same either way).
 *          roll turns a part about its own axis.
 * }
 * Pure data: no THREE, no DOM.
 */
import { LEGACY_ARM_HANDS, STARTER_CREATURE_PARTS, creaturePart, modernPartId } from "./parts.js";
import { ARM_ANGLE_DEFAULT, LEG_ANGLE, LIMB, armNodes, legNodes, limbGrounded, limbRole, validateLimb } from "./limbs.js";

export const CREATURE_FORMAT = "johnny-spore-creature";
export const CREATURE_VERSION = 1;
export const CREATURE_SAVE_KEY = "johnny-spore-creature-stage";
/** Parts a creature can carry at a brain level: a growing budget (8 at first, the full 14 by brain 4). */
export const partsLimit = (brain) => Math.min(14, 6 + 2 * Math.max(1, brain || 1));
export const LIMITS = { minNodes: 3, maxNodes: 8, minR: 0.18, maxR: 0.95, maxLimbs: LIMB.maxLimbs, maxLimbNodes: LIMB.maxNodes, maxParts: 14 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);
/** Blend two 0xRRGGBB colours. */
export function mixHex(a, b, t) {
  const ch = (c, s) => (c >> s) & 255;
  const m = (s) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}
/** A belly colour that suits a body colour: paler and warmer, like most animals. */
export const defaultBelly = (base) => mixHex(base, 0xfff0d6, 0.55);

/** The cell crawls out of the water: its spine, colours and diet become a four-legged creature. */
export function creatureFromCell(cell, name) {
  const nodes = [...(cell?.body?.nodes || [])].sort((a, b) => a.x - b.x);
  const src = nodes.length >= 2 ? nodes : [{ x: -1, r: 0.4 }, { x: 0, r: 0.6 }, { x: 1, r: 0.4 }];
  const minX = src[0].x,
    maxX = src[src.length - 1].x,
    span = Math.max(0.5, maxX - minX);
  // Re-space to 5 vertebrae across a 3-unit body, keeping the cell's girth profile.
  const spine = [];
  for (let i = 0; i < 5; i++) {
    const u = i / 4,
      x = minX + span * u;
    let r = src[0].r;
    for (let k = 0; k < src.length - 1; k++) if (x >= src[k].x && x <= src[k + 1].x) r = src[k].r + ((x - src[k].x) / Math.max(1e-6, src[k + 1].x - src[k].x)) * (src[k + 1].r - src[k].r);
    if (x >= maxX) r = src[src.length - 1].r;
    spine.push({ x: -1.5 + 3 * u, y: Math.sin(u * Math.PI) * 0.2 + (u > 0.8 ? 0.15 : 0), r: clamp(r * 0.9, 0.25, 0.8) });
  }
  const diet = cell?.diet === "meat" ? "meat" : cell?.diet === "omni" ? "omni" : "plant";
  const [mouth, eyes, foot] = STARTER_CREATURE_PARTS[diet];
  const leg = (t) => ({ t, angle: LEG_ANGLE, splay: -0.12, nodes: legNodes(1.1, 0), end: foot });
  const hadSpikes = (cell?.parts || []).some((p) => p.id === "spike");
  const parts = [
    { id: mouth, t: 1, angle: 0 },
    { id: eyes, t: 0.92, angle: 0.62 },
  ];
  if (hadSpikes) parts.push({ id: "weapon_spines_1", t: 0.5, angle: 0 });
  return validateCreature({
    format: CREATURE_FORMAT,
    version: CREATURE_VERSION,
    name: name || cell?.name || "Karlets",
    colors: { ...(cell?.colors || { base: 0x3be0d8, pattern: 0x9df6ee, accent: 0xffedbc }) },
    pattern: cell?.body?.pattern || "speckle",
    spine,
    limbs: [leg(0.3), leg(0.72)],
    parts,
  });
}

/** Clamp and repair a record so the builder can always draw it. */
export function validateCreature(raw) {
  const r = JSON.parse(JSON.stringify(raw || {}));
  r.format = CREATURE_FORMAT;
  r.version = CREATURE_VERSION;
  r.name = String(r.name || "Karlets").slice(0, 22);
  const c = r.colors || {};
  const base = num(c.base, 0x3be0d8) & 0xffffff;
  r.colors = { base, belly: num(c.belly, defaultBelly(base)) & 0xffffff, pattern: num(c.pattern, 0x9df6ee) & 0xffffff, accent: num(c.accent, 0xffedbc) & 0xffffff };
  r.pattern = r.pattern || "speckle";
  r.spine = (Array.isArray(r.spine) ? r.spine : []).filter((n) => Number.isFinite(n?.x)).sort((a, b) => a.x - b.x);
  while (r.spine.length < LIMITS.minNodes) r.spine.push({ x: (r.spine.at(-1)?.x ?? -1) + 1, y: 0, r: 0.45 });
  r.spine = r.spine.slice(0, LIMITS.maxNodes).map((n) => ({ x: clamp(n.x, -3, 3), y: clamp(n.y || 0, -1, 1.5), r: clamp(n.r || 0.4, LIMITS.minR, LIMITS.maxR) }));
  // Older records kept legs (one foot for all) and arms (a hand each) apart: both become limbs.
  const oldParts = Array.isArray(r.parts) ? r.parts : [];
  const legacyArms = oldParts
    .filter((p) => p && LEGACY_ARM_HANDS[p.id])
    .map((p) => ({ t: p.t, angle: p.angle, length: 0.9 * clamp(num(p.scale, 1), 0.6, 1.6), bend: p.bend, hand: LEGACY_ARM_HANDS[p.id] }));
  if (!Array.isArray(r.limbs)) {
    const foot = creaturePart(r.foot)?.slot === "foot" ? modernPartId(r.foot) : STARTER_CREATURE_PARTS.omni[2];
    const legs = (Array.isArray(r.legs) ? r.legs : []).slice(0, 3).map((l) => ({
      t: l.t,
      angle: LEG_ANGLE,
      splay: -0.12,
      nodes: legNodes(clamp(num(l.length, 1), 0.5, 2.2), clamp(num(l.bend, 0), -1, 1)),
      end: foot,
    }));
    const arms = [...(Array.isArray(r.arms) ? r.arms : []), ...legacyArms].slice(0, 2).map((a) => {
      const len = clamp(num(a?.length, 1), 0.5, 1.8);
      return {
        t: a?.t,
        angle: clamp(Math.abs(num(a?.angle, ARM_ANGLE_DEFAULT)), 0.55, 2.5),
        splay: 0.32,
        nodes: armNodes(len, clamp(num(a?.bend, 0), -1, 1)),
        end: a?.hand === null ? null : creaturePart(a?.hand)?.slot === "hand" || creaturePart(a?.hand)?.slot === "foot" ? modernPartId(a.hand) : "hand_nimble_1",
      };
    });
    r.limbs = [...legs, ...arms];
  }
  r.limbs = r.limbs.slice(0, LIMB.maxLimbs).map(validateLimb);
  delete r.legs;
  delete r.arms;
  delete r.foot;
  const seenMouth = { v: false };
  r.parts = oldParts
    .filter((p) => p && !LEGACY_ARM_HANDS[p.id] && creaturePart(p.id) && !["foot", "hand"].includes(creaturePart(p.id).slot))
    .filter((p) => {
      if (creaturePart(p.id).slot !== "mouth") return true;
      if (seenMouth.v) return false;
      return (seenMouth.v = true);
    })
    .slice(0, LIMITS.maxParts)
    // Eyes left at the old default spot (behind the head's bulge) move to the new one, up front.
    .map((p) => (creaturePart(p.id).slot === "eye" && p.t === 0.86 && p.angle === 0.75 ? { ...p, t: 0.92, angle: 0.62 } : p))
    .map((p) => ({
      id: modernPartId(p.id),
      t: clamp(num(p.t, 0.5), 0, 1),
      angle: clamp(num(p.angle, 0), -Math.PI, Math.PI),
      scale: clamp(num(p.scale, 1), 0.6, 1.6),
      roll: clamp(num(p.roll, 0), -Math.PI, Math.PI),
      ...(p.solo === true ? { solo: true } : {}),
    }));
  return r;
}

/** Part ids in use: the parts and what every limb ends in, for ability totals and costs. */
export const creaturePartIds = (r) => [...r.parts.map((p) => p.id), ...new Set((r.limbs || []).map((l) => l.end).filter(Boolean))];
export const limbsOf = (r) => r.limbs || [];
/** Limbs that end in a foot (legs), in a hand (arms) and in nothing (tails, tentacles). */
export const legsOf = (r) => limbsOf(r).filter((l) => limbRole(l) === "leg");
export const armsOf = (r) => limbsOf(r).filter((l) => limbRole(l) === "arm");
export const tailsOf = (r) => limbsOf(r).filter((l) => limbRole(l) === "tail");
/** Legs that reach the ground and carry the body: how many pairs, for movement and the jump. */
export const walkersOf = (r) => limbsOf(r).filter(limbGrounded);

export const creatureToJson = (r) => JSON.stringify(validateCreature(r));
export function creatureFromJson(text) {
  try {
    return validateCreature(JSON.parse(text));
  } catch (e) {
    return null;
  }
}
