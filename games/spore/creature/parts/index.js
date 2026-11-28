/** Every part row, by section. The full database (ids, stats, costs) is assembled in ../partdb.js. */
import { MOUTH_ROWS } from "./mouths.js";
import { SENSE_ROWS } from "./senses.js";
import { HAND_ROWS } from "./hands.js";
import { FOOT_ROWS } from "./feet.js";
import { WEAPON_ROWS } from "./weapons.js";
import { DETAIL_ROWS } from "./details.js";
import { PART_STATS, dnaPrice, parseLevel } from "./stats.js";

const RAW = {
  mouths: MOUTH_ROWS,
  senses: SENSE_ROWS,
  hands: HAND_ROWS,
  feet: FOOT_ROWS,
  weapons: WEAPON_ROWS,
  details: DETAIL_ROWS,
};

/** Rows with their numbers attached: `base` (DNA), `ab[0..3]` (abilities) and `cost[0..3]` (DNA price). */
export const SECTION_ROWS = Object.fromEntries(
  Object.entries(RAW).map(([section, rows]) => [
    section,
    rows.map((row) => {
      const st = PART_STATS[section]?.[row.id];
      if (!st) throw new Error(`no stats for ${section}/${row.id}`);
      return { ...row, base: st.base, ab: st.levels.map(parseLevel), cost: st.levels.map((_, i) => dnaPrice(st.base, i)) };
    }),
  ]),
);
