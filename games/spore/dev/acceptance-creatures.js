/**
 * Acceptance creatures: designs the Creature Creator must be able to build with its ordinary
 * controls (spine handles and their numbers, the limb list and its numbers, the parts catalogue and
 * the paint schemes). dev/build-creatures.mjs builds each one in the real editor and photographs it;
 * tests/acceptance-creatures.test.mjs checks the designs stay valid.
 *
 * Spine: [x, y, girth, width] per vertebra, tail first. Limbs: a preset (the editor's starting shape),
 * where it grows (t 0 tail .. 1 head, angle in degrees from the back: 90 the flank, 180 the belly),
 * how far it leans out, and each bone as [length, direction in degrees (0 down, 90 forward,
 * 180 up, -90 back), thickness at its far end]. Parts: [id, t, angle in degrees, size, turn in degrees].
 */
import { chain } from "../creature/limbs.js";
import { CREATURE_PRESETS } from "../editor/color.js";

export const ACCEPTANCE = [
  {
    key: "human",
    name: "Human",
    scheme: "Fawn",
    spine: [
      [0, 0, 0.33, 1.3],
      [0.02, 0.45, 0.3, 1.15],
      [0, 0.92, 0.4, 1.45],
      [0.02, 1.32, 0.14, 1],
      [0.05, 1.66, 0.29, 0.9],
    ],
    limbs: [
      { preset: "long", t: 0.04, angle: 100, splay: -4, root: 0.15, bones: [[0.95, 4, 0.12], [0.92, -6, 0.085], [0.12, 40, 0.07]], end: "foot_sprinter_1" },
      { preset: "arms", t: 0.66, angle: 92, splay: 10, root: 0.11, bones: [[0.62, 8, 0.09], [0.55, 18, 0.07]], end: "hand_nimble_3" },
    ],
    parts: [
      ["mouth_snuffler_1", 0.93, 180, 0.55, 0],
      ["sense_dazzle_1", 0.97, 150, 0.75, 0],
      ["sense_leafear_1", 0.95, 95, 0.6, 0],
    ],
  },
  {
    key: "bird",
    name: "Bird",
    scheme: "Parrot",
    spine: [
      [-0.95, 0.3, 0.26, 1],
      [-0.35, 0.55, 0.42, 1.1],
      [0.25, 0.8, 0.38, 1.05],
      [0.55, 1.3, 0.16, 1],
      [0.82, 1.62, 0.24, 1],
    ],
    limbs: [{ preset: "bent", t: 0.33, angle: 115, splay: -2, root: 0.11, bones: [[0.5, 55, 0.08], [0.6, -30, 0.055], [0.3, 20, 0.05]], end: "foot_talon_1" }],
    parts: [
      ["mouth_hook_1", 1, 0, 1, 0],
      ["sense_hunter_1", 0.96, 125, 0.8, 0],
      ["detail_wings_3", 0.5, 70, 1.5, 0],
      ["detail_plumes_3", 0.02, 0, 1.4, 0],
    ],
  },
  {
    key: "kangaroo",
    name: "Kangaroo",
    scheme: "Fawn",
    spine: [
      [-0.65, 0.15, 0.4, 1.1],
      [-0.25, 0.65, 0.42, 1.05],
      [0.05, 1.12, 0.32, 1],
      [0.22, 1.45, 0.16, 1],
      [0.55, 1.7, 0.25, 0.95],
    ],
    limbs: [
      { preset: "bent", t: 0.1, angle: 105, splay: 2, root: 0.2, bones: [[0.6, 70, 0.14], [0.65, -45, 0.09], [0.55, 80, 0.07]], end: "foot_spring_1" },
      { preset: "stubArms", t: 0.62, angle: 125, splay: 12, root: 0.08, bones: [[0.35, 30, 0.06], [0.3, 70, 0.05]], end: "hand_nimble_1" },
      { preset: "longTail", t: 0, angle: 0, splay: 0, root: 0.2, bones: [[0.6, -125, 0.16], [0.6, -110, 0.12], [0.55, -100, 0.09], [0.5, -95, 0.06], [0.4, -92, 0.04]], end: null },
    ],
    parts: [
      ["mouth_snuffler_1", 1, 0, 0.9, 0],
      ["sense_dazzle_1", 0.95, 125, 0.8, 0],
      ["sense_leafear_3", 0.97, 40, 1.3, 0],
    ],
  },
  {
    key: "centaur",
    name: "Centaur",
    scheme: "Leopard",
    spine: [
      [-1.5, 0, 0.34, 1],
      [-0.6, 0.06, 0.45, 1.05],
      [0.3, 0.06, 0.44, 1.05],
      [0.85, 0.38, 0.33, 1.1],
      [1.0, 0.98, 0.36, 1.35],
      [1.02, 1.38, 0.14, 1],
      [1.06, 1.7, 0.27, 0.9],
    ],
    limbs: [
      { preset: "walker", t: 0.1, angle: 110, splay: -4, root: 0.17, bones: [[0.55, 15, 0.12], [0.55, -20, 0.08], [0.3, 5, 0.07]], end: "foot_cloven_1" },
      { preset: "walker", t: 0.4, angle: 110, splay: -4, root: 0.16, bones: [[0.55, 5, 0.11], [0.55, -10, 0.08], [0.3, 5, 0.07]], end: "foot_cloven_1" },
      { preset: "arms", t: 0.72, angle: 92, splay: 12, root: 0.11, bones: [[0.6, 12, 0.09], [0.55, 40, 0.07]], end: "hand_nimble_3" },
      { preset: "tail", t: 0, angle: 0, splay: 0, root: 0.12, bones: [[0.5, -135, 0.1], [0.5, -150, 0.07], [0.45, -160, 0.05], [0.35, -165, 0.03]], end: null },
    ],
    parts: [
      ["mouth_snuffler_1", 0.92, 180, 0.55, 0],
      ["sense_dazzle_1", 0.96, 150, 0.75, 0],
      ["sense_leafear_1", 0.94, 95, 0.6, 0],
    ],
  },
  {
    key: "spider",
    name: "Spider",
    scheme: "Nightshade",
    spine: [
      [-1.25, 0.45, 0.5, 1.1],
      [-0.65, 0.5, 0.56, 1.1],
      [-0.12, 0.38, 0.22, 1],
      [0.35, 0.36, 0.38, 1.15],
      [0.78, 0.33, 0.28, 1.1],
    ],
    // Eight legs fanned out sideways (a strong lean out), front pairs reaching forward, back pairs back.
    limbs: [0.52, 0.62, 0.72, 0.82].map((t, i) => ({
      preset: "spindly",
      t,
      angle: 100,
      splay: 64,
      root: 0.075,
      bones: [[0.75, [-55, -20, 15, 50][i], 0.06], [0.8, [-30, -10, 8, 28][i], 0.045], [0.45, [-12, -4, 4, 12][i], 0.03]],
      end: "foot_climber_1",
    })),
    parts: [
      ["mouth_mandible_1", 1, 0, 1, 0],
      ["sense_mosaic_1", 0.92, 40, 0.8, 0],
      ["weapon_spines_1", 0.2, 0, 1, 0],
    ],
  },
  {
    key: "snake",
    name: "Snake",
    scheme: "Reef",
    spine: [
      [-3, 0, 0.12, 1],
      [-2.1, 0.02, 0.18, 1.1],
      [-1.2, 0, 0.24, 1.15],
      [-0.3, 0.02, 0.26, 1.15],
      [0.6, 0, 0.25, 1.15],
      [1.5, 0.02, 0.22, 1.1],
      [2.3, 0.2, 0.2, 1.05],
      [2.7, 0.62, 0.27, 1.25],
    ],
    limbs: [],
    parts: [
      ["mouth_fang_1", 1, 0, 0.9, 0],
      ["sense_hunter_1", 0.96, 60, 0.75, 0],
    ],
  },
  {
    key: "crab",
    name: "One-clawed crab",
    scheme: "Ember",
    photo: { yaw: 0.35, pitch: 0.3, dist: 12 },
    spine: [
      [-0.65, 0.35, 0.34, 1.8],
      [-0.1, 0.4, 0.42, 1.8],
      [0.45, 0.36, 0.34, 1.7],
    ],
    limbs: [
      ...[0.25, 0.45, 0.65].map((t, i) => ({ preset: "spindly", t, angle: 100, splay: 35, root: 0.08, bones: [[0.45, 150 - i * 15, 0.07], [0.6, 20 - i * 15, 0.05], [0.45, -5 - i * 8, 0.035]], end: "foot_climber_1" })),
      { preset: "longArms", t: 0.88, angle: 80, splay: 30, solo: true, root: 0.13, bones: [[0.5, 120, 0.11], [0.45, 95, 0.1], [0.25, 80, 0.11]], end: "hand_pincer_3" },
    ],
    parts: [
      ["mouth_mandible_1", 1, 0, 0.8, 0],
      ["sense_periscope_1", 0.9, 40, 1, 0],
    ],
  },
  {
    key: "longneck",
    name: "Long-neck",
    scheme: "Glacier",
    spine: [
      [-2.6, 0.5, 0.16, 1],
      [-1.7, 0.6, 0.38, 1.05],
      [-0.8, 0.72, 0.7, 1.2],
      [0.1, 0.78, 0.66, 1.2],
      [0.85, 1.1, 0.34, 1],
      [1.3, 1.9, 0.22, 1],
      [1.6, 2.75, 0.18, 1],
      [2.1, 3.15, 0.25, 1],
    ],
    limbs: [
      { preset: "walker", t: 0.28, angle: 115, splay: -6, root: 0.26, bones: [[0.6, 10, 0.22], [0.6, -8, 0.19], [0.2, 0, 0.18]], end: "foot_stomper_1" },
      { preset: "walker", t: 0.5, angle: 115, splay: -6, root: 0.25, bones: [[0.6, 5, 0.21], [0.6, -5, 0.18], [0.2, 0, 0.17]], end: "foot_stomper_1" },
    ],
    parts: [
      ["mouth_nibbler_1", 1, 0, 0.8, 0],
      ["sense_lantern_1", 0.96, 70, 0.8, 0],
      ["weapon_plates_1", 0.4, 0, 1.2, 0],
    ],
  },
];

const rad = (d) => (d * Math.PI) / 180;
/** The creature record a recipe describes (what the editor should end up holding). */
export function recipeRecord(c) {
  const scheme = CREATURE_PRESETS.find((p) => p.name === c.scheme);
  return {
    name: c.name.replace(/[^A-Za-z -]/g, "").slice(0, 22),
    colors: { ...scheme.colors },
    pattern: scheme.pattern,
    spine: c.spine.map(([x, y, r, w]) => ({ x, y, r, ...(Math.abs(w - 1) > 1e-3 ? { w } : {}) })),
    limbs: c.limbs.map((l) => ({
      t: l.t,
      angle: rad(l.angle),
      splay: rad(l.splay),
      nodes: chain(
        l.root,
        l.bones.map(([len, dir, r]) => [len, rad(dir), r]),
      ),
      end: l.end,
      ...(l.solo ? { solo: true } : {}),
    })),
    parts: c.parts.map(([id, t, angle, scale, roll]) => ({ id, t, angle: rad(angle), scale, roll: rad(roll) })),
  };
}
