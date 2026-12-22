import { THREE, $, wallet, sfx, show, tween, easeOut, canvasTex, chipStack, table, baseScene, JB } from './kit.js';
import { WHEEL, REDS, rand, settleRoulette } from './rules.js';

const STEP = Math.PI * 2 / 37;
const colourOf = n => n === 0 ? '#1f7a43' : REDS.has(n) ? '#a3241c' : '#161312';

export function roulette(ui) {
  const scene = baseScene();
  table(scene, 7.4, 7.4, ['#23513a', '#0e2418'], () => {});
  const wood = new THREE.MeshStandardMaterial({ color: '#4a2410', roughness: .35, metalness: .2 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9ad52', roughness: .25, metalness: .85 });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([[2.45, .12], [2.75, .28], [2.95, .55], [3.15, .62], [3.3, .45], [3.3, 0]].map(p => new THREE.Vector2(...p)), 80), wood);
  bowl.castShadow = bowl.receiveShadow = true; scene.add(bowl);
  const track = new THREE.Mesh(new THREE.TorusGeometry(3.02, .05, 10, 90), gold); track.rotation.x = Math.PI / 2; track.position.y = .6; scene.add(track);

  const wheel = new THREE.Group(); scene.add(wheel);
  const face = canvasTex(1024, 1024, g => {
    g.translate(512, 512);
    g.fillStyle = '#3a1c0c'; g.beginPath(); g.arc(0, 0, 512, 0, 7); g.fill();
    WHEEL.forEach((n, i) => {
      const a = i * STEP - Math.PI / 2;
      for (const [r1, r2, c] of [[400, 512, colourOf(n)], [300, 400, n === 0 ? '#12522c' : REDS.has(n) ? '#6e1611' : '#0b0908']]) {
        g.fillStyle = c; g.beginPath(); g.arc(0, 0, r2, a - STEP / 2, a + STEP / 2); g.arc(0, 0, r1, a + STEP / 2, a - STEP / 2, true); g.fill();
      }
      g.strokeStyle = '#d9ad52'; g.lineWidth = 4; g.beginPath(); g.moveTo(Math.cos(a - STEP / 2) * 300, Math.sin(a - STEP / 2) * 300); g.lineTo(Math.cos(a - STEP / 2) * 512, Math.sin(a - STEP / 2) * 512); g.stroke();
      g.save(); g.rotate(i * STEP); g.fillStyle = '#fff'; g.font = 'bold 46px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, -455); g.restore();
    });
    for (const r of [300, 400, 509]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.45, 96), new THREE.MeshStandardMaterial({ map: face, roughness: .4 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = .14; disc.receiveShadow = true; wheel.add(disc);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, .55, 64), wood); cone.position.y = .41; cone.castShadow = true; wheel.add(cone);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.16, .28, .6, 24), gold); hub.position.y = .85; hub.castShadow = true; wheel.add(hub);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.1, 10), gold), knob = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), gold);
    const a = i * Math.PI / 2; arm.rotation.z = Math.PI / 2; arm.rotation.y = a; arm.position.set(Math.cos(a) * .55, 1, -Math.sin(a) * .55); knob.position.set(Math.cos(a) * 1.1, 1, -Math.sin(a) * 1.1); wheel.add(arm, knob);
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.13, 24, 16), new THREE.MeshStandardMaterial({ color: '#fbf7ea', roughness: .15, emissive: '#444036' }));
  ball.castShadow = true; scene.add(ball);
  const place = (a, r, y) => ball.position.set(Math.sin(a) * r, y, -Math.cos(a) * r);
  let pocket = 0, spinning = false;
  place(0, 2.02, .27);

  let chip = 10, bets = {}, last = null, history = [];
  const sum = () => Object.values(bets).reduce((a, b) => a + b, 0);

  // betting board
  const board = document.createElement('div'); board.id = 'board';
  const cell = (key, text, cls = '', span = 1) => `<button data-k="${key}" class="${cls}" style="grid-column:span ${span}"><span>${text}</span></button>`;
  let h = cell('n0', '0', 'green', 6);
  for (let n = 1; n <= 36; n++) h += cell('n' + n, n, REDS.has(n) ? 'red' : 'black');
  h += cell('d1', '1–12', '', 2) + cell('d2', '13–24', '', 2) + cell('d3', '25–36', '', 2);
  h += cell('c1', 'Column 1', '', 2) + cell('c2', 'Column 2', '', 2) + cell('c3', 'Column 3', '', 2);
  h += cell('low', '1–18') + cell('even', 'Even') + cell('red', 'Red', 'red') + cell('black', 'Black', 'black') + cell('odd', 'Odd') + cell('high', '19–36');
  board.innerHTML = h;
  ui.extra(board);
  board.onclick = e => {
    const b = e.target.closest('button'); if (!b || spinning) return;
    const k = b.dataset.k, limit = k[0] === 'n' ? 100 : 500;
    if ((bets[k] || 0) + chip > limit) return ui.message(k[0] === 'n' ? 'Max 100 on a single number' : 'Max 500 on that bet');
    if (sum() + chip > 500) return ui.message('Table limit is 500 a spin');
    if (sum() + chip > wallet.get()) return ui.message(wallet.get() < 10 ? 'Out of Johnny Bucks. Play other games to earn more.' : 'Not enough Johnny Bucks');
    bets[k] = (bets[k] || 0) + chip; sfx.chip(); ready();
  };
  function paintBets() {
    board.querySelectorAll('button').forEach(b => {
      b.querySelector('em')?.remove(); b.classList.remove('hit');
      if (bets[b.dataset.k]) b.insertAdjacentHTML('beforeend', `<em>${bets[b.dataset.k]}</em>`);
    });
  }
  function ready(msg) {
    paintBets();
    ui.busy(false);
    ui.message(msg || (sum() ? `${sum()} ${JB} on the table` : 'Tap the board to place chips'));
    ui.chips([10, 50, 100], v => { chip = v; ready(); }, Infinity, chip);
    ui.actions([
      ['Clear', () => { bets = {}; ready(); }, !sum()],
      ['Rebet', () => { const t = Object.values(last).reduce((a, b) => a + b, 0); if (t > wallet.get()) return ui.message('Not enough Johnny Bucks'); bets = { ...last }; ready(); }, !last || sum() > 0],
      ['SPIN', spin, !sum(), 'gold']
    ]);
  }

  async function spin() {
    const stake = sum(); if (spinning || !wallet.spend(stake)) return;
    spinning = true; ui.busy(true); ui.actions([]); ui.chips(null); ui.message('No more bets…');
    board.classList.add('locked'); $('#history').hidden = false;
    const n = rand(37), idx = WHEEL.indexOf(n), back = settleRoulette(bets, n);
    wallet.change(back);                // paid at once so leaving can't lose it...
    wallet.paint(wallet.get() - back);  // ...but the counter waits for the ball
    const w0 = wheel.rotation.y, turns = Math.PI * 2 * 3 + Math.random() * 6.28;
    const end = idx * STEP - (w0 + turns);   // clockwise angle of the winning pocket once the wheel stops
    let lastTick = 0;
    await tween(6000, (_, t) => {
      const k = easeOut(t), wa = w0 + turns * k;
      wheel.rotation.y = wa;
      const drop = Math.max(0, (t - .55) / .45);                    // ball leaves the track and settles
      const inPocket = idx * STEP - wa, orbit = end - (1 - easeOut(t)) * Math.PI * 14;
      const mix = drop * drop * (3 - 2 * drop);
      const a = drop >= 1 ? inPocket : orbit + (inPocket - end) * mix;
      const bounce = drop > 0 && drop < 1 ? Math.abs(Math.sin(drop * Math.PI * 4)) * (1 - drop) * .45 : 0;
      place(a, 3.0 - (3.0 - 2.02) * mix, .62 - (.62 - .27) * mix + bounce);
      const beat = Math.floor(-a / .5); if (beat !== lastTick && t < .95) { lastTick = beat; sfx.tick(); }
    }, t => t);
    pocket = idx; spinning = false;
    history.unshift(n); history = history.slice(0, 9);
    $('#history').innerHTML = history.map(x => `<b style="background:${colourOf(x)}">${x}</b>`).join('');
    wallet.paint();
    last = { ...bets }; bets = {};
    board.classList.remove('locked');
    back > stake ? sfx.win() : back ? sfx.chip() : sfx.lose();
    const word = n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black';
    ready(`<b class="num" style="background:${colourOf(n)}">${n}</b> ${word}. ` + (back > stake ? `You win ${back - stake} ${JB}` : back === stake ? 'You break even' : `You lose ${stake - back} ${JB}`));
    board.querySelector(`[data-k="n${n}"]`).classList.add('hit');
  }

  show({
    scene, target: [0, .2, 0], dir: [0, 1, .7], headroom: 34,
    points: [...Array(12)].map((_, i) => [Math.cos(i * Math.PI / 6) * 3.3, .5, Math.sin(i * Math.PI / 6) * 3.3]),
    update(t) { if (!spinning) { wheel.rotation.y += .002; place(pocket * STEP - wheel.rotation.y, 2.02, .27); } }
  });
  ready();
}
