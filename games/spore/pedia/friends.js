/**
 * The friends' Sporepedia: share your creations with your Johnny Games friends and see theirs.
 * Uses the account you're signed in to on the site (account.js); the server only ever lets
 * accepted friends see a creation. Designs that come back are validated like any imported file.
 */
import { CREATION_KINDS, validateDesign } from "../creations/format.js";

const FN = "https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/jg-spore";
const KEY = "sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV";
const THUMB = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** The signed-in account, or null. */
export function account(storage = globalThis.localStorage) {
  try {
    const a = JSON.parse(storage.getItem("jg_account") || "null");
    return a && a.token ? a : null;
  } catch (e) {
    return null;
  }
}

export const designOf = (e) => e?.record || e?.design || null;
/** Only your own creations with a real design can be shared. */
export const canShare = (e) => !!(e?.owned && CREATION_KINDS[e.kind] && designOf(e));
/** One share per creation per universe (the same key the Global Sporepedia uses). */
export const shareKey = (e, universeId) => e.gid || universeId + "|" + e.id;
export const changedAt = (e) => Math.floor(e.savedAt || e.updatedAt || e.at || 0);

/** A server list as a Sporepedia the screen can show. */
export function asFriendsPedia(list) {
  const entries = {};
  for (const c of Array.isArray(list) ? list : []) {
    if (!c || !Number.isInteger(c.id) || !CREATION_KINDS[c.kind]) continue;
    const id = "friend:" + c.id;
    const from = String(c.from || "friend");
    entries[id] = {
      id,
      remoteId: c.id,
      kind: c.kind,
      name: String(c.name || "Creation").slice(0, 40),
      sub: "By " + from,
      from,
      diet: typeof c.diet === "string" ? c.diet : undefined,
      thumb: typeof c.thumb === "string" && THUMB.test(c.thumb) ? c.thumb : null,
      at: Date.parse(c.at) || 0,
    };
  }
  return { v: 1, seed: 0, entries, log: [], recent: [], visited: {}, milestones: {} };
}

/**
 * @param {object} o
 * @param {string} o.universeId
 * @param {(entry:object) => string|null} o.thumb  a picture for a creation
 */
export function createFriends(o, fetcher = (...a) => globalThis.fetch(...a), storage = globalThis.localStorage) {
  const shared = new Map(); // share key -> when the shared copy was last changed
  async function call(action, body = {}) {
    const a = account(storage);
    if (!a) throw new Error("Sign in on the Johnny Games home page to use the friends' Sporepedia.");
    let r, d;
    try {
      r = await fetcher(FN, { method: "POST", headers: { apikey: KEY, "content-type": "application/json", authorization: "Bearer " + a.token }, body: JSON.stringify({ action, ...body }), cache: "no-store" });
      d = await r.json();
    } catch (e) {
      throw new Error("Couldn't reach Johnny Games. Check your connection.");
    }
    if (!r.ok || d.error) throw new Error(d.error || "Something went wrong.");
    return d;
  }
  const keyOf = (e) => shareKey(e, o.universeId);
  async function share(e) {
    if (!canShare(e)) throw new Error("Only your own creations can be shared.");
    const key = keyOf(e),
      at = changedAt(e);
    const thumb = o.thumb?.(e) || null;
    await call("spore_share", { key, kind: e.kind, name: e.customName || e.name, data: designOf(e), thumb, diet: e.diet, at });
    shared.set(key, at);
  }
  return {
    signedIn: () => !!account(storage),
    canShare,
    isShared: (e) => shared.has(keyOf(e)),
    share,
    async unshare(e) {
      const key = keyOf(e);
      await call("spore_unshare", { key });
      shared.delete(key);
    },
    /** Learn what's shared, and send the newer design of anything changed since it was shared. */
    async sync(entries) {
      if (!account(storage)) return;
      const d = await call("spore_mine");
      shared.clear();
      for (const m of d.mine) shared.set(m.key, m.at);
      for (const e of entries) if (canShare(e) && shared.has(keyOf(e)) && changedAt(e) > shared.get(keyOf(e))) await share(e).catch(() => {});
    },
    /** Share every creation not yet shared, newest first. Returns how many, and why it stopped early. */
    async shareAll(entries) {
      let n = 0;
      for (const e of [...entries].filter((x) => canShare(x) && !shared.has(keyOf(x))).sort((a, b) => changedAt(b) - changedAt(a))) {
        try {
          await share(e);
          n++;
        } catch (err) {
          return { n, error: err.message };
        }
      }
      return { n };
    },
    async load() {
      const d = await call("spore_list");
      return { pedia: asFriendsPedia(d.creations), friends: d.friends };
    },
    /** Fetch a friend's design and put it on the entry (checked first). */
    async open(entry) {
      if (designOf(entry)) return entry;
      const d = await call("spore_get", { id: entry.remoteId });
      if (d.kind !== entry.kind) throw new Error("That creation changed. Open the Friends list again.");
      const data = validateDesign(d.kind, d.data);
      entry[entry.kind === "creature" || entry.kind === "cell" ? "record" : "design"] = data;
      return entry;
    },
  };
}
