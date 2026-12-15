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
  const { data: acc } = await db.from("jg_accounts").select("username,banned_at,ban_until,ban_reason,must_change_password").eq("id", data.account_id).maybeSingle();
  const ban = acc && ADMIN_USERS.has(acc.username) ? null : activeBan(acc as BanRow);
  if (ban) { await db.from("jg_sessions").delete().eq("account_id", data.account_id); return { id: data.account_id as string, th, ban, must: false }; }
  return { id: data.account_id as string, th, ban: null, must: !!acc?.must_change_password };
}

// A temporary password for an admin reset: easy to read out loud (no 0/O, 1/l/i).
const TEMP_CHARS = "abcdefghjkmnpqrstuvwxyz23456789"; // 31 characters
function tempPassword(len = 10) {
  let out = "";
  while (out.length < len) for (const b of rand(32)) if (b < 248 && out.length < len) out += TEMP_CHARS[b % 31];
  return out;
}

// ---------- bans + admin ----------
type BanRow = { banned_at: string | null; ban_until: string | null; ban_reason: string | null };
function activeBan(r: BanRow | null | undefined) {
  if (!r?.banned_at) return null;
  if (r.ban_until && new Date(r.ban_until).getTime() <= Date.now()) return null;
  return { banned: true, error: "This account is banned.", reason: r.ban_reason || null, until: r.ban_until || null, at: r.banned_at };
}
// Same admin password as the Johnny Games proxy (Admin login button). Checked against the proxy's
// SHA-256 hash first; if the proxy uses a different password, ask the proxy to verify it.
const ADMIN_HASH = Deno.env.get("ADMIN_PASSWORD_SHA256") || "f4461a76b7768559644883b2eaa2edf610780d3864ed8e1d418c02d76a1279b6";
const ADMIN_VERIFY = "https://johnny-games-proxy.onrender.com/api/admin/verify";
const adminOk = new Map<string, number>(); // sha(password) -> verified until
// These accounts are always admins (no password needed while signed in) and can't be banned.
const ADMIN_USERS = new Set(["koray"]);
// An admin account sends "jg:<its session token>" where the admin password would go.
async function adminAccount(pw: string) {
  const token = pw.slice(3);
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const { data } = await db.from("jg_sessions").select("account_id").eq("token_hash", await sha(token)).maybeSingle();
  if (!data) return null;
  const { data: acc } = await db.from("jg_accounts").select("username").eq("id", data.account_id).maybeSingle();
  return acc && ADMIN_USERS.has(acc.username) ? (acc.username as string) : null;
}
async function isAdmin(pw: unknown, ip: string) {
  if (typeof pw !== "string" || pw.length < 8 || pw.length > 256) return false;
  if (pw.startsWith("jg:")) return !!(await adminAccount(pw));
  const h = await sha(pw);
  if (sameText(h, ADMIN_HASH) || (adminOk.get(h) || 0) > Date.now()) return true;
  if (limited("adm:" + ip, 20)) return false;
  try {
    const r = await fetch(ADMIN_VERIFY, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }), signal: AbortSignal.timeout(20_000) });
    if (r.ok) { adminOk.set(h, Date.now() + 30 * 60_000); return true; }
  } catch (_) { /* proxy asleep or down */ }
  return false;
}
function liveStats(raw: unknown) {
  try {
    const S = JSON.parse(String(raw || "{}")) || {};
    return {
      coins: Math.max(0, Math.floor(Number(S.coins) || 0)),
      streak: Number(S.streak) || 0,
      themes: S.owned && typeof S.owned === "object" ? Object.keys(S.owned).length : 0,
      achievements: S.ach && typeof S.ach === "object" ? Object.keys(S.ach).length : 0,
      launches: Number(S.launches) || 0,
    };
  } catch (_) { return { coins: 0, streak: 0, themes: 0, achievements: 0, launches: 0 }; }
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
async function groupUnread(me: string) {
  const { data } = await db.rpc("jg_group_unread", { me });
  const out: Record<string, number> = {};
  (data || []).forEach((r: { group_id: number; n: number }) => (out[r.group_id] = Number(r.n) || 0));
  return out;
}
async function counts(me: string) {
  const [r, u, g] = await Promise.all([
    db.from("jg_friends").select("requester", { count: "exact", head: true }).eq("addressee", me).eq("status", "pending"),
    db.from("jg_messages").select("id", { count: "exact", head: true }).eq("recipient", me).is("read_at", null),
    groupUnread(me),
  ]);
  const gu = Object.values(g).reduce((a, b) => a + b, 0);
  return { requests: r.count || 0, unread: (u.count || 0) + gu, dm_unread: u.count || 0, group_unread: gu };
}

// ---------- group chats ----------
const GROUP_MAX = 20, GROUPS_PER_USER = 30;
const cleanName = (n: unknown) => filterText(String(n || "").replace(/\s+/g, " ").trim().slice(0, 40));
async function membership(gid: unknown, me: string) {
  const id = Number(gid);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const { data } = await db.from("jg_group_members").select("group_id,last_read").eq("group_id", id).eq("account_id", me).maybeSingle();
  if (!data) return null;
  const { data: g } = await db.from("jg_groups").select("id,name,owner").eq("id", id).maybeSingle();
  return g ? { ...g, last_read: data.last_read as number } as { id: number; name: string; owner: string; last_read: number } : null;
}
async function sysMsg(gid: number, text: string) {
  await db.from("jg_group_messages").insert({ group_id: gid, sender: null, body: text.slice(0, 500), system: true });
  await db.from("jg_groups").update({ last_msg_at: new Date().toISOString() }).eq("id", gid);
}
// Friends of `me` (not blocked) out of a list of usernames.
async function friendsByName(me: string, names: unknown) {
  if (!Array.isArray(names)) return { ok: [] as { id: string; username: string }[], bad: [] as string[] };
  const ok: { id: string; username: string }[] = [], bad: string[] = [];
  for (const n of [...new Set(names.map((x) => String(x || "").trim().toLowerCase()))].slice(0, GROUP_MAX)) {
    const u = await userByName(n);
    if (!u || u.id === me) { if (n) bad.push(n); continue; }
    const row = await friendRow(me, u.id);
    if (row?.status !== "accepted" || await blockedEither(me, u.id)) { bad.push(u.username); continue; }
    ok.push(u);
  }
  return { ok, bad };
}
async function groupCount(me: string) {
  const { count } = await db.from("jg_group_members").select("group_id", { count: "exact", head: true }).eq("account_id", me);
  return count || 0;
}
async function listGroups(me: string) {
  const { data: mem } = await db.from("jg_group_members").select("group_id").eq("account_id", me).limit(GROUPS_PER_USER + 10);
  const ids = (mem || []).map((m) => m.group_id);
  if (!ids.length) return [];
  const [{ data: gs }, { data: all }, un] = await Promise.all([
    db.from("jg_groups").select("id,name,owner,last_msg_at").in("id", ids),
    db.from("jg_group_members").select("group_id,account_id").in("group_id", ids),
    groupUnread(me),
  ]);
  const accIds = [...new Set((all || []).map((m) => m.account_id))];
  const people: Record<string, any> = {};
  if (accIds.length) {
    const { data: accs } = await db.from("jg_accounts").select("id,username,avatar,last_seen").in("id", accIds);
    (accs || []).forEach((a) => (people[a.id] = a));
  }
  const now = Date.now();
  return (gs || []).map((g) => {
    const members = (all || []).filter((m) => m.group_id === g.id).map((m) => people[m.account_id]).filter(Boolean);
    return {
      id: g.id, name: g.name, owner: people[g.owner]?.username || null, mine: g.owner === me, last_msg_at: g.last_msg_at,
      unread: un[g.id] || 0,
      online: members.filter((p) => p.id !== me && p.last_seen && now - new Date(p.last_seen).getTime() < ONLINE_MS).length,
      members: members.map((p) => ({ username: p.username, avatar: p.avatar || null })),
    };
  }).sort((a, b) => (b.unread - a.unread) || (new Date(b.last_msg_at).getTime() - new Date(a.last_msg_at).getTime()));
}
async function leaveGroup(g: { id: number; owner: string }, who: { id: string; username: string }, text: string) {
  await db.from("jg_group_members").delete().eq("group_id", g.id).eq("account_id", who.id);
  const { data: rest } = await db.from("jg_group_members").select("account_id").eq("group_id", g.id).order("joined_at").limit(1);
  if (!rest || !rest.length) { await db.from("jg_groups").delete().eq("id", g.id); return; }
  await sysMsg(g.id, text);
  if (g.owner === who.id) {
    await db.from("jg_groups").update({ owner: rest[0].account_id }).eq("id", g.id);
    const { data: a } = await db.from("jg_accounts").select("username").eq("id", rest[0].account_id).single();
    if (a) await sysMsg(g.id, a.username + " is now the group owner");
  }
}
async function myName(me: string) {
  const { data } = await db.from("jg_accounts").select("username").eq("id", me).single();
  return (data?.username as string) || "someone";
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

    // a banned device asks whether its ban is still on (so an unban or an expired ban frees it)
    if (action === "ban_check") {
      const u = String(body.username || "").trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(u) || ADMIN_USERS.has(u)) return reply({ banned: false });
      const { data } = await db.from("jg_accounts").select("banned_at,ban_until,ban_reason").eq("username", u).maybeSingle();
      return reply(activeBan(data as BanRow) || { banned: false });
    }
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
          .select("id,updated_at,created_at").single();
        if (error) {
          if (error.code === "23505") return reply({ error: "That username is taken." }, 409);
          throw error;
        }
        return reply({ token: await newSession(data.id), username, save, updated_at: data.updated_at, created_at: data.created_at });
      }
      const { data: acc } = await db.from("jg_accounts").select("id,salt,pass_hash,save,updated_at,created_at,banned_at,ban_until,ban_reason,must_change_password").eq("username", username).maybeSingle();
      const check = await hashPassword(password, acc?.salt || "00".repeat(16));
      if (!acc || !sameText(check, acc.pass_hash)) return reply({ error: "Wrong username or password." }, 401);
      const ban = ADMIN_USERS.has(username) ? null : activeBan(acc as BanRow);
      if (ban) return reply(ban, 403);
      // must_change: an admin reset this password, so the player has to pick a new one before doing anything else
      return reply({ token: await newSession(acc.id), username, save: acc.save || {}, updated_at: acc.updated_at, created_at: acc.created_at, must_change: !!acc.must_change_password });
    }

    // ---------- admin (uses the admin password, not a player session) ----------
    if (typeof action === "string" && action.startsWith("admin_")) {
      if (!(await isAdmin(body.admin, ip))) return reply({ error: "Admin password needed. Use Admin login in Settings again." }, 401);
      // a signed-in account asks whether it is an admin (body.admin = "jg:<token>")
      if (action === "admin_check") return reply({ ok: true });
      if (action === "admin_reports") {
        const { data: rp, error } = await db.from("jg_reports")
          .select("id,reporter,target,message_id,group_message_id,message_body,reason,created_at,resolved_at,resolved_by")
          .order("id", { ascending: false }).limit(500);
        if (error) throw error;
        const ids = [...new Set((rp || []).flatMap((r) => [r.reporter, r.target]))];
        const names: Record<string, string> = {};
        if (ids.length) {
          const { data: accs } = await db.from("jg_accounts").select("id,username").in("id", ids);
          (accs || []).forEach((a) => (names[a.id] = a.username));
        }
        return reply({
          reports: (rp || []).map((r) => ({
            id: r.id, reporter: names[r.reporter] || "deleted account", target: names[r.target] || "deleted account",
            where: r.group_message_id ? "group chat" : r.message_id ? "direct message" : "profile",
            message: r.message_body, reason: r.reason || "", at: r.created_at, resolved_at: r.resolved_at, resolved_by: r.resolved_by,
          })),
        });
      }
      if (action === "admin_report_resolve") {
        const id = Number(body.id);
        if (!Number.isSafeInteger(id) || id <= 0) return reply({ error: "Bad report." }, 400);
        const who = String(body.admin).startsWith("jg:") ? await adminAccount(String(body.admin)) : "admin";
        const open = body.reopen === true;
        const { error } = await db.from("jg_reports").update(open ? { resolved_at: null, resolved_by: null } : { resolved_at: new Date().toISOString(), resolved_by: who }).eq("id", id);
        if (error) throw error;
        return reply({ ok: true });
      }
      // ---------- announcements: a one-time pop-up for every signed-in player ----------
      if (action === "admin_announcements") {
        const { data: an, error } = await db.from("jg_announcements")
          .select("id,title,message,created_by,created_at,expires_at,ended_at").order("created_at", { ascending: false }).limit(50);
        if (error) throw error;
        const seen = await Promise.all((an || []).map((a) =>
          db.from("jg_announcement_seen").select("account_id", { count: "exact", head: true }).eq("announcement_id", a.id).then((r) => r.count || 0)));
        return reply({ announcements: (an || []).map((a, i) => ({ ...a, seen: seen[i] })) });
      }
      if (action === "admin_announce") {
        const title = String(body.title || "").trim().slice(0, 80);
        const message = String(body.message || "").trim().slice(0, 1000);
        const hours = Number(body.hours);
        if (!message) return reply({ error: "Write a message first." }, 400);
        if (!(hours > 0 && hours <= 24 * 90)) return reply({ error: "Pick how long it should last." }, 400);
        const who = String(body.admin).startsWith("jg:") ? await adminAccount(String(body.admin)) : "admin";
        const { data, error } = await db.from("jg_announcements")
          .insert({ title, message, created_by: who, expires_at: new Date(Date.now() + hours * 3600_000).toISOString() })
          .select("id,title,message,created_by,created_at,expires_at,ended_at").single();
        if (error) throw error;
        return reply({ ok: true, announcement: { ...data, seen: 0 } });
      }
      if (action === "admin_announce_end") {
        const id = Number(body.id);
        if (!Number.isSafeInteger(id) || id <= 0) return reply({ error: "Bad announcement." }, 400);
        const { error } = await db.from("jg_announcements").update({ ended_at: new Date().toISOString() }).eq("id", id).is("ended_at", null);
        if (error) throw error;
        return reply({ ok: true });
      }
      if (action === "admin_users") {
        const { data, error } = await db.from("jg_accounts")
          .select("id,username,created_at,updated_at,last_seen,playing,play_seconds,banned_at,ban_until,ban_reason,must_change_password,live:save->>jg_live_v1")
          .order("created_at", { ascending: false }).limit(2000);
        if (error) throw error;
        const ids = (data || []).map((a) => a.id);
        const top: Record<string, { game: string; seconds: number; last_played: string }[]> = {};
        const friends: Record<string, number> = {}, sent: Record<string, number> = {}, reports: Record<string, number> = {};
        if (ids.length) {
          const [{ data: pt }, { data: fr }, { data: rp }] = await Promise.all([
            db.from("jg_playtime").select("account_id,game,seconds,last_played").in("account_id", ids).order("seconds", { ascending: false }).limit(20000),
            db.from("jg_friends").select("requester,addressee").eq("status", "accepted").limit(20000),
            db.from("jg_reports").select("target").is("resolved_at", null).limit(20000),
          ]);
          (pt || []).forEach((r) => { (top[r.account_id] ||= []).length < 5 && top[r.account_id].push({ game: r.game, seconds: Number(r.seconds), last_played: r.last_played }); });
          (fr || []).forEach((r) => { friends[r.requester] = (friends[r.requester] || 0) + 1; friends[r.addressee] = (friends[r.addressee] || 0) + 1; });
          (rp || []).forEach((r) => { reports[r.target] = (reports[r.target] || 0) + 1; });
        }
        const now = Date.now();
        return reply({
          users: (data || []).map((a: any) => ({
            username: a.username, created_at: a.created_at, last_seen: a.last_seen, last_save: a.updated_at,
            online: !!a.last_seen && now - new Date(a.last_seen).getTime() < ONLINE_MS,
            playing: a.last_seen && now - new Date(a.last_seen).getTime() < ONLINE_MS ? a.playing || null : null,
            play_seconds: Number(a.play_seconds) || 0, top_games: top[a.id] || [],
            friends: friends[a.id] || 0, reports: reports[a.id] || 0,
            ban: ADMIN_USERS.has(a.username) ? null : activeBan(a), admin: ADMIN_USERS.has(a.username), must_change: !!a.must_change_password, ...liveStats(a.live),
          })),
        });
      }
      if (action === "admin_ban" || action === "admin_unban") {
        const them = await userByName(body.username);
        if (!them) return reply({ error: "No player with that username." }, 404);
        if (action === "admin_ban" && ADMIN_USERS.has(them.username)) return reply({ error: them.username + " is a permanent admin and can't be banned." }, 403);
        if (action === "admin_unban") {
          await db.from("jg_accounts").update({ banned_at: null, ban_until: null, ban_reason: null }).eq("id", them.id);
          return reply({ ok: true });
        }
        const days = Number(body.days) || 0;
        const until = days > 0 ? new Date(Date.now() + Math.min(days, 3650) * 864e5).toISOString() : null;
        const reason = String(body.reason || "").replace(/\s+/g, " ").trim().slice(0, 300) || null;
        const at = new Date().toISOString();
        await db.from("jg_accounts").update({ banned_at: at, ban_until: until, ban_reason: reason, playing: null }).eq("id", them.id);
        // their sessions are removed on their next request, which also shows them the ban screen
        return reply({ ok: true, ban: { banned: true, reason, until, at } });
      }
      // Sets a temporary password (shown to the admin once) and makes the player choose a new one at their next login.
      if (action === "admin_reset_password") {
        const them = await userByName(body.username);
        if (!them) return reply({ error: "No player with that username." }, 404);
        if (ADMIN_USERS.has(them.username)) return reply({ error: them.username + " is a permanent admin, so their password can't be reset here." }, 403);
        const temp = tempPassword();
        const salt = hex(rand(16));
        const { error } = await db.from("jg_accounts").update({ salt, pass_hash: await hashPassword(temp, salt), must_change_password: true }).eq("id", them.id);
        if (error) throw error;
        await db.from("jg_sessions").delete().eq("account_id", them.id); // signed out everywhere
        return reply({ ok: true, username: them.username, password: temp });
      }
      return reply({ error: "Unknown admin action" }, 400);
    }

    const me = await accountFromToken(req);
    if (!me) return reply({ error: "Signed out. Please log in again." }, 401);
    if (me.ban) return reply(me.ban, 403);
    // After an admin reset, the only things allowed are choosing a new password or logging out.
    if (me.must && action !== "password" && action !== "logout")
      return reply({ error: "Choose a new password to keep going.", must_change: true }, 403);

    if (action === "peek") {
      const { data, error } = await db.from("jg_accounts").select("username,updated_at,created_at").eq("id", me.id).single();
      if (error) throw error;
      return reply(data);
    }
    // announcements this account hasn't seen yet and that are still running
    if (action === "announcements") {
      const now = new Date().toISOString();
      const [{ data: an, error }, { data: seen }] = await Promise.all([
        db.from("jg_announcements").select("id,title,message,created_at").is("ended_at", null).gt("expires_at", now)
          .order("created_at", { ascending: true }).limit(20),
        db.from("jg_announcement_seen").select("announcement_id").eq("account_id", me.id).limit(500),
      ]);
      if (error) throw error;
      const done = new Set((seen || []).map((s) => Number(s.announcement_id)));
      return reply({ announcements: (an || []).filter((a) => !done.has(Number(a.id))) });
    }
    if (action === "announcement_seen") {
      const ids = (Array.isArray(body.ids) ? body.ids : [body.id]).map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0).slice(0, 20);
      if (!ids.length) return reply({ error: "Bad announcement." }, 400);
      const { error } = await db.from("jg_announcement_seen")
        .upsert(ids.map((id: number) => ({ announcement_id: id, account_id: me.id })), { onConflict: "announcement_id,account_id", ignoreDuplicates: true });
      if (error && error.code !== "23503") throw error;
      return reply({ ok: true });
    }
    if (action === "my_playtime") {
      const [{ data: acc }, { data: pt, error }] = await Promise.all([
        db.from("jg_accounts").select("play_seconds").eq("id", me.id).single(),
        db.from("jg_playtime").select("game,seconds,last_played").eq("account_id", me.id).order("seconds", { ascending: false }).limit(300),
      ]);
      if (error) throw error;
      return reply({ total: Number(acc?.play_seconds) || 0, games: (pt || []).map((r) => ({ game: r.game, seconds: Number(r.seconds), last_played: r.last_played })) });
    }
    if (action === "load") {
      const { data, error } = await db.from("jg_accounts").select("username,save,updated_at,created_at").eq("id", me.id).single();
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
      if (me.must) {
        // the new password can't just be the temporary one again
        const { data: cur } = await db.from("jg_accounts").select("salt,pass_hash").eq("id", me.id).single();
        if (cur && sameText(await hashPassword(pw, cur.salt), cur.pass_hash)) return reply({ error: "Pick a different password from the temporary one." }, 400);
      }
      const salt = hex(rand(16));
      const { error } = await db.from("jg_accounts").update({ salt, pass_hash: await hashPassword(pw, salt), must_change_password: false }).eq("id", me.id);
      if (error) throw error;
      await db.from("jg_sessions").delete().eq("account_id", me.id).neq("token_hash", me.th);
      return reply({ ok: true });
    }
    if (action === "presence") {
      const playing = typeof body.playing === "string" ? body.playing.trim().slice(0, 60) || null : null;
      // Playtime: if the last ping (≤ 75s ago) said the same game, count the time since then (max 60s per ping).
      if (playing) {
        const { data: prev } = await db.from("jg_accounts").select("last_seen,playing").eq("id", me.id).single();
        const gap = prev?.last_seen ? (Date.now() - new Date(prev.last_seen).getTime()) / 1000 : 1e9;
        if (prev?.playing === playing && gap > 0 && gap <= 75) await db.rpc("jg_add_playtime", { me: me.id, g: playing, secs: Math.round(Math.min(gap, 60)) });
      }
      const upd: Record<string, unknown> = { last_seen: new Date().toISOString(), playing };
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
      return reply({ friends, incoming, outgoing, groups: await listGroups(me.id) });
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
      let mid: number | null = Number(body.message_id) || null, mbody: string | null = null, gmid: number | null = Number(body.group_message_id) || null;
      if (gmid) {
        mid = null;
        const { data: gm } = await db.from("jg_group_messages").select("id,body,sender,group_id").eq("id", gmid).maybeSingle();
        if (gm && gm.sender === them.id && await membership(gm.group_id, me.id)) mbody = gm.body; else gmid = null;
      }
      if (mid) {
        const { data: m } = await db.from("jg_messages").select("id,body,sender,recipient").eq("id", mid).maybeSingle();
        if (m && m.sender === them.id && m.recipient === me.id) mbody = m.body; else mid = null;
      }
      await db.from("jg_reports").insert({ reporter: me.id, target: them.id, message_id: mid, group_message_id: gmid, message_body: mbody, reason: String(body.reason || "").slice(0, 300) });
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

    // ---------- group chats ----------
    if (action === "groups") return reply({ groups: await listGroups(me.id) });
    if (action === "group_create") {
      if (limited("gc:" + me.id, 15)) return reply({ error: "Slow down a bit, then try again." }, 429);
      const name = cleanName(body.name);
      if (!name || /^#+$/.test(name)) return reply({ error: "Give the group a name." }, 400);
      if (await groupCount(me.id) >= GROUPS_PER_USER) return reply({ error: `You can be in up to ${GROUPS_PER_USER} groups. Leave one first.` }, 400);
      const { ok, bad } = await friendsByName(me.id, body.usernames);
      if (ok.length < 2) return reply({ error: "Pick at least 2 friends for a group chat." }, 400);
      const people = ok.slice(0, GROUP_MAX - 1);
      const { data: g, error } = await db.from("jg_groups").insert({ name, owner: me.id }).select("id").single();
      if (error) throw error;
      await db.from("jg_group_members").insert([me.id, ...people.map((p) => p.id)].map((id) => ({ group_id: g.id, account_id: id })));
      await sysMsg(g.id, (await myName(me.id)) + " made the group");
      return reply({ ok: true, id: g.id, skipped: bad });
    }
    if (action === "group_thread") {
      const g = await membership(body.id, me.id);
      if (!g) return reply({ error: "You're not in that group anymore." }, 403);
      let q = db.from("jg_group_messages").select("id,sender,body,system,created_at").eq("group_id", g.id).order("id", { ascending: false }).limit(80);
      const after = Number(body.after) || 0; if (after) q = q.gt("id", after);
      const [{ data, error }, { data: mem }, { data: blk }] = await Promise.all([
        q,
        db.from("jg_group_members").select("account_id,last_read").eq("group_id", g.id),
        db.from("jg_blocks").select("blocked").eq("blocker", me.id),
      ]);
      if (error) throw error;
      const msgs = (data || []).reverse();
      const top = msgs.length ? msgs[msgs.length - 1].id : 0;
      if (top > g.last_read) await db.from("jg_group_members").update({ last_read: top }).eq("group_id", g.id).eq("account_id", me.id);
      const ids = [...new Set([...(mem || []).map((m) => m.account_id), ...msgs.map((m) => m.sender).filter(Boolean)])];
      const people: Record<string, any> = {};
      if (ids.length) {
        const { data: accs } = await db.from("jg_accounts").select("id,username,avatar,last_seen,playing").in("id", ids);
        (accs || []).forEach((a) => (people[a.id] = a));
      }
      const blocked = new Set((blk || []).map((b) => b.blocked));
      const now = Date.now();
      const members = (mem || []).map((m) => people[m.account_id]).filter(Boolean).map((p) => {
        const online = !!p.last_seen && now - new Date(p.last_seen).getTime() < ONLINE_MS;
        return { username: p.username, avatar: p.avatar || null, online, playing: online ? p.playing || null : null, owner: p.id === g.owner, me: p.id === me.id };
      }).sort((a, b) => Number(b.owner) - Number(a.owner) || Number(b.online) - Number(a.online) || a.username.localeCompare(b.username));
      return reply({
        id: g.id, name: g.name, mine: g.owner === me.id, members,
        messages: msgs.map((m) => ({
          id: m.id, at: m.created_at, system: !!m.system, mine: m.sender === me.id,
          from: m.sender ? people[m.sender]?.username || "Former member" : null,
          avatar: m.sender ? people[m.sender]?.avatar || null : null,
          body: m.sender && blocked.has(m.sender) ? "(message from someone you blocked)" : m.body, hidden: !!(m.sender && blocked.has(m.sender)),
        })),
      });
    }
    if (action === "group_send") {
      const text = String(body.body || "").replace(/\s+/g, " ").trim().slice(0, 500);
      if (!text) return reply({ error: "Type a message first." }, 400);
      if (limited("dm:" + me.id, 150)) return reply({ error: "You're sending messages too fast. Wait a minute." }, 429);
      const g = await membership(body.id, me.id);
      if (!g) return reply({ error: "You're not in that group anymore." }, 403);
      const { data, error } = await db.from("jg_group_messages").insert({ group_id: g.id, sender: me.id, body: filterText(text) }).select("id,body,created_at").single();
      if (error) throw error;
      await Promise.all([
        db.from("jg_groups").update({ last_msg_at: data.created_at }).eq("id", g.id),
        db.from("jg_group_members").update({ last_read: data.id }).eq("group_id", g.id).eq("account_id", me.id),
      ]);
      return reply({ ok: true, message: { id: data.id, body: data.body, at: data.created_at, mine: true, system: false } });
    }
    if (action === "group_add") {
      if (limited("ga:" + me.id, 40)) return reply({ error: "Slow down a bit, then try again." }, 429);
      const g = await membership(body.id, me.id);
      if (!g) return reply({ error: "You're not in that group anymore." }, 403);
      const { count } = await db.from("jg_group_members").select("account_id", { count: "exact", head: true }).eq("group_id", g.id);
      const { ok, bad } = await friendsByName(me.id, body.usernames);
      const room = GROUP_MAX - (count || 0);
      if (room <= 0) return reply({ error: `Groups can have up to ${GROUP_MAX} people.` }, 400);
      const added: string[] = [];
      for (const p of ok.slice(0, room)) {
        if (await groupCount(p.id) >= GROUPS_PER_USER) { bad.push(p.username); continue; }
        const { error } = await db.from("jg_group_members").insert({ group_id: g.id, account_id: p.id });
        if (!error) added.push(p.username);
      }
      if (added.length) await sysMsg(g.id, (await myName(me.id)) + " added " + added.join(", "));
      return reply({ ok: true, added, skipped: bad });
    }
    if (action === "group_rename") {
      const g = await membership(body.id, me.id);
      if (!g) return reply({ error: "You're not in that group anymore." }, 403);
      const name = cleanName(body.name);
      if (!name || /^#+$/.test(name)) return reply({ error: "Give the group a name." }, 400);
      await db.from("jg_groups").update({ name }).eq("id", g.id);
      await sysMsg(g.id, (await myName(me.id)) + " renamed the group to " + name);
      return reply({ ok: true, name });
    }
    if (action === "group_leave") {
      const g = await membership(body.id, me.id);
      if (!g) return reply({ ok: true });
      const name = await myName(me.id);
      await leaveGroup(g, { id: me.id, username: name }, name + " left the group");
      return reply({ ok: true });
    }
    if (action === "group_kick") {
      const g = await membership(body.id, me.id);
      if (!g) return reply({ error: "You're not in that group anymore." }, 403);
      if (g.owner !== me.id) return reply({ error: "Only the group owner can remove people." }, 403);
      const them = await userByName(body.username);
      if (!them || them.id === me.id) return reply({ error: "No player with that username." }, 404);
      await leaveGroup(g, them, (await myName(me.id)) + " removed " + them.username);
      return reply({ ok: true });
    }
    return reply({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("jg-accounts error:", e);
    return reply({ error: "Accounts are having trouble right now. Try again soon." }, 500);
  }
});
