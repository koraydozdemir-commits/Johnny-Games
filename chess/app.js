import { Chess } from "./vendor/chess.js";
import { Engine } from "./engine.js";
import { classify, winWhite, KINDS } from "./review.js";

const API = window.CHESS_API || "https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/chess-play";
const FILES = "abcdefgh";
const BOTS = {
  easy: { name: "Computer (Easy)", skill: 0, depth: 1, random: 0.35 },
  medium: { name: "Computer (Medium)", skill: 3, depth: 4, random: 0.1 },
  hard: { name: "Computer (Hard)", skill: 10, depth: 9, random: 0 },
  max: { name: "Computer (Maximum)", skill: 20, depth: 18, random: 0 },
};
const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
const piece = (p) => `chess/pieces/${p.color}${p.type.toUpperCase()}.svg`;
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; } };
const write = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };

const engine = new Engine();
let account = null;      // {player} for the signed-in Johnny Games account
let token = "";
const prefs = read("jg_chess_prefs") || {};
const CLOCKS = { none: null, "3+2": [180000, 2000], "5+0": [300000, 0], "10+0": [600000, 0] };
let game = new Chess();
let session = null;      // {mode:"ranked"|"friend"|"bot", color, id, token, level, info, result, reason}
let orientation = "white";
let viewPly = null;      // null follows the live position
let selected = null;
let review = null;       // result of classify() plus positions
let reviewing = 0;       // generation counter, so a stale review can be dropped
let busy = false;
let searching = 0;       // generation of the active matchmaking loop
let clockStamp = 0;
let localStamp = 0;      // when the running local clock was last charged
let soundOn = read("jg_chess_sound") !== false;
let audio = null;

function say(text = "", type = "") { $("message").textContent = text; $("message").className = type; }
function tab(name) {
  document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
  ["play", "game", "ranks"].forEach((t) => $("tab-" + t).classList.toggle("hidden", t !== name));
  if (name === "ranks") loadRanks();
}
function sound(capture) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    osc.type = "triangle"; osc.frequency.setValueAtTime(capture ? 190 : 330, t); osc.frequency.exponentialRampToValueAtTime(90, t + 0.09);
    gain.gain.setValueAtTime(0.25, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t + 0.13);
  } catch (_) {}
}
const jg = () => read("jg_account") || {};
async function api(body) {
  if (jg().token) body = { jg_token: jg().token, ...body };
  let response;
  try { response = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch (_) { throw new Error("Can't reach the chess server. Check your connection."); }
  const data = await response.json().catch(() => ({ error: "The chess server sent an unreadable reply." }));
  if (!response.ok) { if (data.banned) window.JGBanned?.(data); const error = new Error(data.error || "Chess request failed."); error.data = data; error.status = response.status; throw error; }
  return data;
}

/* ---------- state helpers ---------- */
const history = () => game.history({ verbose: true });
const shownPly = () => viewPly ?? history().length;
const over = () => !!session?.result;
const live = () => !!session && !over();
const waiting = () => session?.info?.status === "waiting";
const online = () => !!session && (session.mode === "ranked" || session.mode === "friend");
const isLocal = () => session?.mode === "local";
const mySide = () => (isLocal() ? game.turn() : session.color[0]);
const myTurn = () => live() && !waiting() && viewPly === null && game.turn() === mySide();
function fenAt(ply) { const h = history(); return ply === 0 ? (h[0]?.before || game.fen()) : h[ply - 1].after; }
function save() {
  if (!session) return write("jg_chess_session", null);
  chargeClock();
  const { info, ...rest } = session;
  write("jg_chess_session", { ...rest, pgn: game.pgn() });
}
function names() {
  if (!session || isLocal()) return { white: "White", black: "Black" };
  if (session.mode === "bot") {
    const you = account?.player.name || "You", bot = BOTS[session.level].name;
    return session.color === "white" ? { white: you, black: bot } : { white: bot, black: you };
  }
  return { white: session.info?.white_name || "White", black: session.info?.black_name || "Waiting…" };
}

/* ---------- board ---------- */
function squareOrder() {
  const out = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const x = orientation === "white" ? c : 7 - c, y = orientation === "white" ? r : 7 - r;
    out.push({ name: FILES[x] + (8 - y), r, c, light: (x + y) % 2 === 0 });
  }
  return out;
}
const coords = (square) => {
  const x = FILES.indexOf(square[0]), y = 8 - Number(square[1]);
  return orientation === "white" ? { x, y } : { x: 7 - x, y: 7 - y };
};
function badge(kind) {
  const node = el("span", "badge", KINDS[kind].mark);
  node.style.background = KINDS[kind].color; node.title = KINDS[kind].label;
  return node;
}
function renderBoard(animate) {
  const ply = shownPly(), position = new Chess(fenAt(ply)), moves = history(), last = moves[ply - 1];
  const rated = review && ply > 0 ? review.moves[ply - 1] : null;
  const targets = selected ? position.moves({ square: selected, verbose: true }) : [];
  const board = $("board");
  board.replaceChildren();
  $("board").classList.toggle("face", isLocal() && session.view === "face");
  for (const sq of squareOrder()) {
    const node = el("div", "sq " + (sq.light ? "light" : "dark")), p = position.get(sq.name);
    node.dataset.square = sq.name;
    if (last && (last.from === sq.name || last.to === sq.name)) node.classList.add("last");
    if (selected === sq.name) node.classList.add("sel");
    if (p && p.type === "k" && p.color === position.turn() && position.inCheck()) node.classList.add("check");
    if (targets.some((m) => m.to === sq.name)) node.classList.add("target", ...(p ? ["take"] : []));
    if (sq.c === 0) node.append(el("span", "coord rank", sq.name[1]));
    if (sq.r === 7) node.append(el("span", "coord file", sq.name[0]));
    if (p) {
      const img = el("img"); img.src = piece(p); img.alt = (p.color === "w" ? "white " : "black ") + p.type; img.draggable = false; img.dataset.color = p.color;
      node.append(img);
      if (animate && last && last.to === sq.name && img.animate) {
        const a = coords(last.from), b = coords(last.to), size = board.clientWidth / 8;
        img.classList.add("moving");
        img.animate([{ transform: `translate(${(a.x - b.x) * size}px,${(a.y - b.y) * size}px)` }, { transform: "none" }], { duration: 150, easing: "ease-out" });
      }
    }
    if (rated && last.to === sq.name) {
      if (sq.c === 7) node.classList.add("edge-right");
      if (sq.r === 0) node.classList.add("edge-top");
      node.append(badge(rated.kind));
    }
    board.append(node);
  }
  // Best-move arrow: shown when the move played was not the engine's choice.
  const arrows = $("arrows");
  arrows.innerHTML = "";
  if (rated && rated.best && !["book", "forced"].includes(rated.kind)) {
    const a = coords(rated.best.slice(0, 2)), b = coords(rated.best.slice(2, 4));
    const x1 = a.x + 0.5, y1 = a.y + 0.5, x2 = b.x + 0.5, y2 = b.y + 0.5, angle = Math.atan2(y2 - y1, x2 - x1);
    const point = (d, side) => `${x2 - Math.cos(angle) * d - Math.sin(angle) * side},${y2 - Math.sin(angle) * d + Math.cos(angle) * side}`;
    arrows.innerHTML = `<line x1="${x1}" y1="${y1}" x2="${x2 - Math.cos(angle) * 0.35}" y2="${y2 - Math.sin(angle) * 0.35}" stroke="#4f9d2f" stroke-width="0.17" stroke-linecap="round"/><polygon points="${x2},${y2} ${point(0.42, 0.26)} ${point(0.42, -0.26)}" fill="#4f9d2f"/>`;
  }
}
function material(color) {
  const position = new Chess(fenAt(shownPly())), start = { p: 8, n: 2, b: 2, r: 2, q: 1 }, value = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const count = { w: {}, b: {} };
  let score = 0;
  for (const p of position.board().flat()) if (p && p.type !== "k") { count[p.color][p.type] = (count[p.color][p.type] || 0) + 1; score += value[p.type] * (p.color === color ? 1 : -1); }
  const enemy = color === "w" ? "b" : "w", taken = [];
  for (const type of ["p", "n", "b", "r", "q"]) for (let i = count[enemy][type] || 0; i < start[type]; i++) taken.push({ color: enemy, type });
  return { taken, score };
}
function formatClock(ms) {
  const total = Math.max(0, ms) / 1000;
  if (total < 20) return total.toFixed(1);
  return Math.floor(total / 60) + ":" + String(Math.floor(total % 60)).padStart(2, "0");
}
// Local games keep their own clock. It starts once White has moved.
function chargeClock() {
  if (!isLocal() || !session.clock) return;
  const now = performance.now();
  if (live() && history().length) session.clock[game.turn()] -= now - localStamp;
  localStamp = now;
}
function clockFor(color) {
  if (isLocal() && session.clock) {
    const running = live() && history().length > 0 && game.turn() === color[0];
    return { ms: session.clock[color[0]] - (running ? performance.now() - localStamp : 0), running };
  }
  const info = session?.info;
  if (!info?.timed) return null;
  let ms = info[color + "_ms"];
  const running = info.status === "playing" && info.first_move_ms === null && game.turn() === color[0];
  if (running) ms -= performance.now() - clockStamp;
  return { ms, running };
}
function renderPlayers() {
  const label = names(), bottom = orientation, top = orientation === "white" ? "black" : "white";
  for (const [id, color] of [["top-player", top], ["bottom-player", bottom]]) {
    const row = $(id), info = session?.info;
    row.replaceChildren();
    const avatar = el("div", "avatar"), king = el("img"); king.src = piece({ color: color[0], type: "k" }); king.alt = color; avatar.append(king);
    const who = el("div", "who");
    let title = label[color];
    if (info?.rated) {
      title += ` (${info[color + "_rating"]})`;
      const delta = info[color + "_delta"];
      if (delta !== null && delta !== undefined) title += ` ${delta >= 0 ? "+" : ""}${delta}`;
    }
    const { taken, score } = material(color[0]), strip = el("div", "taken");
    taken.forEach((p) => { const img = el("img"); img.src = piece(p); img.alt = ""; strip.append(img); });
    if (score > 0) strip.append(el("span", "", "+" + score));
    who.append(el("b", "", title), strip);
    row.append(avatar, who);
    if (clockFor(color)) { const clock = el("div", "clock"); clock.dataset.color = color; row.append(clock); }
  }
  tickClocks();
}
function tickClocks() {
  if (isLocal() && session.clock && live() && history().length && clockFor(game.turn() === "w" ? "white" : "black").ms <= 0) {
    chargeClock();
    const winner = game.turn() === "w" ? "b" : "w";
    const material = game.board().flat().filter((p) => p && p.color === winner && p.type !== "k");
    const canWin = material.length > 1 || material.some((p) => "pqr".includes(p.type));
    finishGame(canWin ? (winner === "w" ? "1-0" : "0-1") : "1/2-1/2", "timeout");
  }
  document.querySelectorAll(".clock").forEach((node) => {
    const clock = clockFor(node.dataset.color);
    if (!clock) return;
    node.textContent = formatClock(clock.ms);
    node.className = "clock" + (clock.running ? (clock.ms < 30000 ? " active low" : " active") : "");
  });
}

/* ---------- side panel ---------- */
const REASONS = { checkmate: "by checkmate", resignation: "by resignation", timeout: "on time", stalemate: "by stalemate", repetition: "by repetition", agreement: "by agreement", "insufficient material": "by insufficient material", "fifty-move rule": "by the fifty-move rule" };
function outcome() {
  if (!over()) return null;
  if (session.result === "aborted") return { title: "Game aborted", detail: session.reason === "declined" ? "Challenge declined." : "No rating change." };
  const how = REASONS[session.reason] || "";
  if (session.result === "1/2-1/2") return { title: "Draw", detail: how };
  const winner = session.result === "1-0" ? "white" : "black";
  const delta = session.info?.[session.color + "_delta"];
  const who = winner === "white" ? "White" : "Black";
  return { title: isLocal() ? who + " wins!" : winner === session.color ? "You won!" : "You lost", detail: `${winner === "white" ? "White" : "Black"} wins ${how}` + (delta !== null && delta !== undefined ? ` · Elo ${delta >= 0 ? "+" : ""}${delta}` : "") };
}
function renderStatus() {
  const status = $("status"), done = outcome(), info = session?.info;
  let title = "No game yet.", detail = "Start one from the Play tab.";
  if (done) ({ title, detail } = done);
  else if (waiting()) { title = "Waiting for your friend"; detail = info.challenge ? "Challenge sent. They have 10 minutes to accept." : "Send them the room code " + info.code + "."; }
  else if (session) {
    title = isLocal() ? (game.turn() === "w" ? "White to move" : "Black to move") : game.turn() === session.color[0] ? "Your move" : session.mode === "bot" ? "Computer is thinking…" : "Opponent's move";
    const speed = info?.base_ms ? info.base_ms / 60000 + " min" + (info.inc_ms ? " + " + info.inc_ms / 1000 + "s" : "") : "no clock";
    detail = session.mode === "ranked" ? "Ranked · " + speed : session.mode === "friend" ? "Friendly game · " + speed : isLocal() ? "Two players on this device" : BOTS[session.level].name;
    if (info?.first_move_ms != null) detail += " · first move needed within 60s";
    if (info?.draw_offer) detail = info.draw_offer === session.color ? "Draw offer sent." : "Your opponent offers a draw.";
  }
  status.replaceChildren(document.createTextNode(title), el("small", "", detail));
  const offered = live() && info?.draw_offer && info.draw_offer !== session.color;
  $("live-actions").classList.toggle("hidden", !live());
  $("resign").textContent = online() && history().length < 2 ? (waiting() ? "Cancel game" : "Abort") : "Resign";
  $("draw").classList.toggle("hidden", session?.mode === "bot" || waiting());
  $("draw").textContent = isLocal() ? "Agree draw" : offered ? "Accept draw" : "Offer draw";
  $("draw").disabled = history().length < 2 || (online() && info?.draw_offer === session?.color);
  $("undo").classList.toggle("hidden", online());
  $("undo").disabled = !history().length || (session?.mode === "bot" && history().length < (session.color === "black" ? 2 : 1));
  $("decline").classList.toggle("hidden", !offered);
  $("review").classList.toggle("hidden", !(over() && history().length >= 2 && !review));
  $("share").classList.toggle("hidden", !(waiting() && live() && info.code));
  $("code").textContent = info?.code || "";
  // Only an online game has to be finished first. Computer and local games can be replaced.
  const locked = live() && online();
  ["find", "create", "join", "bot", "local"].forEach((id) => { $(id).disabled = locked; });
}
function renderMoves() {
  const list = $("moves"), moves = history(), ply = shownPly();
  list.replaceChildren();
  for (let i = 0; i < moves.length; i += 2) {
    const row = el("li"); row.append(el("span", "", i / 2 + 1 + "."));
    for (const j of [i, i + 1]) {
      if (!moves[j]) continue;
      const button = el("button");
      if (review) button.append(badge(review.moves[j].kind));
      button.append(el("span", "", moves[j].san));
      if (ply === j + 1) button.classList.add("on");
      button.onclick = () => go(j + 1);
      row.append(button);
    }
    list.append(row);
  }
  const current = list.querySelector(".on");
  if (current) list.scrollTop = current.parentElement.offsetTop - list.offsetTop - list.clientHeight / 2;
  $("opening").textContent = review?.opening || "";
}
function evalText(score) {
  if (score.mate !== undefined) return Math.abs(score.mate) < 1 ? "#" : "M" + Math.abs(score.mate);
  return (Math.abs(score.cp) / 100).toFixed(1);
}
function renderReview() {
  const coach = $("coach"), bar = $("evalbar"), ply = shownPly();
  coach.classList.toggle("hidden", !review);
  bar.classList.toggle("hidden", !review);
  $("summary").classList.toggle("hidden", !review);
  if (!review) return;
  const score = review.positions[ply].lines[0].score;
  bar.classList.toggle("flipped", orientation === "black");
  $("evalfill").style.height = winWhite(score) * 100 + "%";
  $("evaltext").textContent = evalText(score);
  coach.replaceChildren();
  const text = el("div");
  if (ply === 0) text.append(el("b", "", "Review ready."), el("small", "", "Press ▶ to step through the game."));
  else {
    const rated = review.moves[ply - 1], move = history()[ply - 1], kind = rated.kind;
    const phrases = { brilliant: "is brilliant!", great: "is a great move!", best: "is the best move.", excellent: "is excellent.", good: "is a good move.", book: "is a book move.", forced: "was the only legal move.", inaccuracy: "is an inaccuracy.", mistake: "is a mistake.", miss: "is a miss. A big chance slipped by.", blunder: "is a blunder." };
    let better = "";
    if (rated.best && !["book", "forced", "best", "great", "brilliant"].includes(kind)) {
      const position = new Chess(move.before);
      const m = position.move({ from: rated.best.slice(0, 2), to: rated.best.slice(2, 4), promotion: rated.best[4] });
      better = `Best was ${m.san}. `;
    }
    const lead = rated.score.mate !== undefined ? (rated.score.mate > 0 ? "White" : "Black") + " has a forced mate." : "Eval " + (rated.score.cp >= 0 ? "+" : "-") + evalText(rated.score);
    coach.append(badge(kind));
    const done = new Chess(move.after).isCheckmate();
    text.append(el("b", "", `${move.san} ${phrases[kind]}`), el("small", "", better + (done ? "Checkmate." : lead)));
  }
  coach.append(text);
  const cursor = $("cursor");
  if (cursor) { const x = (ply / (review.positions.length - 1)) * 100; cursor.setAttribute("x1", x); cursor.setAttribute("x2", x); }
}
function renderSummary() {
  const box = $("summary"), label = names();
  box.replaceChildren(el("h2", "", "Game Review"));
  const acc = el("div", "acc");
  for (const color of ["white", "black"]) {
    const side = el("div"); side.append(el("b", "", label[color]), el("strong", "", review[color].accuracy ?? "–"));
    acc.append(side); if (color === "white") acc.append(el("span", "", "Accuracy"));
  }
  const table = el("table", "counts");
  for (const [kind, info] of Object.entries(KINDS)) {
    if (kind === "forced") continue;
    const row = el("tr"), name = el("td", "label"), w = review.white.counts[kind], b = review.black.counts[kind];
    name.append(badge(kind), el("span", "", info.label));
    const a = el("td", w ? "" : "zero", w), c = el("td", b ? "" : "zero", b);
    row.append(a, name, c); table.append(row);
  }
  const n = review.positions.length - 1;
  const points = review.positions.map((p, i) => `${(i / n) * 100},${100 - winWhite(p.lines[0].score) * 100}`).join(" ");
  const dots = review.moves.map((m, i) => ["brilliant", "great", "mistake", "miss", "blunder"].includes(m.kind)
    ? `<line x1="${((i + 1) / n) * 100}" x2="${((i + 1) / n) * 100}" y1="${100 - winWhite(m.score) * 100}" y2="${100 - winWhite(m.score) * 100}" stroke="${KINDS[m.kind].color}" stroke-width="8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : "").join("");
  const holder = el("div");
  holder.innerHTML = `<svg class="graph" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Evaluation graph"><polygon points="0,100 ${points} 100,100" fill="#f4ead7"/><line x1="0" x2="100" y1="50" y2="50" stroke="#a98762" stroke-width="1" vector-effect="non-scaling-stroke"/><line id="cursor" x1="0" x2="0" y1="0" y2="100" stroke="#f4a51d" stroke-width="2" vector-effect="non-scaling-stroke"/>${dots}</svg>`;
  holder.firstChild.onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); go(Math.round(((e.clientX - r.left) / r.width) * n)); };
  const key = el("button", "btn wide", "Next key moment →");
  key.onclick = () => {
    const wanted = ["brilliant", "great", "mistake", "miss", "blunder"], from = shownPly();
    for (let i = 1; i <= n; i++) { const ply = ((from + i - 1) % n) + 1; if (wanted.includes(review.moves[ply - 1].kind)) return go(ply); }
    say("No big swings in this game.");
  };
  box.append(acc, holder.firstChild, key, table);
}
function render(animate = false) {
  // On phones the menu sits above the board until there is a game.
  document.querySelector(".layout").classList.toggle("idle", !session);
  renderBoard(animate); renderPlayers(); renderStatus(); renderMoves(); renderReview();
  const done = outcome();
  if (!done) $("banner").classList.add("hidden");
  $("first").disabled = $("prev").disabled = shownPly() === 0;
  $("next").disabled = $("last").disabled = shownPly() >= history().length;
}
function go(ply) {
  const max = history().length, target = Math.max(0, Math.min(max, ply)), forward = target === shownPly() + 1;
  viewPly = target === max && !review ? null : target;
  selected = null; $("banner").classList.add("hidden");
  render(forward);
  if (forward && target) sound(!!history()[target - 1].captured);
}
function showBanner() {
  const done = outcome(), banner = $("banner");
  banner.replaceChildren(el("h3", "", done.title), el("p", "", done.detail));
  if (history().length >= 2) { const b = el("button", "btn primary wide", "★ Game Review"); b.onclick = runReview; banner.append(b); }
  const again = session.mode === "ranked" ? ["New ranked match", () => { reset(); tab("play"); findMatch(); }]
    : session.mode === "bot" ? ["Rematch", () => startBot(session.level, session.color)]
    : isLocal() ? ["Rematch", () => startLocal(session.view, session.tc)] : null;
  if (again) { const b = el("button", "btn wide", again[0]); b.onclick = again[1]; banner.append(b); }
  const close = el("button", "btn wide", "Close"); close.onclick = () => banner.classList.add("hidden"); banner.append(close);
  banner.classList.remove("hidden");
}
function finishGame(result, reason) {
  chargeClock();
  session.result = result; session.reason = reason;
  selected = null; $("promotion").classList.add("hidden");
  save(); render(); showBanner(); refreshAccount();
}

/* ---------- game flow ---------- */
function reset() {
  reviewing++; review = null; session = null; game = new Chess(); viewPly = null; selected = null; $("review").disabled = false;
  $("progress").classList.add("hidden"); $("banner").classList.add("hidden");
  save(); say(); render();
}
function applyServer(info) {
  if (!online() || info.id !== session.id) return;
  if (session.info && info.version < session.info.version) return;
  const wasOver = over(), before = history().length, wasWaiting = waiting();
  session.info = info; clockStamp = performance.now();
  if (wasWaiting && info.status === "playing") { tab("game"); say("Your friend joined.", "success"); }
  if (info.status === "playing" && !session.counted) { session.counted = true; countGame(); save(); }
  const next = new Chess(); if (info.pgn) next.loadPgn(info.pgn);
  const changed = next.history().length !== before;
  if (changed) { game = next; selected = null; }
  const moved = changed && history().length === before + 1;
  if (moved && viewPly === null) sound(!!history().at(-1).captured);
  if (!wasOver && (info.status === "finished" || info.status === "aborted")) {
    if (changed) viewPly = null;
    return finishGame(info.result || "aborted", info.reason);
  }
  render(moved && viewPly === null);
}
async function poll() {
  const s = session;
  if (online() && !s.result && !busy) {
    try { const data = await api({ action: "state", game_id: s.id }); if (session === s && !busy) applyServer(data.game); }
    catch (e) { if (session === s) { if (e.status === 404) reset(); say(e.message, "error"); } }
  }
  setTimeout(poll, document.hidden ? 5000 : 1100);
}
const showBoard = () => window.scrollTo({ top: 0 });
function enterOnline(mode, data) {
  reset();
  session = { mode, color: data.color, id: data.game.id, token: data.token };
  orientation = data.color;
  applyServer(data.game); save(); tab("game"); showBoard();
}
async function act(action, extra = {}) {
  if (busy || !live()) return;
  const s = session;
  busy = true;
  try { const data = await api({ action, game_id: s.id, token: s.token, ...extra }); busy = false; if (session === s) applyServer(data.game); say(); }
  catch (e) { busy = false; if (session === s) { say(e.message, "error"); if (e.data?.game) { session.info.version = -1; applyServer(e.data.game); } else if (action === "move") { const info = session.info; game = new Chess(); if (info.pgn) game.loadPgn(info.pgn); render(); } } }
}
function play(from, to, promotion) {
  const version = session.info?.version;
  chargeClock();
  const mover = game.turn();
  const move = game.move({ from, to, promotion: promotion || "q" });
  selected = null; sound(!!move.captured); render(!dragged);
  if (online()) return act("move", { from, to, promotion: move.promotion, version });
  if (isLocal()) {
    if (session.clock && history().length > 1) session.clock[mover] += CLOCKS[session.tc][1];
    if (session.view === "turn") { orientation = game.turn() === "w" ? "white" : "black"; render(); }
  }
  save();
  if (!checkLocalEnd() && session.mode === "bot") botMove();
}
function checkLocalEnd() {
  if (!game.isGameOver()) return false;
  if (game.isCheckmate()) finishGame(game.turn() === "w" ? "0-1" : "1-0", "checkmate");
  else finishGame("1/2-1/2", game.isStalemate() ? "stalemate" : game.isThreefoldRepetition() ? "repetition" : game.isInsufficientMaterial() ? "insufficient material" : "fifty-move rule");
  return true;
}
async function botMove() {
  const s = session, bot = BOTS[s.level], fen = game.fen();
  try {
    let uci;
    const legal = game.moves({ verbose: true });
    if (Math.random() < bot.random) { const m = legal[Math.floor(Math.random() * legal.length)]; uci = m.from + m.to + (m.promotion || ""); }
    else uci = (await engine.search(fen, { depth: bot.depth, movetime: 1200, skill: bot.skill })).best;
    await new Promise((r) => setTimeout(r, 350));
    if (session !== s || s.result || game.fen() !== fen) return;
    const move = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    selected = null; sound(!!move.captured); save();
    render(viewPly === null);
    checkLocalEnd();
  } catch (e) { say(e.message, "error"); }
}

/* ---------- input ---------- */
let drag = null, dragged = false;
const squareAt = (x, y) => document.elementFromPoint(x, y)?.closest?.(".sq")?.dataset.square;
function tryMove(from, to) {
  const options = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
  if (!options.length) return false;
  if (!options[0].promotion) { play(from, to); return true; }
  const wrap = $("promos"), s = session; wrap.replaceChildren();
  for (const type of ["q", "r", "b", "n"]) {
    const b = el("button"), img = el("img"); img.src = piece({ color: game.turn(), type }); img.alt = type; b.append(img);
    b.onclick = () => { $("promotion").classList.add("hidden"); if (session === s && myTurn()) play(from, to, type); };
    wrap.append(b);
  }
  $("promotion").classList.remove("hidden"); selected = null; renderBoard();
  return true;
}
$("board").addEventListener("pointerdown", (e) => {
  if (e.button > 0 || busy || !myTurn()) return;
  const square = e.target.closest(".sq")?.dataset.square;
  if (!square) return;
  e.preventDefault(); dragged = false;
  if (selected && selected !== square && tryMove(selected, square)) return;
  const p = game.get(square);
  if (!p || p.color !== mySide()) { selected = null; renderBoard(); return; }
  drag = { from: square, x: e.clientX, y: e.clientY, was: selected === square, p, ghost: null };
  selected = square; renderBoard();
});
window.addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.ghost = el("img", "ghost" + (isLocal() && session.view === "face" && drag.p.color === "b" ? " upside" : "")); drag.ghost.src = piece(drag.p);
    drag.ghost.style.width = $("board").clientWidth / 7 + "px"; document.body.append(drag.ghost);
    $("board").querySelector(`[data-square="${drag.from}"] img`)?.classList.add("lifted");
  }
  drag.ghost.style.left = e.clientX + "px"; drag.ghost.style.top = e.clientY + "px";
});
function endDrag(e) {
  if (!drag) return;
  const { from, ghost, was } = drag, to = e.type === "pointerup" ? squareAt(e.clientX, e.clientY) : null;
  drag = null; ghost?.remove();
  if (!myTurn()) return;
  if (to && to !== from) { dragged = true; if (tryMove(from, to)) { dragged = false; return; } dragged = false; }
  if (!ghost && was) selected = null;
  renderBoard();
}
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);
$("cancel-promotion").onclick = () => { $("promotion").classList.add("hidden"); render(); };

/* ---------- review ---------- */
async function runReview() {
  if (!over() || review || history().length < 2) return;
  const run = ++reviewing, moves = history(), bar = $("progress");
  $("banner").classList.add("hidden"); $("review").disabled = true; tab("game");
  bar.classList.remove("hidden");
  const progress = (done) => { bar.firstElementChild.style.width = (done / (moves.length + 1)) * 100 + "%"; bar.lastElementChild.textContent = `Analysing move ${Math.min(done + 1, moves.length)} of ${moves.length}…`; };
  try {
    const positions = [], replay = new Chess(moves[0].before);
    for (let i = 0; i <= moves.length; i++) {
      progress(i);
      if (i) replay.move(moves[i - 1].san);
      if (replay.isCheckmate()) positions.push({ lines: [{ score: { mate: replay.turn() === "w" ? -0.5 : 0.5 }, move: "" }] });
      else if (replay.isGameOver()) positions.push({ lines: [{ score: { cp: 0 }, move: "" }] });
      else positions.push(await engine.search(replay.fen(), { depth: 15, movetime: 900, lines: 2 }));
      if (run !== reviewing) return;
    }
    review = { ...classify(moves, positions), positions };
    renderSummary(); viewPly = 0; render(); say();
  } catch (e) { say(e.message, "error"); }
  finally { if (run === reviewing) { bar.classList.add("hidden"); $("review").disabled = false; } }
}

/* ---------- accounts, matchmaking, rooms ---------- */
function renderAccount() {
  $("signin").classList.toggle("hidden", !!account);
  $("signed").classList.toggle("hidden", !account);
  const p = account?.player;
  $("account-chip").textContent = p ? `${p.name} · ${p.rating}` : jg().u || "Log in";
  if (p) $("rating").replaceChildren(el("strong", "", p.rating), el("span", "", `${p.wins}W ${p.losses}L ${p.draws}D${p.games < 10 ? " · provisional" : ""}`));
  const tc = prefs.ranked || "10+0";
  $("ranked-tc").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === tc));
}
function setAccount(player) { account = player ? { player } : null; renderAccount(); render(); }
async function refreshAccount() {
  const used = (token = jg().token || "");
  if (!used) { setAccount(null); return renderFriends(); }
  try {
    const old = read("jg_chess_account");
    const data = await api({ action: "me", ...(old?.secret ? { link_secret: old.secret } : {}) });
    if (used !== token) return;
    write("jg_chess_account", null);
    setAccount(data.player);
    // Rewards are only claimed once the site's coin wallet is there to receive them.
    if (data.rewards && window.JGL?.earn) {
      const { amount } = await api({ action: "claim" });
      if (amount) { window.JGL.earn(amount, "♟️ Chess wins"); window.JGAccount?.sync(); }
    }
  } catch (e) { if (e.status === 401 || e.status === 403) setAccount(null); }
}
// Logging in or out happens in the site's account box, or in another tab.
function watchLogin() {
  if ((jg().token || "") === token) return;
  stopSearch(); account = null; refreshAccount().then(loadFriends);
}
let friendData = null;
function renderFriends() {
  const list = $("friends"), box = $("challenges");
  list.replaceChildren(); box.replaceChildren();
  const data = token ? friendData : null;
  box.classList.toggle("hidden", !data?.challenges.length);
  if (!data) return;
  const busyOnline = live() && online();
  if (data.challenges.length) box.append(el("h2", "", "♟️ You've been challenged"));
  for (const c of data.challenges) {
    const row = el("div", "friend"), yes = el("button", "btn primary", "Accept"), no = el("button", "btn", "Decline");
    row.append(el("b", "", c.from), el("span", "", c.base_ms ? c.base_ms / 60000 + " min" : "no clock"), yes, no);
    yes.disabled = busyOnline;
    yes.onclick = () => guard(yes, async () => { stopSearch(); enterOnline("friend", await api({ action: "accept", game_id: c.id })); await loadFriends(); });
    no.onclick = () => guard(no, async () => { await api({ action: "refuse", game_id: c.id }); await loadFriends(); });
    box.append(row);
  }
  if (!data.friends.length) return list.append(el("p", "hint", "Add friends on the Johnny Games home page to challenge them here."));
  for (const f of data.friends) {
    const row = el("div", "friend"), go = el("button", "btn", "Challenge");
    row.append(el("i", f.online ? "dot on" : "dot"), el("b", "", f.username), go);
    go.disabled = busyOnline;
    go.onclick = () => guard(go, async () => {
      stopSearch();
      enterOnline("friend", await api({ action: "challenge", username: f.username, tc: $("friend-tc").value }));
      say(`Challenge sent to ${f.username}.`, "success");
    });
    list.append(row);
  }
}
let friendsStamp = "";
async function loadFriends() {
  if (!token) { friendData = null; friendsStamp = ""; return renderFriends(); }
  try {
    const data = await api({ action: "friends" }), stamp = JSON.stringify(data) + (live() && online());
    if (stamp === friendsStamp) return;
    const fresh = data.challenges.find((c) => !friendData?.challenges.some((old) => old.id === c.id));
    friendData = data; friendsStamp = stamp; renderFriends();
    if (fresh) { sound(); say(`${fresh.from} challenged you. Open the Play tab.`, "success"); }
  } catch (_) {}
}
async function guard(button, work) {
  button.disabled = true;
  try { await work(); } catch (e) { say(e.message, "error"); }
  finally { button.disabled = false; renderStatus(); }
}
$("login").onclick = () => window.JGAccount ? window.JGAccount.open("login") : say("Log in on the Johnny Games home page first.", "error");
$("ranked-tc").onclick = (e) => {
  const value = e.target.dataset.v;
  if (!value || searching) return;
  prefs.ranked = value; write("jg_chess_prefs", prefs); renderAccount();
};
function searchUi(on) { $("find").classList.toggle("hidden", on); $("cancel").classList.toggle("hidden", !on); }
function stopSearch() { searching = 0; searchUi(false); }
let searches = 0;
async function findMatch() {
  if (!account) return say("Log in first.", "error");
  if ((live() && online()) || searching) return;
  const mine = (searching = ++searches), since = Date.now(), tc = prefs.ranked || "10+0";
  searchUi(true);
  while (searching === mine) {
    try {
      const data = await api({ action: "queue", tc });
      if (data.game) {
        // A match found after cancelling is still ours; open it so it is not forfeited.
        stopSearch(); enterOnline("ranked", data); sound(); say("Opponent found.", "success"); return;
      }
      if (searching !== mine) return;
      say(`Searching for an opponent… ${Math.round((Date.now() - since) / 1000)}s`);
    } catch (e) { if (searching === mine) { stopSearch(); say(e.message, "error"); } return; }
    await new Promise((r) => setTimeout(r, 2000));
  }
}
$("find").onclick = findMatch;
$("cancel").onclick = async () => {
  stopSearch(); say("Search cancelled.");
  try { const data = await api({ action: "cancel" }); if (data.game) enterOnline("ranked", data); } catch (_) {}
};
$("create").onclick = () => guard($("create"), async () => {
  stopSearch();
  enterOnline("friend", await api({ action: "create", name: "Player", tc: $("friend-tc").value }));
  tab("play"); say("Room created. Send your friend the code.", "success");
});
$("join").onclick = () => guard($("join"), async () => {
  stopSearch();
  enterOnline("friend", await api({ action: "join", code: $("room").value, name: "Guest" }));
});
$("copy-link").onclick = async () => {
  const link = `${location.origin}${location.pathname}?room=${session.info.code}`;
  try { await navigator.clipboard.writeText(link); say("Invite link copied.", "success"); }
  catch (_) { say("Copy isn't available here. Read out the room code instead.", "error"); }
};
$("room").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4); });

/* ---------- computer and same-device games ---------- */
const replaceOk = () => !live() || !history().length || confirm("Leave the current game?");
function startBot(level, side) {
  stopSearch(); reset();
  session = { mode: "bot", color: side === "random" ? (Math.random() < 0.5 ? "white" : "black") : side, level };
  orientation = session.color;
  save(); render(); tab("game"); showBoard(); countGame();
  if (session.color === "black") botMove();
  else engine.start().catch((e) => say(e.message, "error"));
}
function startLocal(view, tc) {
  stopSearch(); reset();
  const time = CLOCKS[tc];
  session = { mode: "local", color: "white", view, tc, clock: time ? { w: time[0], b: time[0] } : null };
  orientation = "white"; localStamp = performance.now();
  prefs.view = view; prefs.localTc = tc; write("jg_chess_prefs", prefs);
  save(); render(); tab("game"); showBoard(); countGame();
}
$("bot").onclick = () => { if (replaceOk()) startBot($("level").value, $("side").value); };
$("local").onclick = () => { if (replaceOk()) startLocal($("local-view").value, $("local-tc").value); };
$("undo").onclick = () => {
  if (!live() || online() || !history().length) return;
  chargeClock(); game.undo();
  // Against the computer, go back to your own turn.
  if (session.mode === "bot" && game.turn() !== session.color[0] && history().length) game.undo();
  if (isLocal() && session.view === "turn") orientation = game.turn() === "w" ? "white" : "black";
  selected = null; viewPly = null; save(); render();
  if (session.mode === "bot" && game.turn() !== session.color[0]) botMove();
};

/* ---------- player count ---------- */
function visitorId() {
  let id = "";
  try {
    id = localStorage.getItem("jg_analytics_visitor") || "";
    if (!id) { id = crypto.randomUUID?.() || "v" + Date.now().toString(36) + Math.random().toString(36).slice(2); localStorage.setItem("jg_analytics_visitor", id); }
  } catch (_) {}
  return id;
}
async function countGame(started = true) {
  try {
    const { people, games } = await api({ action: "visit", visitor: visitorId(), started });
    if (people) $("players").textContent = `♟️ ${people.toLocaleString()} ${people === 1 ? "person has" : "people have"} played · ${games.toLocaleString()} games`;
  } catch (_) {}
}
// The home page's play count, recorded the same way as for every other game.
function recordPlay() {
  fetch("https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/site-analytics", {
    method: "POST", keepalive: true,
    headers: { "Content-Type": "application/json", apikey: "sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV" },
    body: JSON.stringify({ type: "play", game: "Johnny Chess", visitor: visitorId() }),
  }).catch(() => {});
}
async function loadRanks() {
  const box = $("ranks");
  try {
    const { players } = await api({ action: "leaderboard" });
    if (!players.length) return box.replaceChildren(document.createTextNode("No ranked games yet. Be the first on the board."));
    const table = el("table", "ranks"), head = el("tr");
    ["#", "Player", "Elo", "W", "L", "D"].forEach((h) => head.append(el("th", "", h)));
    table.append(head);
    players.forEach((p, i) => {
      const row = el("tr", p.id === account?.player.id ? "me" : "");
      [["🥇", "🥈", "🥉"][i] || i + 1, p.name + (p.games < 10 ? " (?)" : ""), p.rating, p.wins, p.losses, p.draws].forEach((v) => row.append(el("td", "", v)));
      table.append(row);
    });
    box.replaceChildren(table);
  } catch (e) { box.textContent = e.message; }
}

/* ---------- controls ---------- */
document.querySelectorAll(".tabs button").forEach((b) => { b.onclick = () => tab(b.dataset.tab); });
$("account-chip").onclick = () => { tab("play"); window.JGAccount?.open(); };
$("first").onclick = () => go(0);
$("prev").onclick = () => go(shownPly() - 1);
$("next").onclick = () => go(shownPly() + 1);
$("last").onclick = () => go(history().length);
$("flip").onclick = () => { orientation = orientation === "white" ? "black" : "white"; render(); };
const soundIcon = () => { $("sound").textContent = soundOn ? "🔊" : "🔇"; };
$("sound").onclick = () => { soundOn = !soundOn; write("jg_chess_sound", soundOn); soundIcon(); };
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select")) return;
  if (e.key === "ArrowLeft") go(shownPly() - 1);
  if (e.key === "ArrowRight") go(shownPly() + 1);
});
$("resign").onclick = () => {
  const question = isLocal() ? (game.turn() === "w" ? "White" : "Black") + " resigns?" : $("resign").textContent + "?";
  if (!live() || !confirm(question)) return;
  if (online()) act("resign");
  else finishGame(mySide() === "w" ? "0-1" : "1-0", "resignation");
};
$("draw").onclick = () => {
  if (!isLocal()) return act("draw");
  if (confirm("Do both players agree to a draw?")) finishGame("1/2-1/2", "agreement");
};
$("decline").onclick = () => act("decline");
$("review").onclick = runReview;

/* ---------- start ---------- */
function restore() {
  const saved = read("jg_chess_session");
  if (!saved) return false;
  try {
    const next = new Chess(); if (saved.pgn) next.loadPgn(saved.pgn);
    const { pgn, ...rest } = saved;
    session = rest; game = next; orientation = session.color;
    // A local clock was saved with the time already used, so it simply carries on.
    localStamp = performance.now();
    if (session.mode === "local" && session.view === "turn") orientation = game.turn() === "w" ? "white" : "black";
    if (session.mode === "bot" && !BOTS[session.level]) throw new Error("unknown level");
    if (online() && session.result) {
      api({ action: "state", game_id: session.id }).then((d) => { if (session?.id === d.game.id) { session.info = d.game; render(); } }).catch(() => {});
    }
    if (live() && session.mode === "bot" && game.turn() !== session.color[0]) botMove();
    return true;
  } catch (_) { session = null; game = new Chess(); write("jg_chess_session", null); return false; }
}
const invite = (new URLSearchParams(location.search).get("room") || "").toUpperCase();
const restored = restore();
if (prefs.view) $("local-view").value = prefs.view;
if (prefs.localTc) $("local-tc").value = prefs.localTc;
renderAccount(); soundIcon(); render();
tab(restored && live() ? "game" : "play");
if (/^[A-Z]{4}$/.test(invite)) { $("room").value = invite; if (!live()) { tab("play"); say("Press Join to play your friend."); } }
refreshAccount().then(loadFriends);
countGame(false);
recordPlay();
setInterval(watchLogin, 1000);
setInterval(() => { if (!document.hidden && !$("tab-play").classList.contains("hidden")) loadFriends(); }, 5000);
document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
window.addEventListener("pagehide", save);
poll();
setInterval(tickClocks, 100);
