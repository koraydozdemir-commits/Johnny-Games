/**
 * Which parts you may use, and how you get more. Pure functions over the part database.
 *
 * You start with the first part of the mouth rows that match your diet, and the first part of four
 * rows (types) in every other section. Fossils open the rest. A fossil does one of:
 *   - the next part along in a row you are wearing now (the better version of what you use), or
 *   - the first part of a row you have not got at all (a new kind of part),
 * half the time each. If the one it wanted is impossible it does the other; if neither is, it improves
 * a part you own but are not wearing; if everything is open you get DNA instead.
 */
import { makeRng } from "../cell-format.js";
import { LEGACY_PART_IDS, PARTDB, ROWS, SECTION_KEYS, modernPartId, nextInRow, partById, rowStart } from "./partdb.js";

/** Starter types every section must offer, so a fresh creature can always be built. */
const MUST_START = { senses: ["lantern"], hands: ["nimble"], feet: ["hoof"] };
export const STARTERS_PER_SECTION = 4;
export const FOSSIL_DNA = 25;

/** The ids you begin with, for a diet and a seed: the same every time. */
export function starterParts(seed, diet = "omni") {
  const out = new Set();
  const rng = makeRng(((seed | 0) ^ 0x9e3779b1) >>> 0);
  for (const row of ROWS.mouths) if (row.diet === diet) out.add(row.parts[0]);
  for (const group of SECTION_KEYS) {
    if (group === "mouths") continue;
    const rows = ROWS[group].map((r) => r.id);
    const picked = [...(MUST_START[group] || [])];
    const rest = rows.filter((r) => !picked.includes(r));
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    while (picked.length < STARTERS_PER_SECTION) picked.push(rest.shift());
    for (const r of picked) out.add(rowStart(group, r).id);
  }
  return out;
}

/** Old ids become current ones; anything unknown is dropped. */
export const modernizeIds = (ids) => new Set([...ids].map(modernPartId).filter(Boolean));

/** Can a creature with this diet use the part at all? (Only mouths are limited by diet.) */
export const usableForDiet = (part, diet) => part.slot !== "mouth" || part.diet === diet;

/**
 * What a fossil gives.
 * @param {{ owned:Set<string>, worn:Iterable<string>, diet:string }} ctx owned = every part you may use; worn = parts on your creature
 * @param {() => number} rng 0..1
 * @returns {{ kind:"better"|"new"|"spare"|"dna", id?:string, dna?:number }}
 */
export function rollFossil({ owned, worn, diet }, rng = Math.random) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const wornParts = [...new Set([...worn].map(partById).filter(Boolean))];
  // The next part along for what you wear.
  const better = wornParts.map((p) => nextInRow(p.id)).filter((n) => n && !owned.has(n.id) && usableForDiet(n, diet));
  // The first part of a row you have nothing of.
  const ownedRows = new Set([...owned].map((id) => partById(id)).filter(Boolean).map((p) => p.group + "/" + p.row));
  const fresh = [];
  for (const group of SECTION_KEYS) for (const row of ROWS[group]) {
    if (ownedRows.has(group + "/" + row.id)) continue;
    if (group === "mouths" && row.diet !== diet) continue;
    fresh.push(partById(row.parts[0]));
  }
  const wantNew = rng() < 0.5;
  const first = wantNew ? fresh : better;
  const second = wantNew ? better : fresh;
  if (first.length) return { kind: wantNew ? "new" : "better", id: pick(first).id };
  if (second.length) return { kind: wantNew ? "better" : "new", id: pick(second).id };
  // Nothing new and nothing better for what you wear: improve something you own but don't wear.
  const spare = [...owned].map((id) => nextInRow(id)).filter((n) => n && !owned.has(n.id) && usableForDiet(n, diet));
  if (spare.length) return { kind: "spare", id: pick(spare).id };
  return { kind: "dna", dna: FOSSIL_DNA };
}

/** Ids in `legacy` form that mean the same part today, for reading old saves. */
export const legacyIds = () => Object.keys(LEGACY_PART_IDS);
/** Every part id there is. */
export const ALL_PART_IDS = PARTDB.map((p) => p.id);
