/**
 * The part database: every creature part, with a permanent id, assembled from the rows in parts/.
 *
 * Ids are `<section>_<row>_<level>`, e.g. `mouth_fang_3` (Saber Jaws). They are permanent: saves, the
 * Sporepedia and shared creations refer to parts by id, so an id is never renamed, reused or removed,
 * and a part's model must always draw the same shape for the same id. New rows go at the end of a
 * section; a changed look means a new row, not an edit. `tests/partdb.test.mjs` fingerprints every
 * model so an accidental change is caught.
 *
 * Levels are 1..4 and only ever shown to the player as "the next one along": never as numbers.
 */
import { SECTION_ROWS } from "./parts/index.js";

/** Bump when parts are added (never when numbers are only tuned). */
export const PARTDB_VERSION = 1;

/** Per section: the id prefix, the editor category, and the slot a row uses unless it says otherwise. */
const SECTIONS = {
  mouths: { prefix: "mouth", category: "mouth", slot: "mouth" },
  senses: { prefix: "sense", category: "senses", slot: "eye" },
  hands: { prefix: "hand", category: "graspers", slot: "hand" },
  feet: { prefix: "foot", category: "feet", slot: "foot" },
  weapons: { prefix: "weapon", category: "weapons", slot: "side" },
  details: { prefix: "detail", category: "details", slot: "back" },
};
/** Ears sit on the head, beside the eyes. */
const EAR_ROWS = new Set(["feelers", "leafear", "bat", "tuft"]);
export const SECTION_KEYS = Object.keys(SECTIONS);

export const partId = (section, row, level) => `${SECTIONS[section].prefix}_${row}_${level}`;

/** @typedef {{id:string, name:string, desc:string, slot:string, rear?:boolean, section:string, group:string, row:string, level:number, diet?:string, cost:number, abilities:Record<string,number>, model:(color:number)=>object[]}} PartDef */
/** @type {PartDef[]} */
export const PARTDB = [];
/** Rows in order, per section: [{ id, parts: [id x4], diet? }] */
export const ROWS = Object.fromEntries(SECTION_KEYS.map((k) => [k, []]));

for (const group of SECTION_KEYS) {
  const info = SECTIONS[group];
  for (const row of SECTION_ROWS[group]) {
    const slot = group === "senses" && EAR_ROWS.has(row.id) ? "ear" : row.slot || info.slot;
    const ids = [];
    for (let i = 0; i < 4; i++) {
      const id = partId(group, row.id, i + 1);
      ids.push(id);
      PARTDB.push({
        id,
        name: row.names[i],
        desc: row.desc[i],
        slot,
        section: info.category,
        group,
        row: row.id,
        level: i + 1,
        ...(row.diet ? { diet: row.diet } : {}),
        ...(row.rear ? { rear: true } : {}),
        cost: row.cost[i],
        abilities: { ...row.ab[i] },
        model: (color) => row.model(color, i),
      });
    }
    ROWS[group].push({ id: row.id, parts: ids, ...(row.diet ? { diet: row.diet } : {}) });
  }
}

const BY_ID = new Map(PARTDB.map((p) => [p.id, p]));

/**
 * What the first version of the creature stage called its parts, and what they became. Old saves and
 * shared creatures keep working: anything that reads a record maps old ids with `modernPartId`.
 * Diets are preserved (a herbivore stays a herbivore).
 */
export const LEGACY_PART_IDS = {
  // mouths
  beak: "mouth_nibbler_1", grinder: "mouth_millstone_1", shears: "mouth_nibbler_2", fluteBeak: "mouth_piper_1", trunk: "mouth_piper_3",
  jaws: "mouth_fang_1", fangs: "mouth_fang_2", snapper: "mouth_hook_2", tuskMaw: "mouth_fang_3", mandibles: "mouth_mandible_3",
  snout: "mouth_snuffler_1", bill: "mouth_bill_2", crusher: "mouth_tusker_2", tongue: "mouth_tongue_2", sawBeak: "mouth_tusker_3",
  // senses
  eyes: "sense_lantern_1", stalkEyes: "sense_periscope_1", bugEyes: "sense_mosaic_2", doeEyes: "sense_dazzle_2", antennae: "sense_feelers_2", ears: "sense_leafear_2",
  // hands
  paw: "hand_nimble_1", claws: "hand_claw_1", pincers: "hand_pincer_2", bladeArms: "hand_blade_3", graspers: "hand_mitt_2",
  // weapons and details
  tentacles: "detail_frill_2", venomSac: "weapon_spitter_2", acidGland: "weapon_spitter_4", wings: "detail_wings_2", fanFins: "detail_fins_2",
  spines: "weapon_spines_1", quills: "weapon_spines_2", horns: "weapon_horn_2", antlers: "weapon_horn_4", frill: "detail_frill_2", sail: "detail_sail_2",
  crest: "detail_crest_2", glowOrbs: "detail_glow_2", shell: "weapon_plates_2", plates: "weapon_plates_1", knobs: "detail_gems_1",
  tailClub: "weapon_club_2", stinger: "weapon_stinger_2", plumeTail: "detail_plumes_2", fanTail: "detail_plumes_4", rattleTail: "detail_plumes_1",
  // feet
  pads: "foot_hoof_1", hooves: "foot_hoof_3", talons: "foot_talon_2", webbed: "foot_webbed_2", stompers: "foot_stomper_2",
};
/** A current part id for any id, old or new; null if it is neither. */
export const modernPartId = (id) => (BY_ID.has(id) ? id : LEGACY_PART_IDS[id] || null);
/** A part by id (old ids resolve to what they became). */
export const partById = (id) => BY_ID.get(modernPartId(id)) || null;

/** The next part along in the same row, or null at the end of the row. */
export const nextInRow = (id) => {
  const p = BY_ID.get(id);
  return p && p.level < 4 ? BY_ID.get(`${SECTIONS[p.group].prefix}_${p.row}_${p.level + 1}`) : null;
};
/** The first part of a row. */
export const rowStart = (group, row) => BY_ID.get(partId(group, row, 1));
