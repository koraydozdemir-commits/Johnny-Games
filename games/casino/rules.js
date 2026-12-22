/* Johnny Casino rules: pure logic, no DOM, so it can be tested in Node. */
export function rand(n) { // fair 0..n-1
  const max = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
  do { crypto.getRandomValues(a); } while (a[0] >= max);
  return a[0] % n;
}
export const SUITS = ['S', 'H', 'D', 'C'];          // ranks: 2..14 (14 = ace)
export function shoe(decks = 1) {
  const c = [];
  for (let d = 0; d < decks; d++) for (const s of SUITS) for (let r = 2; r <= 14; r++) c.push({ r, s });
  for (let i = c.length - 1; i > 0; i--) { const j = rand(i + 1); [c[i], c[j]] = [c[j], c[i]]; }
  return c;
}

/* ---------- blackjack ---------- */
export function total(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { if (c.r === 14) { aces++; t += 11; } else t += Math.min(c.r, 10); }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { t, soft: aces > 0 };
}
export const isBlackjack = c => c.length === 2 && total(c).t === 21;
export const dealerHits = c => { const v = total(c); return v.t < 17 || (v.t === 17 && v.soft); };
export const cardValue = c => c.r === 14 ? 11 : Math.min(c.r, 10);
/* Returns how much goes back to the player (stake included). */
export function settleHand(hand, dealer) {
  const p = total(hand.cards).t, d = total(dealer).t;
  const natural = !hand.split && isBlackjack(hand.cards);
  if (hand.surrendered) return { back: hand.bet / 2, text: 'Surrendered' };
  if (p > 21) return { back: 0, text: 'Bust' };
  if (isBlackjack(dealer)) return natural ? { back: hand.bet, text: 'Push' } : { back: 0, text: 'Dealer blackjack' };
  if (natural) return { back: hand.bet + Math.floor(hand.bet * 1.5), text: 'Blackjack!' };
  if (d > 21) return { back: hand.bet * 2, text: 'Dealer busts' };
  if (p > d) return { back: hand.bet * 2, text: 'You win' };
  if (p < d) return { back: 0, text: 'Dealer wins' };
  return { back: hand.bet, text: 'Push' };
}

/* ---------- roulette (European, single zero) ---------- */
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export function rouletteWins(key, n) { // payout multiple (profit), or 0 if lost
  if (key[0] === 'n') return +key.slice(1) === n ? 35 : 0;
  if (n === 0) return 0;
  switch (key) {
    case 'red': return REDS.has(n) ? 1 : 0;
    case 'black': return REDS.has(n) ? 0 : 1;
    case 'odd': return n % 2 ? 1 : 0;
    case 'even': return n % 2 ? 0 : 1;
    case 'low': return n <= 18 ? 1 : 0;
    case 'high': return n > 18 ? 1 : 0;
    case 'd1': case 'd2': case 'd3': return Math.ceil(n / 12) === +key[1] ? 2 : 0;
    case 'c1': case 'c2': case 'c3': return (n - 1) % 3 + 1 === +key[1] ? 2 : 0;
  }
  return 0;
}
export function settleRoulette(bets, n) {
  let back = 0;
  for (const k in bets) { const m = rouletteWins(k, n); if (m) back += bets[k] * (m + 1); }
  return back;
}

/* ---------- 5 card draw ---------- */
export const HAND_NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
export function evaluate(cards) {
  const count = {}; for (const c of cards) count[c.r] = (count[c.r] || 0) + 1;
  const groups = Object.keys(count).map(Number).sort((a, b) => count[b] - count[a] || b - a);
  const flush = cards.every(c => c.s === cards[0].s);
  let straight = 0;
  if (groups.length === 5) {
    if (groups[0] - groups[4] === 4) straight = groups[0];
    else if (groups[0] === 14 && groups[1] === 5) straight = 5;      // A-2-3-4-5
  }
  const a = count[groups[0]], b = count[groups[1]];
  const cat = straight && flush ? 8 : a === 4 ? 7 : a === 3 && b === 2 ? 6 : flush ? 5 : straight ? 4 : a === 3 ? 3 : a === 2 && b === 2 ? 2 : a === 2 ? 1 : 0;
  const kick = straight ? [straight] : groups;
  let score = cat;
  for (let i = 0; i < 5; i++) score = score * 15 + (kick[i] || 0);
  return { cat, score, groups, count, name: cat === 8 && straight === 14 ? 'Royal flush' : HAND_NAMES[cat] };
}
/* Which card indexes a bot throws away. */
export function botDiscards(cards) {
  const e = evaluate(cards);
  if (e.cat >= 4 && e.cat !== 7) return [];
  if (e.cat >= 1) return cards.map((c, i) => e.count[c.r] === 1 ? i : -1).filter(i => i >= 0);
  for (const s of SUITS) if (cards.filter(c => c.s === s).length === 4) return [cards.findIndex(c => c.s !== s)];
  for (let skip = 0; skip < 5; skip++) { // four in a row, open at both ends
    const r = cards.filter((_, i) => i !== skip).map(c => c.r).sort((x, y) => x - y);
    if (r[3] - r[0] === 3 && new Set(r).size === 4 && r[3] < 14) return [skip];
  }
  const keep = cards.map((c, i) => [c.r, i]).sort((x, y) => y[0] - x[0])[0];
  const n = keep[0] === 14 ? 4 : 3;
  return cards.map((c, i) => [c.r, i]).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]);
}
/* toCall: chips needed to stay in. canRaise: under the raise limit. r: 0..1 personality noise. */
export function botAction(cards, { toCall, canRaise, drawn, tight, bluff }, r = rand(1000) / 1000, r2 = rand(1000) / 1000) {
  const e = evaluate(cards);
  let power = [0.12, 0.42, 0.68, 0.8, 0.87, 0.9, 0.95, 0.98, 1][e.cat];
  if (e.cat === 0) power += (e.groups[0] - 8) * 0.015;
  if (e.cat === 1) power += (e.groups[0] - 8) * 0.025;
  if (drawn && e.cat <= 1) power -= 0.08;
  power += (r - 0.5) * 0.16 - tight;
  const bluffing = r2 < bluff;
  if (canRaise && (power > (toCall ? 0.76 : 0.55) || bluffing)) return 'raise';
  if (!toCall) return 'call';                       // check
  return power > (drawn ? 0.4 : 0.26) ? 'call' : 'fold';
}

/* ---------- slots ---------- */
export const SYMBOLS = ['seven', 'diamond', 'bell', 'bar', 'clover', 'cherry', 'lemon'];
export const WEIGHTS = [2, 3, 5, 6, 7, 8, 9];
export const PAYS = { seven: 250, diamond: 100, bell: 60, bar: 40, clover: 20, cherry: 15, lemon: 10 };
export const CHERRY2 = 3, CHERRY1 = 0;
export function slotPick() {
  let n = rand(WEIGHTS.reduce((a, b) => a + b, 0));
  for (let i = 0; i < WEIGHTS.length; i++) { if (n < WEIGHTS[i]) return SYMBOLS[i]; n -= WEIGHTS[i]; }
}
export function slotMultiple(line) { // total returned, as a multiple of the bet
  if (line[0] === line[1] && line[1] === line[2]) return PAYS[line[0]];
  const ch = line.filter(s => s === 'cherry').length;
  return ch === 2 ? CHERRY2 : ch === 1 ? CHERRY1 : 0;
}
