// Request handling for the chess-play function. `db` is a Supabase service client.
import { Chess } from "npm:chess.js@1.4.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const FIRST_MOVE_MS = 60000;
// Ranked is 5 or 10 minutes, to keep a small queue together. Friend games can also be 3+2 or untimed.
const CLOCKS: Record<string, [number | null, number]> = {
  none: [null, 0], "3+2": [180000, 2000], "5+0": [300000, 0], "10+0": [600000, 0],
};
const RANKED = ["5+0", "10+0"];
const CHALLENGE_MS = 10 * 60000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

class Fail extends Error {
  constructor(message: string, public status = 400, public extra: Record<string, unknown> = {}) { super(message); }
}
function randomHex(bytes: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
function roomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => alphabet[b % alphabet.length]).join("");
}
function cleanName(value: unknown) {
  return String(value ?? "").replace(/[^A-Za-z0-9 _-]/g, "").replace(/\s+/g, " ").trim().slice(0, 18);
}
function unwrap<T>({ data, error }: { data: T; error: any }): T {
  if (error) throw error;
  return data;
}
const publicPlayer = (p: any) => ({ id: p.id, name: p.name, rating: p.rating, games: p.games, wins: p.wins, losses: p.losses, draws: p.draws });

function loadGame(row: any) {
  const game = new Chess();
  if (row.pgn) game.loadPgn(row.pgn);
  return game;
}
// Clocks are frozen until both players have made their first move.
function clocks(row: any, plies: number, now: number) {
  let white = row.white_ms, black = row.black_ms;
  if (row.status === "playing" && row.base_ms && plies >= 2) {
    const used = Math.max(0, now - Date.parse(row.turn_started_at));
    if (plies % 2 === 0) white -= used; else black -= used;
  }
  return { white, black };
}
function publicGame(row: any) {
  const plies = loadGame(row).history().length, now = Date.now(), time = clocks(row, plies, now);
  return {
    id: row.id, code: row.code, rated: row.rated, fen: row.fen, pgn: row.pgn, status: row.status,
    result: row.result, reason: row.reason, version: row.version, draw_offer: row.draw_offer,
    white_name: row.white_name, black_name: row.black_name,
    white_rating: row.white_rating, black_rating: row.black_rating,
    white_delta: row.white_delta, black_delta: row.black_delta,
    timed: !!row.base_ms, base_ms: row.base_ms, inc_ms: row.inc_ms,
    challenge: !!row.invited_id,
    white_ms: row.base_ms ? Math.max(0, time.white) : null,
    black_ms: row.base_ms ? Math.max(0, time.black) : null,
    first_move_ms: row.status === "playing" && row.base_ms && plies < 2
      ? Math.max(0, FIRST_MOVE_MS - (now - Date.parse(row.turn_started_at))) : null,
  };
}
async function fetchGame(db: any, id: string) {
  const row = unwrap<any>(await db.from("chess_games").select("*").eq("id", id).maybeSingle());
  if (!row) throw new Fail("Game not found.", 404);
  return row;
}
async function finish(db: any, row: any, status: string, result: string | null, reason: string, extra: any = {}) {
  const done = unwrap(await db.rpc("chess_finish", {
    p_game: row.id, p_version: row.version, p_status: status, p_result: result, p_reason: reason,
    p_fen: extra.fen ?? row.fen, p_pgn: extra.pgn ?? row.pgn,
    p_white_ms: extra.white_ms ?? row.white_ms, p_black_ms: extra.black_ms ?? row.black_ms,
  }));
  return { done: !!done, row: await fetchGame(db, row.id) };
}
// A side with only a king, or a king and one minor piece, cannot win on time.
function canWin(game: any, color: string) {
  const pieces = game.board().flat().filter((p: any) => p && p.color === color && p.type !== "k");
  return pieces.length > 1 || pieces.some((p: any) => "pqr".includes(p.type));
}
// Applies timeouts and abandoned openings. Called before every use of a game.
async function settle(db: any, row: any) {
  if (row.status !== "playing" || !row.base_ms) return row;
  const game = loadGame(row), plies = game.history().length, now = Date.now();
  if (plies < 2) {
    if (now - Date.parse(row.turn_started_at) > FIRST_MOVE_MS) {
      return (await finish(db, row, "aborted", null, "no first move")).row;
    }
    return row;
  }
  const time = clocks(row, plies, now), loser = game.turn();
  if ((loser === "w" ? time.white : time.black) > 0) return row;
  const winner = loser === "w" ? "b" : "w";
  const result = canWin(game, winner) ? (winner === "w" ? "1-0" : "0-1") : "1/2-1/2";
  return (await finish(db, row, "finished", result, "timeout", {
    white_ms: Math.max(0, time.white), black_ms: Math.max(0, time.black),
  })).row;
}
// The signed-in Johnny Games account for a session token, or null. Banned accounts are refused.
async function siteAccount(db: any, token: unknown) {
  const t = String(token ?? "");
  if (!/^[0-9a-f]{64}$/.test(t)) return null;
  const session = unwrap<any>(await db.from("jg_sessions").select("account_id").eq("token_hash", await sha256(t)).maybeSingle());
  if (!session) return null;
  const acc = unwrap<any>(await db.from("jg_accounts").select("id,username,banned_at,ban_until,ban_reason")
    .eq("id", session.account_id).maybeSingle());
  if (!acc) return null;
  // koray is a permanent admin and can't be banned (same rule as the accounts service).
  if (acc.username !== "koray" && acc.banned_at && (!acc.ban_until || Date.parse(acc.ban_until) > Date.now())) {
    throw new Fail("This account is banned.", 403, { banned: true, reason: acc.ban_reason, until: acc.ban_until });
  }
  return acc as { id: string; username: string };
}
async function requireAccount(db: any, body: any) {
  const acc = await siteAccount(db, body.jg_token);
  if (!acc) throw new Fail("Log in to your Johnny Games account first.", 401);
  return acc;
}
// The chess rating attached to a site account, made on first use.
// link_secret is an old chess account key: it moves that rating onto the site account.
async function requirePlayer(db: any, body: any) {
  const acc = await requireAccount(db, body);
  const find = async () => unwrap<any>(await db.from("chess_players").select("*").eq("account_id", acc.id).maybeSingle());
  const found = await find();
  if (found) return found;
  const secret = String(body.link_secret ?? "");
  if (/^[0-9a-f]{48}$/.test(secret)) {
    const linked = unwrap<any>(await db.from("chess_players").update({ account_id: acc.id })
      .eq("secret_hash", await sha256(secret)).is("account_id", null).select("*").maybeSingle());
    if (linked) return linked;
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const name = attempt ? `${acc.username} ${attempt + 1}` : acc.username;
    const { data, error } = await db.from("chess_players")
      .insert({ name, name_key: name.toLowerCase(), account_id: acc.id, secret_hash: await sha256(randomHex(24)) })
      .select("*").single();
    if (!error) return data;
    if (error.code !== "23505") throw error;
    const raced = await find();
    if (raced) return raced;
  }
  throw new Fail("Could not set up your chess rating. Please try again.", 500);
}
async function unclaimed(db: any, playerId: string) {
  const rows = unwrap<any[]>(await db.from("chess_rewards").select("amount").eq("player_id", playerId).is("claimed_at", null));
  return rows.reduce((sum, r) => sum + r.amount, 0);
}
async function friendIds(db: any, me: string) {
  const rows = unwrap<any[]>(await db.from("jg_friends").select("requester,addressee")
    .or(`requester.eq.${me},addressee.eq.${me}`).eq("status", "accepted").limit(500));
  const blocks = unwrap<any[]>(await db.from("jg_blocks").select("blocker,blocked")
    .or(`blocker.eq.${me},blocked.eq.${me}`));
  const blocked = new Set(blocks.flatMap((b) => [b.blocker, b.blocked]));
  return rows.map((r) => (r.requester === me ? r.addressee : r.requester)).filter((id) => !blocked.has(id));
}
async function createGame(db: any, values: any, withCode: boolean) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await db.from("chess_games")
      .insert({ ...values, code: withCode ? roomCode() : null }).select("*").single();
    if (!error) return data;
    if (error.code !== "23505") throw error;
  }
  throw new Fail("Could not create a game. Please try again.", 500);
}
function clockValues(tc: unknown) {
  const [base, inc] = CLOCKS[String(tc)] ?? CLOCKS.none;
  return { base_ms: base, inc_ms: inc, white_ms: base, black_ms: base };
}
// Seats the second player of a waiting game and starts it.
async function sit(db: any, row: any, name: string) {
  const token = randomHex(24), now = new Date().toISOString();
  const data = unwrap<any>(await db.from("chess_games").update({
    black_name: name, black_token: token, status: "playing",
    version: row.version + 1, updated_at: now, turn_started_at: now,
  }).eq("id", row.id).eq("version", row.version).eq("status", "waiting").select("*").maybeSingle());
  if (!data) throw new Fail("That game is no longer open.", 409);
  return { game: publicGame(data), token, color: "black" };
}
async function activeRatedGame(db: any, playerId: string) {
  for (const side of ["white_id", "black_id"]) {
    const rows = unwrap<any[]>(await db.from("chess_games").select("*").eq(side, playerId).eq("status", "playing"));
    for (const row of rows) {
      const settled = await settle(db, row);
      if (settled.status === "playing") return settled;
    }
  }
  return null;
}
const seat = (row: any, playerId: string) => {
  const color = row.white_id === playerId ? "white" : "black";
  return { game: publicGame(row), color, token: color === "white" ? row.white_token : row.black_token };
};

async function run(db: any, body: any) {
  const action = String(body.action ?? "");
  if (action === "me") {
    const player = await requirePlayer(db, body);
    return { player: publicPlayer(player), rewards: await unclaimed(db, player.id) };
  }
  if (action === "claim") {
    // Marking and reading in one update means a reward can only be handed out once.
    const player = await requirePlayer(db, body);
    const rows = unwrap<any[]>(await db.from("chess_rewards").update({ claimed_at: new Date().toISOString() })
      .eq("player_id", player.id).is("claimed_at", null).select("amount"));
    return { amount: rows.reduce((sum, r) => sum + r.amount, 0) };
  }
  if (action === "visit") {
    return unwrap(await db.rpc("chess_visit", { p_visitor: String(body.visitor ?? ""), p_started: body.started === true }));
  }
  if (action === "leaderboard") {
    const rows = unwrap<any[]>(await db.from("chess_players").select("*").gt("games", 0)
      .order("rating", { ascending: false }).order("games", { ascending: false }).limit(50));
    return { players: rows.map(publicPlayer) };
  }
  if (action === "queue") {
    const player = await requirePlayer(db, body);
    const active = await activeRatedGame(db, player.id);
    if (active) {
      unwrap(await db.from("chess_queue").delete().eq("player_id", player.id));
      return seat(active, player.id);
    }
    const tc = RANKED.includes(body.tc) ? body.tc : "10+0";
    const [base, inc] = CLOCKS[tc];
    const id = unwrap<string | null>(await db.rpc("chess_match", { p_player: player.id, p_base: base, p_inc: inc }));
    if (!id) return { waiting: true };
    return seat(await fetchGame(db, id), player.id);
  }
  if (action === "cancel") {
    const player = await requirePlayer(db, body);
    unwrap(await db.from("chess_queue").delete().eq("player_id", player.id).is("game_id", null));
    // A pairing may already have happened; hand it back so it is not silently abandoned.
    const active = await activeRatedGame(db, player.id);
    return active ? seat(active, player.id) : { cancelled: true };
  }
  if (action === "create") {
    const acc = await siteAccount(db, body.jg_token);
    const token = randomHex(24), name = acc?.username ?? (cleanName(body.name) || "Player");
    const data = await createGame(db, { white_name: name, white_token: token, ...clockValues(body.tc) }, true);
    return { game: publicGame(data), token, color: "white" };
  }
  if (action === "join") {
    const code = String(body.code ?? "").toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) throw new Fail("Enter a 4-letter room code.");
    const acc = await siteAccount(db, body.jg_token);
    const row = unwrap<any>(await db.from("chess_games").select("*").eq("code", code).maybeSingle());
    if (!row) throw new Fail("Room not found. Check the code.", 404);
    if (row.status !== "waiting") throw new Fail("That room is no longer open.", 409);
    return sit(db, row, acc?.username ?? (cleanName(body.name) || "Guest"));
  }
  if (action === "friends") {
    const me = await requireAccount(db, body);
    const ids = await friendIds(db, me.id);
    const people = ids.length ? unwrap<any[]>(await db.from("jg_accounts").select("id,username,last_seen").in("id", ids)) : [];
    const friends = people.map((p) => ({ username: p.username, online: !!p.last_seen && Date.now() - Date.parse(p.last_seen) < 120000 }))
      .sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username));
    const waiting = unwrap<any[]>(await db.from("chess_games").select("*").eq("invited_id", me.id).eq("status", "waiting")
      .gt("created_at", new Date(Date.now() - CHALLENGE_MS).toISOString()));
    const challenges = waiting.filter((g) => ids.includes(g.white_account))
      .map((g) => ({ id: g.id, from: g.white_name, base_ms: g.base_ms, inc_ms: g.inc_ms }));
    return { friends, challenges };
  }
  if (action === "challenge") {
    const me = await requireAccount(db, body);
    const them = unwrap<any>(await db.from("jg_accounts").select("id,username")
      .eq("username", String(body.username ?? "").toLowerCase()).maybeSingle());
    if (!them || !(await friendIds(db, me.id)).includes(them.id)) throw new Fail("You can only challenge your friends.", 403);
    const open = unwrap<any[]>(await db.from("chess_games").select("*").eq("white_account", me.id).eq("status", "waiting"));
    // Don't message the same friend again while an earlier challenge to them is fresh.
    const recent = open.some((g) => g.invited_id === them.id && Date.now() - Date.parse(g.created_at) < 60000);
    for (const g of open) if (g.invited_id) await finish(db, g, "aborted", null, "replaced");
    const token = randomHex(24);
    const data = await createGame(db, {
      white_name: me.username, white_token: token, white_account: me.id, invited_id: them.id, ...clockValues(body.tc),
    }, false);
    if (!recent) {
      unwrap(await db.from("jg_messages").insert({
        sender: me.id, recipient: them.id, body: "♟️ I challenged you to chess! Open Johnny Chess to accept.",
      }));
    }
    return { game: publicGame(data), token, color: "white" };
  }
  if (action === "accept" || action === "refuse") {
    const me = await requireAccount(db, body);
    if (!UUID.test(String(body.game_id ?? ""))) throw new Fail("Unknown challenge.");
    const row = await fetchGame(db, String(body.game_id));
    if (row.invited_id !== me.id) throw new Fail("That challenge isn't for you.", 403);
    if (row.status !== "waiting" || Date.now() - Date.parse(row.created_at) > CHALLENGE_MS) {
      throw new Fail("That challenge has expired.", 409);
    }
    if (action === "accept") return sit(db, row, me.username);
    await finish(db, row, "aborted", null, "declined");
    return { declined: true };
  }

  const id = String(body.game_id ?? "");
  if (!UUID.test(id)) throw new Fail("Unknown action or game.");
  let row = await settle(db, await fetchGame(db, id));
  if (action === "state") return { game: publicGame(row) };

  const token = String(body.token ?? "");
  const color = token && token === row.white_token ? "white" : token && token === row.black_token ? "black" : "";
  if (!color) throw new Fail("Your seat in this game was not recognised.", 403);
  const stale = () => new Fail("The game changed. Latest position loaded.", 409, { game: publicGame(row) });
  if (row.status === "finished" || row.status === "aborted") throw stale();
  const update = async (values: any) => {
    const data = unwrap<any>(await db.from("chess_games")
      .update({ ...values, version: row.version + 1, updated_at: new Date().toISOString() })
      .eq("id", row.id).eq("version", row.version).select("*").maybeSingle());
    if (!data) { row = await fetchGame(db, row.id); throw stale(); }
    return { game: publicGame(data) };
  };
  const end = async (status: string, result: string | null, reason: string, extra: any = {}) => {
    const out = await finish(db, row, status, result, reason, extra);
    row = out.row;
    if (!out.done) throw stale();
    return { game: publicGame(row) };
  };
  const game = loadGame(row), plies = game.history().length;

  if (action === "resign") {
    if (row.status === "waiting" || plies < 2) return end("aborted", null, "aborted");
    const time = clocks(row, plies, Date.now());
    return end("finished", color === "white" ? "0-1" : "1-0", "resignation",
      row.base_ms ? { white_ms: Math.max(0, time.white), black_ms: Math.max(0, time.black) } : {});
  }
  if (row.status !== "playing") throw new Fail("Waiting for an opponent.", 409);
  if (action === "draw") {
    if (plies < 2) throw new Fail("Make a move each before offering a draw.", 409);
    if (row.draw_offer && row.draw_offer !== color) {
      const time = clocks(row, plies, Date.now());
      return end("finished", "1/2-1/2", "agreement",
        row.base_ms ? { white_ms: Math.max(0, time.white), black_ms: Math.max(0, time.black) } : {});
    }
    return update({ draw_offer: color });
  }
  if (action === "decline") {
    if (!row.draw_offer || row.draw_offer === color) throw stale();
    return update({ draw_offer: null });
  }
  if (action === "move") {
    if (Number(body.version) !== row.version) throw stale();
    if ((game.turn() === "w" ? "white" : "black") !== color) throw new Fail("It is not your turn.", 403);
    const now = Date.now(), time = clocks(row, plies, now);
    try { game.move({ from: String(body.from), to: String(body.to), promotion: String(body.promotion || "q") }); }
    catch (_) { throw new Fail("That is not a legal move."); }
    const values: any = { fen: game.fen(), pgn: game.pgn(), turn_started_at: new Date(now).toISOString(), draw_offer: null };
    if (row.base_ms) {
      values.white_ms = Math.max(0, time.white); values.black_ms = Math.max(0, time.black);
      if (plies >= 2) values[color + "_ms"] += row.inc_ms;
    }
    if (game.isGameOver()) {
      let result = "1/2-1/2", reason = "fifty-move rule";
      if (game.isCheckmate()) { result = color === "white" ? "1-0" : "0-1"; reason = "checkmate"; }
      else if (game.isStalemate()) reason = "stalemate";
      else if (game.isThreefoldRepetition()) reason = "repetition";
      else if (game.isInsufficientMaterial()) reason = "insufficient material";
      return end("finished", result, reason, values);
    }
    return update(values);
  }
  throw new Fail("Unknown action.");
}

export function createHandler(db: any) {
  return async (req: Request) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
    try {
      return json(await run(db, await req.json()));
    } catch (error) {
      if (error instanceof Fail) return json({ error: error.message, ...error.extra }, error.status);
      console.error(error);
      return json({ error: "The chess service hit an error. Please try again." }, 500);
    }
  };
}
