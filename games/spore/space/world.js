// The universe in play, as Space needs it: its galaxy seed and the world the species was born on.
// Also the Space Stage's own save, which travels with the universe like every other stage's.
import { makeGalaxy, findHomeWorld } from "../galaxy/gen.js";
import { openStore } from "../universe/store.js";
import { pedia as pediaStore } from "../universe/pedia-store.js";
import { ACTIVE_UNIVERSE_KEY, readMeta } from "../universe/model.js";

export const SPACE_KEY = "johnny-spore-space-stage";
export const EMPIRES_KEY = "johnny-spore-space-empires";
export const HOME_KEY = "johnny-spore-space-colonies";

/** Used only when there is no universe to read (private browsing without storage). */
const FALLBACK = { seed: 77, homeStar: 1046, homeIndex: null, universeId: null };

/** The home star and planet from a universe's Sporepedia, or the ones the main game would pick. */
export function homeOf(seed, home) {
  const h = home && Number.isInteger(home.starId) ? home : findHomeWorld(makeGalaxy(seed));
  const index = Number(String(h.planetId).split(":")[1]);
  return { homeStar: h.starId, homeIndex: Number.isInteger(index) ? index : null };
}

export async function loadWorld(ls = globalThis.localStorage) {
  try {
    const id = ls.getItem(ACTIVE_UNIVERSE_KEY);
    if (!id) return FALLBACK;
    const store = await openStore();
    const meta = readMeta(await store.get("meta", id));
    if (!meta) return FALLBACK;
    const pedia = await pediaStore.get(store, id).catch(() => null);
    meta.lastPlayed = Date.now();
    await store.put("meta", id, meta).catch(() => {});
    return { seed: meta.seed, universeId: id, ...homeOf(meta.seed, pedia?.home) };
  } catch (e) {
    console.warn("Universe unavailable", e);
    return FALLBACK;
  }
}

/** The saved flight, if it belongs to this galaxy. */
export function readSpace(raw, seed) {
  try {
    const s = JSON.parse(raw || "null");
    return s && s.seed === seed ? s : null;
  } catch {
    return null;
  }
}
