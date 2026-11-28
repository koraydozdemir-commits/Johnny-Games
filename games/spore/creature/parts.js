/**
 * Creature Stage parts: what each part does (abilities 0..5) and how it looks.
 *
 * The parts themselves live in the part database (partdb.js, built from parts/): 240 parts in six
 * sections, ten rows of four. This file is the game-facing view of it.
 *
 * Abilities follow Spore's split. Combat: bite, strike, charge, spit. Social: sing, dance, charm,
 * pose. Plus speed, health, sight, hearing, sneak, jump and glide. A creature's level in an ability is
 * the best level any of its parts gives (not a sum), so one good part decides it. Nothing is free
 * except what a mouth gives (bite and sing): every other ability has to come from a part.
 *
 * Models are merged vertex-coloured meshes in a fixed convention: the attach point is the origin,
 * +x points outward from the body (forward for mouths), +y is up. The body builder orients them.
 */
import { mergePieces } from "../gfx/geom-utils.js";
import { LEGACY_PART_IDS, PARTDB, modernPartId, partById } from "./partdb.js";
import * as THREE from "three";

export const COMBAT = ["bite", "strike", "charge", "spit"];
export const SOCIAL = ["sing", "dance", "charm", "pose"];
export const ABILITY_INFO = {
  bite: { name: "Bite", icon: "🦷", kind: "combat" },
  strike: { name: "Strike", icon: "🗡", kind: "combat" },
  charge: { name: "Charge", icon: "💥", kind: "combat" },
  spit: { name: "Spit", icon: "💧", kind: "combat" },
  sing: { name: "Sing", icon: "🎵", kind: "social" },
  dance: { name: "Dance", icon: "💃", kind: "social" },
  charm: { name: "Charm", icon: "💗", kind: "social" },
  pose: { name: "Pose", icon: "✨", kind: "social" },
};
/** Body stats that aren't moves you aim at someone. */
export const STAT_INFO = {
  speed: { name: "Speed", icon: "💨" },
  health: { name: "Health", icon: "❤" },
  sight: { name: "Sight", icon: "👁" },
  hearing: { name: "Hearing", icon: "👂" },
  sneak: { name: "Sneak", icon: "👣" },
  jump: { name: "Jump", icon: "⤒" },
  glide: { name: "Glide", icon: "🕊" },
};
/** Icon for any ability or stat key. */
export const abilityIcon = (k) => ABILITY_INFO[k]?.icon || STAT_INFO[k]?.icon || "•";

/**
 * slot: where it attaches. mouth = head tip (one only) · eye / ear / head = on the head, mirrored ·
 * side = flank, mirrored · back = along the top · foot = end of every leg (one style
 * per creature) · hand = end of an arm (each arm pair has its own; a foot can go on an arm too).
 */
export const CREATURE_PARTS = PARTDB;
/**
 * The editor's part categories. "limbs" also holds the leg- and arm-pair cards the editor adds;
 * "graspers" are hands, which go on the ends of arms.
 */
export const PART_SECTIONS = [
  ["mouth", "Mouths"],
  ["senses", "Eyes & Ears"],
  ["limbs", "Arms & Legs"],
  ["graspers", "Hands"],
  ["feet", "Feet"],
  ["weapons", "Weapons"],
  ["details", "Details"],
];
/** A part by id. Ids from before the part database (beak, claws, ...) resolve to what they became. */
export const creaturePart = (id) => partById(id);
export { modernPartId };
/** Can go on the end of a limb: any grasper, or a foot. */
export const fitsLimbEnd = (id) => ["hand", "foot"].includes(creaturePart(id)?.slot);
/** Older saves had arms as single parts; these are the hands they become. */
export const LEGACY_ARM_HANDS = { arm: "hand_nimble_1", claws: "hand_claw_1", graspers: "hand_mitt_2", pincers: "hand_pincer_2", bladeArms: "hand_blade_3" };

/** What a new creature starts in: the mouth of its diet, plain eyes and plain feet. */
export const STARTER_CREATURE_PARTS = { plant: ["mouth_nibbler_1", "sense_lantern_1", "foot_hoof_1"], meat: ["mouth_fang_1", "sense_lantern_1", "foot_hoof_1"], omni: ["mouth_snuffler_1", "sense_lantern_1", "foot_hoof_1"] };
/** The hand every pair of arms starts with. */
export const DEFAULT_HAND = "hand_nimble_1";

/** Ability levels for a set of part ids: the best level per ability, capped at 5. Nothing is free. */
export function abilitiesOf(partIds) {
  const out = { bite: 0, strike: 0, charge: 0, spit: 0, sing: 0, dance: 0, charm: 0, pose: 0, speed: 0, health: 0, sight: 0, hearing: 0, sneak: 0, jump: 0, glide: 0 };
  for (const id of partIds) {
    const p = creaturePart(id);
    if (!p) continue;
    for (const [k, v] of Object.entries(p.abilities)) out[k] = Math.min(5, Math.max(out[k], v));
  }
  return out;
}
export const dietOfParts = (partIds) => creaturePart(partIds.find((id) => creaturePart(id)?.slot === "mouth"))?.diet || "omni";

const modelCache = new Map();
const SLOT_SIZE = { eye: 1.5, ear: 1.4, head: 1.35, back: 1.8, side: 1.5 };
/** A part's model geometry (shared, cached per colour). */
export function partGeometry(id, bodyColor = 0x7fb0d0) {
  const def = creaturePart(id);
  const key = (def?.id || id) + ":" + bodyColor;
  if (!modelCache.has(key)) {
    const g = mergePieces(def ? def.model(bodyColor) : [{ geometry: new THREE.SphereGeometry(0.12, 8, 6), color: 0xff00ff }]);
    // Models are drawn at a common size; on a whole body the small ones (eyes, ears, back and flank parts) read too tiny.
    const k = SLOT_SIZE[def?.slot] || 1;
    if (k !== 1) g.scale(k, k, k);
    g.userData.shared = true;
    modelCache.set(key, g);
  }
  return modelCache.get(key);
}
export { LEGACY_PART_IDS };
