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

// ---------- friends + DMs ----------
const ONLINE_MS = 2 * 60_000;
const BAD = ["fuck","fck","fuk","shit","bitch","cunt","dick","pussy","asshole","bastard","slut","whore","nigger","nigga","faggot","fag","retard","porn","sex","nude","nudes","kys"];
const badRe = new RegExp("\\b(" + BAD.join("|") + ")\\w*", "gi");
// Like Roblox: swear words, links, emails and phone numbers are hidden with #.
function filterText(t: string) {
  return t
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, (m) => "#".repeat(m.length))
    .replace(/\b(https?:\/\/|www\.)\S+/gi, (m) => "#".repeat(m.length))
    .replace(/\b[\w-]+\.(com|net|org|io|gg|xyz|me|co|uk|ie|app|dev|tv|ly)\b\S*/gi, (m) => "#".repeat(m.length))
    .replace(/\d(?:[\s().-]{0,3}\d){6,}/g, (m) => "#".repeat(m.length))
    .replace(badRe, (m) => "#".repeat(m.length));
}
async function userByName(name: unknown) {
  const u = String(name || "").trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(u)) return null;
  const { data } = await db.from("jg_accounts").select("id,username").eq("username", u).maybeSingle();
  return data as { id: string; username: string } | null;
}
async function friendRow(a: string, b: string) {
  const { data } = await db.from("jg_friends").select("requester,addressee,status")
    .or(`and(requester.eq.${a},addressee.eq.${b}),and(requester.eq.${b},addressee.eq.${a})`).maybeSingle();
  return data as { requester: string; addressee: string; status: string } | null;
}
async function blockedEither(a: string, b: string) {
  const { data } = await db.from("jg_blocks").select("blocker")
    .or(`and(blocker.eq.${a},blocked.eq.${b}),and(blocker.eq.${b},blocked.eq.${a})`).limit(1);
  return !!(data && data.length);
}
function cleanAvatar(a: unknown) {
  if (!a || typeof a !== "object" || Array.isArray(a)) return undefined;
  const s = JSON.stringify(a);
  return s.length <= 1500 ? a : undefined;
}
async function counts(me: string) {
  const [r, u] = await Promise.all([
    db.from("jg_friends").select("requester", { count: "exact", head: true }).eq("addressee", me).eq("status", "pending"),
    db.from("jg_messages").select("id", { count: "exact", head: true }).eq("recipient", me).is("read_at", null),
  ]);
  return { requests: r.count || 0, unread: u.count || 0 };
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
    if (action === "presence") {
      const upd: Record<string, unknown> = { last_seen: new Date().toISOString(), playing: typeof body.playing === "string" ? body.playing.slice(0, 60) || null : null };
      const av = cleanAvatar(body.avatar); if (av) upd.avatar = av;
      await db.from("jg_accounts").update(upd).eq("id", me.id);
      return reply(await counts(me.id));
    }
    if (action === "friends") {
      const { data: rows, error } = await db.from("jg_friends").select("requester,addressee,status,created_at")
        .or(`requester.eq.${me.id},addressee.eq.${me.id}`).limit(500);
      if (error) throw error;
      const ids = [...new Set((rows || []).map((r) => (r.requester === me.id ? r.addressee : r.requester)))];
      const people: Record<string, any> = {};
      if (ids.length) {
        const { data: accs } = await db.from("jg_accounts").select("id,username,avatar,last_seen,playing").in("id", ids);
        (accs || []).forEach((a) => (people[a.id] = a));
      }
      const unread: Record<string, number> = {};
      const { data: un } = await db.from("jg_messages").select("sender").eq("recipient", me.id).is("read_at", null).limit(2000);
      (un || []).forEach((m) => (unread[m.sender] = (unread[m.sender] || 0) + 1));
      const now = Date.now(), friends: any[] = [], incoming: any[] = [], outgoing: any[] = [];
      for (const r of rows || []) {
        const oid = r.requester === me.id ? r.addressee : r.requester, p = people[oid];
        if (!p) continue;
        const online = !!p.last_seen && now - new Date(p.last_seen).getTime() < ONLINE_MS;
        const item = { username: p.username, avatar: p.avatar || null, online, playing: online ? p.playing || null : null, last_seen: p.last_seen, unread: unread[oid] || 0 };
        if (r.status === "accepted") friends.push(item);
        else (r.requester === me.id ? outgoing : incoming).push({ username: p.username, avatar: p.avatar || null });
      }
      friends.sort((a, b) => (b.unread - a.unread) || (Number(b.online) - Number(a.online)) || a.username.localeCompare(b.username));
      return reply({ friends, incoming, outgoing });
    }
    if (action === "friend_add") {
      if (limited("fa:" + me.id, 40)) return reply({ error: "Slow down a bit, then try again." }, 429);
      const them = await userByName(body.username);
      if (!them) return reply({ error: "No player with that username." }, 404);
      if (them.id === me.id) return reply({ error: "That's you!" }, 400);
      if (await blockedEither(me.id, them.id)) return reply({ error: "You can't add this player." }, 403);
      const row = await friendRow(me.id, them.id);
      if (row?.status === "accepted") return reply({ ok: true, status: "friends" });
      if (row && row.requester === them.id) {
        await db.from("jg_friends").update({ status: "accepted" }).eq("requester", them.id).eq("addressee", me.id);
        return reply({ ok: true, status: "friends", username: them.username });
      }
      if (row) return reply({ ok: true, status: "sent", username: them.username });
      const { count } = await db.from("jg_friends").select("requester", { count: "exact", head: true }).or(`requester.eq.${me.id},addressee.eq.${me.id}`);
      if ((count || 0) >= 200) return reply({ error: "You've hit the 200 friend limit." }, 400);
      const { error } = await db.from("jg_friends").insert({ requester: me.id, addressee: them.id });
      if (error && error.code !== "23505") throw error;
      return reply({ ok: true, status: "sent", username: them.username });
    }
    if (action === "friend_respond" || action === "friend_remove") {
      const them = await userByName(body.username);
      if (!them) return reply({ error: "No player with that username." }, 404);
      const pair = `and(requester.eq.${me.id},addressee.eq.${them.id}),and(requester.eq.${them.id},addressee.eq.${me.id})`;
      if (action === "friend_respond" && body.accept)
        await db.from("jg_friends").update({ status: "accepted" }).eq("requester", them.id).eq("addressee", me.id);
      else await db.from("jg_friends").delete().or(pair);
      return reply({ ok: true });
    }
    if (action === "block") {
      const them = await userByName(body.username);
      if (!them || them.id === me.id) return reply({ error: "No player with that username." }, 404);
      await db.from("jg_friends").delete().or(`and(requester.eq.${me.id},addressee.eq.${them.id}),and(requester.eq.${them.id},addressee.eq.${me.id})`);
      await db.from("jg_blocks").upsert({ blocker: me.id, blocked: them.id });
      return reply({ ok: true });
    }
    if (action === "report") {
      if (limited("rp:" + me.id, 20)) return reply({ error: "Slow down a bit, then try again." }, 429);
      const them = await userByName(body.username);
      if (!them) return reply({ error: "No player with that username." }, 404);
      let mid: number | null = Number(body.message_id) || null, mbody: string | null = null;
      if (mid) {
        const { data: m } = await db.from("jg_messages").select("id,body,sender,recipient").eq("id", mid).maybeSingle();
        if (m && m.sender === them.id && m.recipient === me.id) mbody = m.body; else mid = null;
      }
      await db.from("jg_reports").insert({ reporter: me.id, target: them.id, message_id: mid, message_body: mbody, reason: String(body.reason || "").slice(0, 300) });
      return reply({ ok: true });
    }
    if (action === "dm_send") {
      const text = String(body.body || "").replace(/\s+/g, " ").trim().slice(0, 500);
      if (!text) return reply({ error: "Type a message first." }, 400);
      if (limited("dm:" + me.id, 150)) return reply({ error: "You're sending messages too fast. Wait a minute." }, 429);
      const them = await userByName(body.username);
      if (!them) return reply({ error: "No player with that username." }, 404);
      const row = await friendRow(me.id, them.id);
      if (row?.status !== "accepted" || await blockedEither(me.id, them.id)) return reply({ error: "You can only message your friends." }, 403);
      const { data, error } = await db.from("jg_messages").insert({ sender: me.id, recipient: them.id, body: filterText(text) }).select("id,body,created_at").single();
      if (error) throw error;
      return reply({ ok: true, message: { id: data.id, body: data.body, at: data.created_at, mine: true } });
    }
    if (action === "dm_thread") {
      const them = await userByName(body.username);
      if (!them) return reply({ error: "No player with that username." }, 404);
      const row = await friendRow(me.id, them.id);
      if (row?.status !== "accepted") return reply({ error: "You can only message your friends." }, 403);
      let q = db.from("jg_messages").select("id,sender,body,created_at,read_at")
        .or(`and(sender.eq.${me.id},recipient.eq.${them.id}),and(sender.eq.${them.id},recipient.eq.${me.id})`)
        .order("id", { ascending: false }).limit(60);
      const after = Number(body.after) || 0; if (after) q = q.gt("id", after);
      const { data, error } = await q;
      if (error) throw error;
      const msgs = (data || []).reverse();
      if (msgs.some((m) => m.sender === them.id && !m.read_at))
        await db.from("jg_messages").update({ read_at: new Date().toISOString() }).eq("sender", them.id).eq("recipient", me.id).is("read_at", null);
      const { data: p } = await db.from("jg_accounts").select("last_seen,playing").eq("id", them.id).single();
      const online = !!p?.last_seen && Date.now() - new Date(p.last_seen).getTime() < ONLINE_MS;
      return reply({
        messages: msgs.map((m) => ({ id: m.id, body: m.body, at: m.created_at, mine: m.sender === me.id, seen: m.sender === me.id && !!m.read_at })),
        online, playing: online ? p?.playing || null : null,
      });
    }
    return reply({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("jg-accounts error:", e);
    return reply({ error: "Accounts are having trouble right now. Try again soon." }, 500);
  }
});
