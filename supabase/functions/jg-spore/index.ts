// Spore's online Sporepedia: share creations with your Johnny Games friends.
// Signs players in with the same session tokens as jg-accounts. Only the service key touches the
// tables, and a creation is only ever shown to its owner and their accepted friends.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const secretKey = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const db = createClient(Deno.env.get("SUPABASE_URL")!, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

const KINDS = new Set(["cell", "creature", "plant", "building", "vehicle", "ship"]);
const MAX_SHARED = 100, MAX_DATA = 60_000, MAX_THUMB = 120_000, MAX_LIST = 200, MAX_BODY = 200_000;
const THUMB = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ADMIN_USERS = new Set(["koray"]); // as in jg-accounts: can't be banned

// The same word and link filter as chat.
const BAD = ["fuck","fck","fuk","shit","bitch","cunt","dick","pussy","asshole","bastard","slut","whore","nigger","nigga","faggot","fag","retard","porn","sex","nude","nudes","kys"];
const badRe = new RegExp("\\b(" + BAD.join("|") + ")\\w*", "gi");
function filterText(t: string) {
  return t
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, (m) => "#".repeat(m.length))
    .replace(/\b(https?:\/\/|www\.)\S+/gi, (m) => "#".repeat(m.length))
    .replace(/\b[\w-]+\.(com|net|org|io|gg|xyz|me|co|uk|ie|app|dev|tv|ly)\b\S*/gi, (m) => "#".repeat(m.length))
    .replace(/\d(?:[\s().-]{0,3}\d){6,}/g, (m) => "#".repeat(m.length))
    .replace(badRe, (m) => "#".repeat(m.length));
}

// Light per-instance rate limit.
const tries = new Map<string, { t: number; n: number }>();
function limited(key: string, max: number) {
  const now = Date.now();
  const w = tries.get(key);
  if (!w || now - w.t > 10 * 60_000) { tries.set(key, { t: now, n: 1 }); return false; }
  w.n++;
  if (tries.size > 5000) tries.clear();
  return w.n > max;
}

type BanRow = { username: string; banned_at: string | null; ban_until: string | null };
const isBanned = (r: BanRow | null | undefined) =>
  !!r?.banned_at && !ADMIN_USERS.has(r.username) && !(r.ban_until && new Date(r.ban_until).getTime() <= Date.now());

async function accountFromToken(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const th = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const { data } = await db.from("jg_sessions").select("account_id").eq("token_hash", th).maybeSingle();
  if (!data) return null;
  const { data: acc } = await db.from("jg_accounts").select("username,banned_at,ban_until").eq("id", data.account_id).maybeSingle();
  return { id: data.account_id as string, banned: isBanned(acc as BanRow) };
}
async function friendIds(me: string) {
  const { data, error } = await db.from("jg_friends").select("requester,addressee").eq("status", "accepted")
    .or(`requester.eq.${me},addressee.eq.${me}`).limit(500);
  if (error) throw error;
  return (data || []).map((r) => (r.requester === me ? r.addressee : r.requester) as string);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return reply({ error: "That creation is too big to share." }, 413);
    const body = JSON.parse(raw || "{}");
    const action = body.action;
    const me = await accountFromToken(req);
    if (!me) return reply({ error: "Signed out. Please log in again." }, 401);
    if (me.banned) return reply({ error: "This account is banned." }, 403);

    if (action === "spore_share") {
      if (limited("sp:" + me.id, 300)) return reply({ error: "Slow down a bit, then try again." }, 429);
      const key = String(body.key || ""), kind = String(body.kind || ""), d = body.data;
      if (!key || key.length > 120 || !KINDS.has(kind) || !d || typeof d !== "object" || Array.isArray(d))
        return reply({ error: "That creation can't be shared." }, 400);
      if (typeof d.name === "string") d.name = filterText(d.name.slice(0, 40));
      if (JSON.stringify(d).length > MAX_DATA) return reply({ error: "That creation is too big to share." }, 413);
      const { data: old, error: e1 } = await db.from("jg_spore_creations").select("id").eq("account_id", me.id).eq("entry_key", key).maybeSingle();
      if (e1) throw e1;
      if (!old) {
        const { count } = await db.from("jg_spore_creations").select("id", { count: "exact", head: true }).eq("account_id", me.id);
        if ((count || 0) >= MAX_SHARED) return reply({ error: `You can share up to ${MAX_SHARED} creations. Stop sharing one first.` }, 400);
      }
      const thumb = typeof body.thumb === "string" && body.thumb.length <= MAX_THUMB && THUMB.test(body.thumb) ? body.thumb : null;
      const { error } = await db.from("jg_spore_creations").upsert({
        account_id: me.id, entry_key: key, kind, data: d, thumb,
        name: filterText(String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 40)) || "Creation",
        diet: typeof body.diet === "string" ? body.diet.slice(0, 20) : null,
        src_updated: Math.max(0, Math.floor(Number(body.at) || 0)),
        updated_at: new Date().toISOString(),
      }, { onConflict: "account_id,entry_key" });
      if (error) throw error;
      return reply({ ok: true });
    }
    if (action === "spore_unshare") {
      const { error } = await db.from("jg_spore_creations").delete().eq("account_id", me.id).eq("entry_key", String(body.key || ""));
      if (error) throw error;
      return reply({ ok: true });
    }
    // which of my creations are shared
    if (action === "spore_mine") {
      const { data, error } = await db.from("jg_spore_creations").select("entry_key,src_updated").eq("account_id", me.id).limit(MAX_SHARED + 20);
      if (error) throw error;
      return reply({ mine: (data || []).map((r) => ({ key: r.entry_key, at: Number(r.src_updated) || 0 })) });
    }
    // friends' creations, newest first (designs are fetched one at a time by spore_get)
    if (action === "spore_list") {
      const ids = await friendIds(me.id);
      if (!ids.length) return reply({ creations: [], friends: 0 });
      const { data: accs } = await db.from("jg_accounts").select("id,username,banned_at,ban_until").in("id", ids);
      const names: Record<string, string> = {};
      (accs || []).forEach((a) => { if (!isBanned(a as BanRow)) names[a.id] = a.username; });
      const shown = Object.keys(names);
      if (!shown.length) return reply({ creations: [], friends: 0 });
      const { data, error } = await db.from("jg_spore_creations").select("id,account_id,kind,name,diet,thumb,updated_at")
        .in("account_id", shown).order("updated_at", { ascending: false }).limit(MAX_LIST);
      if (error) throw error;
      return reply({
        friends: shown.length,
        creations: (data || []).map((r) => ({ id: r.id, from: names[r.account_id], kind: r.kind, name: r.name, diet: r.diet, thumb: r.thumb, at: r.updated_at })),
      });
    }
    if (action === "spore_get") {
      const id = Number(body.id);
      if (!Number.isSafeInteger(id) || id <= 0) return reply({ error: "Bad creation." }, 400);
      const { data: r, error } = await db.from("jg_spore_creations").select("account_id,kind,data").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!r || (r.account_id !== me.id && !(await friendIds(me.id)).includes(r.account_id)))
        return reply({ error: "That creation isn't shared with you anymore." }, 404);
      return reply({ kind: r.kind, data: r.data });
    }
    return reply({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("jg-spore error:", e);
    return reply({ error: "The Sporepedia is having trouble right now. Try again soon." }, 500);
  }
});
