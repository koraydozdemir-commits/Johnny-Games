// Post-game review: turns engine evaluations into move ratings. No DOM access.
import { Chess } from "./vendor/chess.js";

export const KINDS = {
  brilliant:  { label: "Brilliant",  mark: "!!", color: "#17b3a3" },
  great:      { label: "Great",      mark: "!",  color: "#4f86c6" },
  best:       { label: "Best",       mark: "★",  color: "#6fa83c" },
  excellent:  { label: "Excellent",  mark: "✓✓", color: "#86b84a" },
  good:       { label: "Good",       mark: "✓",  color: "#7d9c77" },
  book:       { label: "Book",       mark: "≡",  color: "#a98762" },
  forced:     { label: "Forced",     mark: "→",  color: "#8a8a8a" },
  inaccuracy: { label: "Inaccuracy", mark: "?!", color: "#e5b32f" },
  mistake:    { label: "Mistake",    mark: "?",  color: "#e8842c" },
  miss:       { label: "Miss",       mark: "✕",  color: "#e2645a" },
  blunder:    { label: "Blunder",    mark: "??", color: "#d33a2f" },
};

const OPENINGS = [
  ["King's Pawn Opening", "e4"], ["Queen's Pawn Opening", "d4"], ["English Opening", "c4 e5 Nc3 Nf6"], ["Réti Opening", "Nf3 d5 g3 Nf6 Bg2"],
  ["Open Game", "e4 e5 Nf3 Nc6"], ["Ruy Lopez", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7"], ["Ruy Lopez, Berlin Defence", "e4 e5 Nf3 Nc6 Bb5 Nf6"],
  ["Italian Game", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6"], ["Two Knights Defence", "e4 e5 Nf3 Nc6 Bc4 Nf6 d3"], ["Scotch Game", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4"],
  ["Four Knights Game", "e4 e5 Nf3 Nc6 Nc3 Nf6"], ["Petrov's Defence", "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4"], ["Philidor Defence", "e4 e5 Nf3 d6 d4"],
  ["Vienna Game", "e4 e5 Nc3 Nf6"], ["King's Gambit", "e4 e5 f4 exf4 Nf3"], ["Bishop's Opening", "e4 e5 Bc4 Nf6 d3"],
  ["Sicilian Defence", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3"], ["Sicilian, Najdorf", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"],
  ["Sicilian, Dragon", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6"], ["Sicilian Defence", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4"], ["Sicilian Defence", "e4 c5 Nf3 e6 d4 cxd4 Nxd4"],
  ["Sicilian, Alapin", "e4 c5 c3"], ["Closed Sicilian", "e4 c5 Nc3"], ["French Defence", "e4 e6 d4 d5 Nc3"], ["French, Advance", "e4 e6 d4 d5 e5 c5 c3"],
  ["Caro-Kann Defence", "e4 c6 d4 d5 Nc3 dxe4 Nxe4"], ["Caro-Kann, Advance", "e4 c6 d4 d5 e5 Bf5"], ["Scandinavian Defence", "e4 d5 exd5 Qxd5 Nc3 Qa5"],
  ["Pirc Defence", "e4 d6 d4 Nf6 Nc3 g6"], ["Modern Defence", "e4 g6 d4 Bg7"], ["Alekhine's Defence", "e4 Nf6 e5 Nd5 d4"],
  ["Queen's Gambit", "d4 d5 c4"], ["Queen's Gambit Declined", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7"], ["Queen's Gambit Accepted", "d4 d5 c4 dxc4 Nf3 Nf6 e3"],
  ["Slav Defence", "d4 d5 c4 c6 Nf3 Nf6 Nc3"], ["London System", "d4 d5 Bf4 Nf6 e3"], ["London System", "d4 Nf6 Bf4"], ["London System", "d4 d5 Nf3 Nf6 Bf4"],
  ["King's Indian Defence", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6"], ["Grünfeld Defence", "d4 Nf6 c4 g6 Nc3 d5"], ["Nimzo-Indian Defence", "d4 Nf6 c4 e6 Nc3 Bb4"],
  ["Queen's Indian Defence", "d4 Nf6 c4 e6 Nf3 b6"], ["Benoni Defence", "d4 Nf6 c4 c5 d5"], ["Dutch Defence", "d4 f5"],
].map(([name, line]) => ({ name, moves: line.split(" ") }));

export function bookInfo(sans) {
  let plies = 0, name = "", nameLength = 0;
  for (const { name: n, moves } of OPENINGS) {
    let i = 0;
    while (i < moves.length && i < sans.length && sans[i].replace(/[+#]/g, "") === moves[i]) i++;
    plies = Math.max(plies, i);
    if (i === moves.length && i > nameLength) { name = n; nameLength = i; }
  }
  return { plies, name };
}

// An evaluation is {cp} or {mate}, always from White's point of view.
export function winWhite(score) {
  if (score.mate !== undefined) return score.mate > 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-0.00368208 * score.cp));
}
const winFor = (score, color) => color === "w" ? winWhite(score) : 1 - winWhite(score);
const mateFor = (score, color) => score.mate !== undefined && (score.mate > 0) === (color === "w");

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// Material the side to move can win by trading on one square.
function exchange(game, square) {
  const captures = game.moves({ verbose: true }).filter((m) => m.to === square && m.captured);
  if (!captures.length) return 0;
  captures.sort((a, b) => VALUE[a.piece] - VALUE[b.piece]);
  const m = captures[0];
  game.move(m);
  const gain = VALUE[m.captured] - exchange(game, square);
  game.undo();
  return Math.max(0, gain);
}
// True when the move offers at least two points of material (a piece, or the exchange).
export function isSacrifice(fenBefore, move) {
  const game = new Chess(fenBefore);
  const played = game.move({ from: move.from, to: move.to, promotion: move.promotion });
  if (played.promotion) return false;
  const taken = played.captured ? VALUE[played.captured] : 0;
  let worst = 0;
  for (const row of game.board()) for (const piece of row) {
    if (!piece || piece.color !== played.color || piece.type === "p" || piece.type === "k") continue;
    worst = Math.max(worst, exchange(game, piece.square));
  }
  return worst - taken >= 2;
}

/**
 * history:   chess.js verbose history.
 * positions: history.length + 1 entries of {lines:[{score, move}]}; `move` is the
 *            engine's choice in UCI. Finished positions hold one line with no move.
 */
export function classify(history, positions) {
  const book = bookInfo(history.map((m) => m.san));
  const moves = history.map((m, i) => {
    const before = positions[i], after = positions[i + 1];
    const top = before.lines[0], second = before.lines[1];
    const score = after.lines[0].score;
    const best = winFor(top.score, m.color), now = winFor(score, m.color);
    const uci = m.from + m.to + (m.promotion || "");
    const isTop = uci === top.move;
    const loss = isTop ? 0 : Math.max(0, best - now);
    const legal = new Chess(m.before).moves().length;
    // How much the opponent's previous move gave away.
    const gift = i ? Math.max(0, winFor(positions[i].lines[0].score, m.color) - winFor(positions[i - 1].lines[0].score, m.color)) : 0;
    const recapture = i && history[i - 1].captured && m.captured && history[i - 1].to === m.to;
    let kind;
    if (i < book.plies && loss < 0.08) kind = "book";
    else if (legal === 1) kind = "forced";
    else if (new Chess(m.after).isCheckmate()) kind = "best";
    else if (loss <= 0.02 && now >= 0.45 && (!second || winFor(second.score, m.color) < 0.97) && isSacrifice(m.before, m)) kind = "brilliant";
    else if (isTop && second && !recapture && !m.promotion && now >= 0.35 && best - winFor(second.score, m.color) >= 0.15) kind = "great";
    else if (isTop || loss < 0.005) kind = "best";
    else if (loss >= 0.1 && gift >= 0.1 && now >= winFor(positions[i - 1].lines[0].score, m.color) - 0.07) kind = "miss";
    else if (mateFor(top.score, m.color) && !mateFor(score, m.color) && now >= 0.7) kind = "miss";
    else if (loss <= 0.02) kind = "excellent";
    else if (loss <= 0.05) kind = "good";
    else if (loss <= 0.1) kind = "inaccuracy";
    else if (loss <= 0.2) kind = "mistake";
    else kind = "blunder";
    const accuracy = kind === "book" || kind === "forced" ? 100
      : Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss * 100) - 3.1669));
    return { kind, loss, accuracy, color: m.color, score, best: isTop ? null : top.move };
  });
  const side = (color) => {
    const mine = moves.filter((m) => m.color === color);
    const counts = Object.fromEntries(Object.keys(KINDS).map((k) => [k, 0]));
    mine.forEach((m) => counts[m.kind]++);
    if (!mine.length) return { accuracy: null, counts };
    // Mean of the arithmetic and harmonic means, so one disaster still shows.
    const mean = mine.reduce((s, m) => s + m.accuracy, 0) / mine.length;
    const harmonic = mine.length / mine.reduce((s, m) => s + 1 / Math.max(m.accuracy, 10), 0);
    return { accuracy: Math.round((mean + harmonic) * 5) / 10, counts };
  };
  return { moves, white: side("w"), black: side("b"), opening: book.name };
}
