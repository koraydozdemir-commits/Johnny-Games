import { THREE, $, wait, wallet, sfx, show, move, flip, label, makeCard, chipStack, table, baseScene, JB } from './kit.js';
import { shoe, total, isBlackjack, dealerHits, cardValue, settleHand } from './rules.js';

export function blackjack(ui) {
  const scene = baseScene(), things = new THREE.Group(); scene.add(things);
  table(scene, 7.6, 9.2, ['#6d2a20', '#3a140f'], (g, U, X, Z) => {
    g.textAlign = 'center';
    g.fillStyle = 'rgba(214,160,80,.55)'; g.font = `italic bold ${.55 * U}px Georgia,serif`; g.fillText('Johnny Casino', X(0), Z(-1.3));
    g.fillStyle = '#170b07'; g.font = `bold ${.42 * U}px Georgia,serif`; g.fillText('BLACKJACK PAYS 3 TO 2', X(0), Z(-.55));
    g.font = `italic ${.38 * U}px Georgia,serif`; g.fillText('Dealer must hit soft 17', X(0), Z(0));
    g.strokeStyle = 'rgba(226,132,42,.8)'; g.lineWidth = .05 * U;
    for (const r of [5.6, 6.05]) { g.beginPath(); g.arc(X(0), Z(-5.2), r * U, Math.PI * .29, Math.PI * .71); g.stroke(); }
    g.strokeRect(X(-.65), Z(1.05), 1.3 * U, .8 * U);
  });
  const deck = new THREE.Group(); deck.position.set(2.7, 0, -3.3);
  for (let i = 0; i < 12; i++) { const c = makeCard(); c.position.y = .02 + i * .022; c.rotation.y = -.25; deck.add(c); }
  scene.add(deck);
  [500, 100, 50, 10].forEach((v, i) => { const s = chipStack(v * 7, [v]); s.position.set(-2.8 + i * .75, 0, -3.8); scene.add(s); });

  let cards = shoe(6), dealer = [], hands = [], active = 0, bet = 0, lastBet = 0, phase = 'bet';
  const draw = () => cards.pop();
  const tags = [0, 1, 2, 3, 4].map(() => ui.tag());
  const handX = i => (i - (hands.length - 1) / 2) * (hands.length > 2 ? 1.55 : 2.3);
  const cardPos = (h, i) => { const squeeze = hands.length > 2 ? .2 : .4; return [handX(h) + (i - (hands[h].cards.length - 1) / 2) * squeeze, .02 + i * .012, 2.55 - i * (hands.length > 2 ? .2 : .1)]; };
  const dealerPos = i => [(i - (dealer.length - 1) / 2) * Math.min(1.2, 4.4 / dealer.length), .02 + i * .012, -2.5];

  function layout() {
    dealer.forEach((c, i) => move(c.mesh, dealerPos(i), 300));
    hands.forEach((h, n) => {
      h.cards.forEach((c, i) => move(c.mesh, cardPos(n, i), 300));
      if (h.chips) move(h.chips, [handX(n), 0, 1.15], 300);
    });
  }
  async function deal(list, faceUp = true) {
    const data = draw(), mesh = makeCard(data);
    mesh.position.set(2.7, .4, -3.3); things.add(mesh); data.mesh = mesh; list.push(data);
    layout(); sfx.card();
    await wait(330);
    if (faceUp) await flip(mesh);
    paintTags();
  }
  function setChips(h) {
    if (h.chips) things.remove(h.chips);
    h.chips = chipStack(h.bet); h.chips.position.set(handX(hands.indexOf(h)), 0, 1.15); things.add(h.chips);
  }
  let pending = null;
  function showPending() {
    if (pending) things.remove(pending);
    pending = chipStack(bet); pending.position.set(0, 0, 1.45); things.add(pending);
  }
  function paintTags() {
    tags.forEach(t => t.hidden = true);
    const up = dealer.filter(c => c.mesh.userData.up);
    if (up.length) { const v = total(up); tags[4].hidden = false; tags[4].textContent = 'Dealer ' + v.t; }
    hands.forEach((h, i) => {
      const up = h.cards.filter(c => c.mesh.userData.up); if (!up.length) return;
      const v = total(up); tags[i].hidden = false;
      tags[i].textContent = h.result || (v.soft && v.t < 21 ? `${v.t - 10} / ${v.t}` : String(v.t));
      tags[i].classList.toggle('on', phase === 'play' && hands.length > 1 && i === active);
    });
  }

  function betting(msg) {
    phase = 'bet'; ui.busy(false);
    ui.message(msg || 'Tap chips to place your bet');
    const can = wallet.get();
    ui.chips([10, 50, 100, 500], v => {
      if (bet + v > 500) return ui.message('Table limit is 500');
      if (bet + v > wallet.get()) return ui.message(wallet.get() < 10 ? 'Out of Johnny Bucks. Play other games to earn more.' : 'Not enough Johnny Bucks');
      if (dealer.length) clearTable();
      bet += v; sfx.chip(); showPending(); betting(`Bet ${bet}`);
    }, can);
    ui.actions([
      ['Clear', () => { bet = 0; showPending(); betting(); }, !bet],
      [lastBet && !bet ? 'Rebet ' + lastBet : 'Deal', () => start(bet || lastBet), !(bet || lastBet), 'gold']
    ]);
  }
  function clearTable() { things.clear(); pending = null; dealer = []; hands = []; tags.forEach(t => t.hidden = true); }

  async function start(amount) {
    if (!wallet.spend(amount)) return betting('Not enough Johnny Bucks for that bet');
    bet = 0; lastBet = amount; phase = 'deal'; ui.busy(true); ui.chips(null); ui.actions([]); ui.message('');
    clearTable();
    if (cards.length < 80) cards = shoe(6);
    hands = [{ cards: [], bet: amount }]; active = 0; setChips(hands[0]);
    await deal(hands[0].cards); await deal(dealer); await deal(hands[0].cards); await deal(dealer, false);
    // the dealer peeks under an ace or ten
    if (isBlackjack(dealer) || isBlackjack(hands[0].cards)) return finish();
    phase = 'play'; turn();
  }
  function turn() {
    const h = hands[active];
    if (!h) return finish();
    if (h.done || total(h.cards).t >= 21) { active++; return turn(); }
    paintTags();
    const rich = wallet.get() >= h.bet, two = h.cards.length === 2;
    const canSplit = two && hands.length < 4 && cardValue(h.cards[0]) === cardValue(h.cards[1]) && rich;
    ui.message(hands.length > 1 ? `Hand ${active + 1} of ${hands.length}` : 'Your move');
    ui.actions([
      ['Hit', () => act(hit)], ['Stay', () => act(stay), false, 'gold'],
      ['Double Down', () => act(double), !(two && rich)], ['Split', () => act(split), !canSplit],
      ['Surrender', () => act(surrender), !(two && hands.length === 1)]
    ]);
  }
  async function act(fn) { ui.actions([]); await fn(hands[active]); turn(); }
  async function hit(h) { await deal(h.cards); }
  async function stay(h) { h.done = true; }
  async function double(h) { wallet.spend(h.bet); h.bet *= 2; h.done = true; setChips(h); sfx.chip(); await deal(h.cards); }
  async function surrender(h) { h.surrendered = true; h.done = true; }
  async function split(h) {
    wallet.spend(h.bet);
    const aces = h.cards[0].r === 14, second = { cards: [h.cards.pop()], bet: h.bet, split: true };
    h.split = true; hands.splice(active + 1, 0, second);
    hands.forEach(setChips); layout(); paintTags(); sfx.chip();
    await wait(350);
    await deal(h.cards); await deal(second.cards);
    if (aces) h.done = second.done = true;           // split aces get one card each
  }
  async function finish() {
    phase = 'dealer'; ui.actions([]); ui.message('Dealer’s turn');
    await flip(dealer[1].mesh); paintTags();
    const live = hands.some(h => !h.surrendered && total(h.cards).t <= 21 && !(!h.split && isBlackjack(h.cards)));
    while (live && dealerHits(dealer)) { await wait(300); await deal(dealer); }
    let back = 0, staked = 0;
    hands.forEach(h => { const r = settleHand(h, dealer); back += r.back; staked += h.bet; h.result = r.text; if (!r.back) { things.remove(h.chips); h.chips = null; } });
    phase = 'done';
    if (back) wallet.change(back);
    paintTags();
    const net = back - staked;
    net > 0 ? sfx.win() : net < 0 ? sfx.lose() : sfx.chip();
    betting(net > 0 ? `You win ${net} ${JB}` : net < 0 ? `You lose ${-net} ${JB}` : 'Push: your bet is returned');
  }

  show({
    scene, target: [0, 0, -.3], dir: [0, 1, .72], headroom: 8,
    points: [[-3.3, 0, -4.15], [3.3, 0, -4.15], [-3.3, 0, 4.05], [3.3, 0, 4.05]],
    update() {
      if (!tags[4].hidden) label(tags[4], [0, 0, -3.8]);
      hands.forEach((h, i) => label(tags[i], [handX(i), 0, 3.65]));
    }
  });
  betting();
}
