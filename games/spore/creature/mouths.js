/**
 * Creature mouths: the one table that decides what a mouth means.
 *
 * The editor reads it to show stats, the stage reads it to resolve bites, meals and social rounds,
 * and the progression reads it to decide which mouths you have earned. Pure data and small helpers
 * (no THREE, no DOM) so it can be unit-tested.
 *
 * Every number is a multiplier on the creature's own baseline (1.0), so a mouth never replaces the
 * creature's levels (bite/sing/charm from the part database), it shapes them:
 *   bite    damage of each bite            rate    bites per second (cooldown = base / rate)
 *   social  how much a social move moves   eat     how much each food kind feeds you (0 = cannot eat it)
 *   reach   extra bite reach, in metres    special one named trick, resolved in stage.js
 *
 * Diet is derived from `eat`, never stored separately: a mouth that feeds on plants and not meat is
 * a herbivore mouth, and so on. A test keeps `diet` in parts.js in step with this.
 */

import { PARTDB, modernPartId } from "./partdb.js";

export const MOUTH_DIETS = ["plant", "meat", "omni"];
export const DIET_NAME = { plant: "Herbivore", meat: "Carnivore", omni: "Omnivore" };

/** What each special does, for the readout. Resolved in creature/stage.js. */
export const SPECIALS = {
  stagger: { name: "Clamp", text: "A bite staggers its target for a moment." },
  gulp: { name: "Devour", text: "Feeding restores extra health." },
  forage: { name: "Forager", text: "Every meal yields a little extra DNA." },
  lure: { name: "Lure", text: "Social rounds start warmer." },
  snatch: { name: "Snatch", text: "Picks up and eats food from further away." },
};

/**
 * @typedef {{ tier:number, bite:number, rate:number, social:number, eat:{plant:number, meat:number},
 *   reach:number, special:string|null }} MouthStats
 * tier 0..3 is the part's place in its row (the first to the fourth along).
 */
/** How each row of mouths differs, by level 1..4: bite speed, small talk, eating, reach and a trick. */
const TUNING = {
  fang: { rate: [1.3, 1.3, 1.25, 1.2], reach: [0, 0, 0, 0], special: [null, null, null, null] },
  hook: { rate: [1.0, 1.0, 0.9, 0.9], reach: [0, 0, 0.1, 0.2], special: [null, null, "stagger", "stagger"] },
  mandible: { rate: [1.0, 1.05, 1.05, 1.1], reach: [0, 0, 0, 0.1], special: [null, null, "gulp", "gulp"] },
  snuffler: { rate: [1.0, 1.0, 1.0, 1.0], reach: [0, 0, 0, 0], special: [null, "forage", "forage", "forage"] },
  bill: { rate: [1.0, 1.0, 1.0, 1.0], reach: [0, 0, 0, 0], special: [null, null, null, "lure"] },
  tongue: { rate: [1.1, 1.2, 1.2, 1.2], reach: [0.3, 0.6, 0.9, 1.2], special: [null, "snatch", "snatch", "snatch"] },
  tusker: { rate: [0.9, 0.85, 0.85, 0.8], reach: [0, 0, 0.2, 0.3], special: [null, null, "stagger", "stagger"] },
  nibbler: { rate: [1.0, 1.1, 1.2, 1.2], reach: [0, 0, 0, 0], special: [null, "forage", "forage", "forage"] },
  millstone: { rate: [0.9, 0.9, 0.85, 0.8], reach: [0, 0, 0, 0], special: [null, "forage", "forage", "forage"] },
  piper: { rate: [1.0, 1.0, 0.95, 0.9], reach: [0, 0, 0.3, 0.6], special: [null, "lure", "lure", "snatch"] },
};
const EAT = { plant: [1.0, 1.1, 1.2, 1.3], meat: [1.0, 1.1, 1.2, 1.3], omni: [0.8, 0.88, 0.96, 1.05] };

/** @type {Record<string, MouthStats>} */
export const MOUTH_STATS = {};
/** Mouth ids in database order, and the first mouth of each row. */
export const MOUTH_IDS = [];
export const STARTER_MOUTHS = [];
for (const p of PARTDB.filter((x) => x.slot === "mouth")) {
  const t = TUNING[p.row],
    i = p.level - 1;
  const eat = EAT[p.diet][i];
  MOUTH_STATS[p.id] = {
    tier: i,
    bite: 1, // damage comes from the bite level the part gives
    rate: t.rate[i],
    social: Math.round((0.8 + 0.1 * (p.abilities.sing || 1)) * 100) / 100,
    eat: { plant: p.diet === "meat" ? 0 : eat, meat: p.diet === "plant" ? 0 : eat },
    reach: t.reach[i],
    special: t.special[i],
  };
  MOUTH_IDS.push(p.id);
  if (i === 0) STARTER_MOUTHS.push(p.id);
}

export const isMouth = (id) => id in MOUTH_STATS;
/** Stats for a mouth id, or null for anything that is not a mouth. */
export const mouthStats = (id) => MOUTH_STATS[id] || MOUTH_STATS[modernPartId(id)] || null;

/** Diet a mouth allows: what it can feed on. */
export function dietOfStats(s) {
  if (!s) return "omni";
  const plant = s.eat.plant > 0,
    meat = s.eat.meat > 0;
  return plant && meat ? "omni" : meat ? "meat" : "plant";
}
export const mouthDiet = (id) => dietOfStats(mouthStats(id));
export const mouthsOfDiet = (diet) => MOUTH_IDS.filter((id) => mouthDiet(id) === diet);

/** What a mouth gives for a kind of food ("plant" | "meat"): the feeding multiplier, 0 if it cannot eat it. */
export const feedsOn = (id, kind) => mouthStats(id)?.eat[kind === "meat" ? "meat" : "plant"] ?? 0;

/** Seconds between bites with this mouth, given the base cooldown. */
export const biteCooldown = (id, base) => base / (mouthStats(id)?.rate || 1);

/* ---- readouts ------------------------------------------------------------------------------- */

/** The rows the editor shows for a mouth, as [key, label, value, unit-less number for comparison]. */
export const MOUTH_ROWS = [
  ["bite", "Bite damage", (s) => s.bite],
  ["rate", "Bite speed", (s) => s.rate],
  ["social", "Social", (s) => s.social],
  ["plant", "Plant eating", (s) => s.eat.plant],
  ["meat", "Meat eating", (s) => s.eat.meat],
  ["reach", "Reach", (s) => s.reach],
];
/** Rows with the value for a mouth. */
export function mouthRows(id) {
  const s = mouthStats(id);
  return s ? MOUTH_ROWS.map(([key, label, get]) => ({ key, label, value: get(s) })) : [];
}
/** Per-row change from the mouth `from` to the mouth `to`. Positive = better. */
export function compareMouths(from, to) {
  const a = mouthRows(from),
    b = mouthRows(to);
  return b.map((row, i) => ({ ...row, from: a[i]?.value ?? 0, delta: row.value - (a[i]?.value ?? 0) }));
}
/** Formats a multiplier as a percentage of baseline: 1.35 → "135%". */
export const pct = (v) => Math.round(v * 100) + "%";
/** Reach reads in metres. */
export const rowText = (key, v) => (key === "reach" ? (v ? "+" + v.toFixed(1) + " m" : "None") : v === 0 && (key === "plant" || key === "meat") ? "Can't eat" : pct(v));
