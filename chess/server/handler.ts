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
    timed: !!row.base_ms,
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
async function requirePlayer(db: any, secret: unknown) {
  const s = String(secret ?? "");
  if (!/^[0-9a-f]{48}$/.test(s)) throw new Fail("Sign in to play rated games.", 401);
  const player = unwrap<any>(await db.from("chess_players").select("*").eq("secret_hash", await sha256(s)).maybeSingle());
  if (!player) throw new Fail("That account key was not recognised.", 401);
  return player;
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
  if (action === "register") {
    const name = cleanName(body.name);
    if (name.length < 3) throw new Fail("Names need at least 3 letters or numbers.");
    const secret = randomHex(24);
    const { data, error } = await db.from("chess_players")
      .insert({ name, name_key: name.toLowerCase(), secret_hash: await sha256(secret) }).select("*").single();
    if (error?.code === "23505") throw new Fail("That name is taken. Try another.", 409);
    if (error) throw error;
    return { secret, player: publicPlayer(data) };
  }
  if (action === "me") return { player: publicPlayer(await requirePlayer(db, body.secret)) };
  if (action === "leaderboard") {
    const rows = unwrap<any[]>(await db.from("chess_players").select("*").gt("games", 0)
      .order("rating", { ascending: false }).order("games", { ascending: false }).limit(50));
    return { players: rows.map(publicPlayer) };
  }
  if (action === "queue") {
    const player = await requirePlayer(db, body.secret);
    const active = await activeRatedGame(db, player.id);
    if (active) {
      unwrap(await db.from("chess_queue").delete().eq("player_id", player.id));
      return seat(active, player.id);
    }
    const id = unwrap<string | null>(await db.rpc("chess_match", { p_player: player.id }));
    if (!id) return { waiting: true };
    return seat(await fetchGame(db, id), player.id);
  }
  if (action === "cancel") {
    const player = await requirePlayer(db, body.secret);
    unwrap(await db.from("chess_queue").delete().eq("player_id", player.id).is("game_id", null));
    // A pairing may already have happened; hand it back so it is not silently abandoned.
    const active = await activeRatedGame(db, player.id);
    return active ? seat(active, player.id) : { cancelled: true };
  }
  if (action === "create") {
    const token = randomHex(24), name = cleanName(body.name) || "Player";
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data, error } = await db.from("chess_games")
        .insert({ code: roomCode(), white_name: name, white_token: token }).select("*").single();
      if (!error) return { game: publicGame(data), token, color: "white" };
      if (error.code !== "23505") throw error;
    }
    throw new Fail("Could not create a room. Please try again.", 500);
  }
  if (action === "join") {
    const code = String(body.code ?? "").toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) throw new Fail("Enter a 4-letter room code.");
    const row = unwrap<any>(await db.from("chess_games").select("*").eq("code", code).maybeSingle());
    if (!row) throw new Fail("Room not found. Check the code.", 404);
    if (row.status !== "waiting") throw new Fail("That room is no longer open.", 409);
    const token = randomHex(24);
    const data = unwrap<any>(await db.from("chess_games").update({
      black_name: cleanName(body.name) || "Player", black_token: token, status: "playing",
      version: row.version + 1, updated_at: new Date().toISOString(),
    }).eq("id", row.id).eq("version", row.version).select("*").maybeSingle());
    if (!data) throw new Fail("Someone else just joined that room.", 409);
    return { game: publicGame(data), token, color: "black" };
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
