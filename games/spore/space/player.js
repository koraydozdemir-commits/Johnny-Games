// Who you are in Space: your species as the earlier stages made it, and the archetype its history earned.
// Pure reading of the stage saves, so it can be tested without a browser.
import { creatureCardFor } from "../lineage.js";

/* One colour point per finished stage: red for force, green for peace, blue for the balanced way. */
const CELL = { carnivore: "red", herbivore: "green", omnivore: "blue" };
const CREATURE = { predator: "red", charmer: "green", adaptable: "blue" };
const TRIBE = { conquest: "red", peace: "green", balance: "blue" };
const CIV = { military: "red", religious: "green", economic: "blue" };

/**
 * The Space plan's table, with the archetype names the game's voices and empires use.
 * Any missing history makes an Explorer (the plan's "Wanderer").
 */
export function archetypeFor(points) {
  if (points.length < 4 || points.some((p) => !p)) return "Explorer";
  const n = { red: 0, green: 0, blue: 0 };
  for (const p of points) n[p]++;
  const lead = (c) => n[c];
  for (const [c, name] of [["red", "Warrior"], ["green", "Shaman"], ["blue", "Trader"]]) if (lead(c) >= 3) return name;
  if (n.red === 2 && n.blue === 2) return "Scientist";
  if (n.green === 2 && n.blue === 2) return "Diplomat";
  if (n.red === 2 && n.green === 2) return "Zealot";
  return n.red === 2 ? "Knight" : n.green === 2 ? "Ecologist" : "Bard";
}

const read = (store, key) => {
  try {
    return JSON.parse(store.getItem(key) || "null");
  } catch {
    return null; // a damaged save counts as no history
  }
};

/** @returns {{ record: object|null, name: string, archetype: string, unified: boolean }} */
export function loadPlayer(store = globalThis.localStorage) {
  const cell = read(store, "johnny-spore-cell-stage");
  const creature = read(store, "johnny-spore-creature-stage");
  const tribe = read(store, "johnny-spore-tribe-stage");
  const civ = read(store, "johnny-spore-civ-stage");
  const points = [
    cell?.progress?.cellStageComplete ? CELL[cell.progress.dietCard] : null,
    creature && (creature.card || creature.instinct) ? CREATURE[creatureCardFor(creature)] : null,
    TRIBE[tribe?.path],
    civ?.won ? CIV[civ.card] : null,
  ];
  return {
    record: creature?.record || null,
    name: tribe?.look?.name || creature?.record?.name || cell?.cellName || "Your species",
    archetype: archetypeFor(points),
    unified: !!civ?.won,
  };
}
