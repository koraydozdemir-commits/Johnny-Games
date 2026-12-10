// Johnny Games accounts: username + password sign-up, and cloud save data.
// Only this function (with the service key) can touch the jg_accounts / jg_sessions tables.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const url = Deno.env.get("SUPABASE_URL")!;
const secretKey = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const db = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

const MAX_SAVE = 4_500_000; // bytes of JSON
const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function hashPassword(password: string, saltHex: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/../g)!.map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100_000 }, key, 256);
  return hex(bits);
}
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Light per-instance rate limit on sign-in/sign-up attempts.
const tries = new Map<string, { t: number; n: number }>();
function limited(key: string, max: number) {
  const now = Date.now();
  const w = tries.get(key);
  if (!w || now - w.t > 10 * 60_000) { tries.set(key, { t: now, n: 1 }); return false; }
  w.n++;
  if (tries.size > 5000) tries.clear();
  return w.n > max;
}

function cleanSave(save: unknown): Record<string, string> | null {
  if (!save || typeof save !== "object" || Array.isArray(save)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(save as Record<string, unknown>)) {
    if (typeof v !== "string" || k.length > 200 || k.startsWith("jg_account")) continue;
    out[k] = v;
  }
  return out;
}

async function newSession(accountId: string) {
  const token = hex(rand(32));
  const { error } = await db.from("jg_sessions").insert({ token_hash: await sha(token), account_id: accountId });
  if (error) throw error;
  return token;
}
async function accountFromToken(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const th = await sha(token);
  const { data } = await db.from("jg_sessions").select("account_id").eq("token_hash", th).maybeSingle();
  if (!data) return null;
  db.from("jg_sessions").update({ last_used: new Date().toISOString() }).eq("token_hash", th).then(() => {});
  return { id: data.account_id as string, th };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const raw = await req.text();
    if (raw.length > MAX_SAVE + 2000) return reply({ error: "Save data is too big to sync." }, 413);
    const body = JSON.parse(raw || "{}");
    const action = body.action;
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "?";

    if (action === "signup" || action === "login") {
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return reply({ error: "Usernames are 3–20 letters, numbers or _." }, 400);
      if (password.length < 6 || password.length > 200) return reply({ error: "Passwords need at least 6 characters." }, 400);
      if (limited(action + ":" + ip, action === "signup" ? 10 : 30) || limited("u:" + username, 15))
        return reply({ error: "Too many tries. Wait a few minutes and try again." }, 429);

      if (action === "signup") {
        const save = cleanSave(body.save) || {};
        const salt = hex(rand(16));
        const { data, error } = await db.from("jg_accounts")
          .insert({ username, salt, pass_hash: await hashPassword(password, salt), save })
          .select("id,updated_at").single();
        if (error) {
          if (error.code === "23505") return reply({ error: "That username is taken." }, 409);
          throw error;
        }
        return reply({ token: await newSession(data.id), username, save, updated_at: data.updated_at });
      }
      const { data: acc } = await db.from("jg_accounts").select("id,salt,pass_hash,save,updated_at").eq("username", username).maybeSingle();
      const check = await hashPassword(password, acc?.salt || "00".repeat(16));
      if (!acc || !sameText(check, acc.pass_hash)) return reply({ error: "Wrong username or password." }, 401);
      return reply({ token: await newSession(acc.id), username, save: acc.save || {}, updated_at: acc.updated_at });
    }

    const me = await accountFromToken(req);
    if (!me) return reply({ error: "Signed out. Please log in again." }, 401);

    if (action === "peek") {
      const { data, error } = await db.from("jg_accounts").select("username,updated_at").eq("id", me.id).single();
      if (error) throw error;
      return reply(data);
    }
    if (action === "load") {
      const { data, error } = await db.from("jg_accounts").select("username,save,updated_at").eq("id", me.id).single();
      if (error) throw error;
      return reply(data);
    }
    if (action === "save") {
      const save = cleanSave(body.save);
      if (!save) return reply({ error: "Bad save data." }, 400);
      // Optimistic check: if another device saved since this one last synced, send that save back instead.
      if (typeof body.base === "string") {
        const { data: cur, error: e1 } = await db.from("jg_accounts").select("save,updated_at").eq("id", me.id).single();
        if (e1) throw e1;
        if (new Date(cur.updated_at).getTime() !== new Date(body.base).getTime())
          return reply({ conflict: true, save: cur.save, updated_at: cur.updated_at }, 409);
      }
      const { data, error } = await db.from("jg_accounts").update({ save, updated_at: new Date().toISOString() }).eq("id", me.id).select("updated_at").single();
      if (error) throw error;
      return reply({ ok: true, updated_at: data.updated_at });
    }
    if (action === "logout") {
      await db.from("jg_sessions").delete().eq("token_hash", me.th);
      return reply({ ok: true });
    }
    if (action === "password") {
      const pw = String(body.password || "");
      if (pw.length < 6 || pw.length > 200) return reply({ error: "Passwords need at least 6 characters." }, 400);
      const salt = hex(rand(16));
      const { error } = await db.from("jg_accounts").update({ salt, pass_hash: await hashPassword(pw, salt) }).eq("id", me.id);
      if (error) throw error;
      await db.from("jg_sessions").delete().eq("account_id", me.id).neq("token_hash", me.th);
      return reply({ ok: true });
    }
    return reply({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("jg-accounts error:", e);
    return reply({ error: "Accounts are having trouble right now. Try again soon." }, 500);
  }
});
