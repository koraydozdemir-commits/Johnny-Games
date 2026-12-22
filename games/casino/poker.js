import { THREE, $, wait, wallet, sfx, show, move, flip, label, tween, makeCard, chipStack, table, baseScene, renderer, camera, cardName, JB } from './kit.js';
import { shoe, evaluate, botAction, botDiscards } from './rules.js';

const CAP = 1500; // most you can win from the regulars in a day, so bots can't be farmed
const day = () => new Date().toDateString();
function book() { try { const b = JSON.parse(localStorage.getItem('jg_casino_v1') || '{}'); return b.day === day() ? b : { day: day(), poker: 0 }; } catch (e) { return { day: day(), poker: 0 }; } }
function record(n) { const b = book(); b.poker += n; try { localStorage.setItem('jg_casino_v1', JSON.stringify(b)); } catch (e) {} }

export function poker(ui) {
  const scene = baseScene(), things = new THREE.Group(); scene.add(things);
  table(scene, 7.6, 9.6, ['#23513a', '#0e2418'], (g, U, X, Z) => {
    g.textAlign = 'center'; g.fillStyle = 'rgba(228,190,110,.5)'; g.font = `italic bold ${.55 * U}px Georgia,serif`; g.fillText('Johnny Casino', X(0), Z(.95));
    g.font = `bold ${.26 * U}px Georgia,serif`; g.fillText('FIVE CARD DRAW', X(0), Z(1.35));
    g.strokeStyle = 'rgba(228,190,110,.45)'; g.lineWidth = .05 * U; g.beginPath(); g.ellipse(X(0), Z(0), 3 * U, 3.9 * U, 0, 0, 7); g.stroke();
  });
  const seats = [
    { name: 'You', pos: [0, 0, 2.75], tag: [0, 0, 3.95], scale: 1, gap: .82, me: true },
    { name: 'Deco', pos: [-2.05, 0, -.55], tag: [-2.05, 0, .25], scale: .66, gap: .34, tight: .04, bluff: .1 },
    { name: 'Big Mick', pos: [0, 0, -2.95], tag: [0, 0, -3.8], scale: .66, gap: .34, tight: -.05, bluff: .16 },
    { name: 'Nana Rose', pos: [2.05, 0, -.55], tag: [2.05, 0, .25], scale: .66, gap: .34, tight: .1, bluff: .04 }
  ];
  seats.forEach(s => { s.el = ui.tag(); s.hand = []; });
  const potTag = ui.tag(); potTag.classList.add('pot');

  let ante = 10, pot = 0, deck = [], potChips = null, staked = 0, choose = null, picking = false, dealerSeat = 0;
  const cardAt = (s, i) => [s.pos[0] + (i - 2) * s.gap, .03 + i * .012, s.pos[2]];
  function paint(extra = {}) {
    seats.forEach((s, i) => {
      s.el.hidden = false;
      s.el.innerHTML = `<b>${s.name}</b>${s.said ? '<i>' + s.said + '</i>' : ''}`;
      s.el.classList.toggle('on', extra.turn === i); s.el.classList.toggle('out', !!s.folded);
    });
    potTag.hidden = !pot; potTag.innerHTML = `Pot ${pot} ${JB}`;
  }
  function addPot(n) {
    pot += n;
    if (potChips) things.remove(potChips);
    if (pot) { potChips = chipStack(pot); potChips.scale.setScalar(.85); potChips.position.set(0, 0, -.9); things.add(potChips); sfx.chip(); }
  }
  async function give(s, i, data) {
    const mesh = makeCard(data); mesh.position.set(0, 1, -1); mesh.scale.setScalar(s.scale); things.add(mesh);
    mesh.userData.index = i; s.hand[i] = { ...data, mesh };
    sfx.card(); await move(mesh, cardAt(s, i), 170, .5);
    if (s.me) flip(mesh);
  }

  async function play() {
    const need = ante * 19;                             // the most one hand can cost
    if (book().poker >= CAP) return ready('The regulars are cleaned out for today. Come back tomorrow!');
    if (wallet.get() < need) return ready(`You need ${need} ${JB} to sit in at ante ${ante}`);
    ui.busy(true); ui.chips(null); ui.actions([]);
    things.clear(); potChips = null; pot = 0; staked = 0; deck = shoe(1);
    seats.forEach(s => { s.hand = []; s.folded = false; s.said = ''; });
    wallet.spend(ante); staked += ante; record(-ante); addPot(ante * 4); paint();
    ui.message('Dealing…');
    for (let i = 0; i < 5; i++) for (const s of seats) await give(s, i, deck.pop());
    dealerSeat = (dealerSeat + 1) % 4;
    if (!await betRound(ante * 2, false)) return;
    await drawRound();
    if (!await betRound(ante * 4, true)) return;
    showdown();
  }

  /* One fixed-limit betting round. Resolves false if the hand ended because everyone else folded. */
  async function betRound(size, drawn) {
    let high = 0, raises = 0, turn = dealerSeat;
    seats.forEach(s => { s.in = 0; if (!s.folded) s.said = ''; });
    let waiting = seats.filter(s => !s.folded).length;
    while (waiting > 0) {
      const s = seats[turn % 4], n = turn % 4; turn++;
      if (s.folded) continue;
      const toCall = high - s.in, canRaise = raises < 3;
      paint({ turn: n });
      let a;
      if (s.me) a = await ask(toCall, canRaise, size);
      else {
        await wait(550);
        const lastOne = seats.filter(o => !o.folded).length === 2;
        a = botAction(s.hand, { toCall, canRaise, drawn, tight: s.tight - (lastOne ? .06 : 0), bluff: s.bluff });
      }
      if (a === 'fold') { s.folded = true; s.said = 'Folds'; waiting--; s.hand.forEach(c => move(c.mesh, [c.mesh.position.x, .02, c.mesh.position.z - .25], 200)); if (s.me) s.hand.forEach(c => c.mesh.userData.face.material.color.set('#666')); }
      else {
        if (a === 'raise') { high += size; raises++; }
        const pay = high - s.in; s.in = high;
        s.said = a === 'raise' ? (raises > 1 ? 'Raises' : 'Bets') : pay ? 'Calls' : 'Checks';
        if (s.me && pay) { wallet.spend(pay); staked += pay; record(-pay); }
        if (pay) addPot(pay);
        waiting = a === 'raise' ? seats.filter(o => !o.folded).length - 1 : waiting - 1;
      }
      paint();
      const left = seats.filter(o => !o.folded);
      if (left.length === 1) { award(left, 'Everyone else folded'); return false; }
      if (seats[0].folded && s.me) ui.message('You folded. Watching the hand…');
    }
    return true;
  }
  function ask(toCall, canRaise, size) {
    ui.message(toCall ? `${toCall} to call` : 'Your move');
    return new Promise(res => {
      const done = a => { ui.actions([]); res(a); };
      ui.actions([
        ['Fold', () => done('fold'), !toCall],
        [toCall ? `Call ${toCall}` : 'Check', () => done('call'), false, 'gold'],
        [`${toCall ? 'Raise' : 'Bet'} ${size}`, () => done('raise'), !canRaise]
      ]);
    });
  }

  async function drawRound() {
    seats.forEach(s => { if (!s.folded) s.said = ''; }); paint();
    let mine = new Set();
    const me = seats[0];
    if (!me.folded) {
      picking = true;
      mine = await new Promise(res => {
        const sel = new Set();
        const refresh = () => ui.actions([[sel.size ? `Swap ${sel.size} card${sel.size > 1 ? 's' : ''}` : 'Keep all 5', () => { picking = false; res(sel); }, false, 'gold']]);
        choose = i => {
          if (sel.has(i)) sel.delete(i); else if (sel.size < 4) sel.add(i); else return;
          sfx.card(); move(me.hand[i].mesh, [cardAt(me, i)[0], sel.has(i) ? .5 : cardAt(me, i)[1], me.pos[2] - (sel.has(i) ? .4 : 0)], 160); refresh();
        };
        ui.message('Tap the cards you want to swap (up to 4)'); refresh();
      });
    }
    ui.actions([]); ui.message('Drawing…');
    for (const [n, s] of seats.entries()) {
      if (s.folded) continue;
      const out = s.me ? [...mine] : botDiscards(s.hand);
      s.said = out.length ? `Draws ${out.length}` : 'Stands pat'; paint({ turn: n });
      for (const i of out) { const m = s.hand[i].mesh; move(m, [0, .02, -1.9], 200).then(() => things.remove(m)); }
      await wait(out.length ? 240 : 350);
      for (const i of out) await give(s, i, deck.pop());
    }
    await wait(300);
  }

  async function showdown() {
    const left = seats.filter(s => !s.folded);
    for (const s of left) if (!s.me) { s.hand.forEach(c => { c.mesh.scale.setScalar(.66); flip(c.mesh); }); }
    let best = 0;
    left.forEach(s => { s.ev = evaluate(s.hand); s.said = s.ev.name; best = Math.max(best, s.ev.score); });
    await wait(500);
    const winners = left.filter(s => s.ev.score === best);
    award(winners, winners[0].ev.name);
  }
  function award(winners, why) {
    const share = Math.floor(pot / winners.length), mine = winners.some(s => s.me);
    if (mine) { wallet.change(share); record(share); sfx.win(); } else sfx.lose();
    winners.forEach(s => s.said = '🏆 ' + (why === 'Everyone else folded' ? 'Wins' : why));
    const who = winners.map(s => s.name).join(' & ');
    paint();
    const net = (mine ? share : 0) - staked;
    ready(mine ? `${why}. You win ${net} ${JB}` : `${who} ${winners.length > 1 || who === 'You' ? 'win' : 'wins'}: ${why}`);
  }
  function ready(msg) {
    ui.busy(false); ui.message(msg);
    ui.chips([5, 10, 25], v => { ante = v; ready(`Ante ${v}. Bets are ${v * 2}, then ${v * 4}`); }, Infinity, ante);
    ui.actions([[`Deal (ante ${ante})`, play, false, 'gold']]);
  }

  const ray = new THREE.Raycaster();
  renderer.domElement.onpointerdown = e => {
    if (!picking) return;
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera);
    const hit = ray.intersectObjects(seats[0].hand.map(c => c.mesh), true)[0];
    if (!hit) return;
    let o = hit.object; while (o && o.userData.index === undefined) o = o.parent;
    if (o) choose(o.userData.index);
  };

  show({
    scene, target: [0, 0, 0], dir: [0, 1, .62], headroom: 6,
    points: [[-3, 0, -4.1], [3, 0, -4.1], [-2.3, 0, 4.1], [2.3, 0, 4.1], [-3, 0, 0], [3, 0, 0]],
    update() { seats.forEach(s => label(s.el, s.tag)); label(potTag, [0, 0, -.1]); }
  });
  paint(); ready(`Ante up against the regulars. You can win up to ${CAP} a day.`);
}
