import { THREE, wallet, sfx, show, tween, canvasTex, grime, baseScene, JB } from './kit.js';
import { SYMBOLS, PAYS, CHERRY2, slotPick, slotMultiple } from './rules.js';

// visual order on each reel; the odds come from slotPick(), not from this strip
const STRIP = ['seven', 'lemon', 'cherry', 'bar', 'clover', 'bell', 'lemon', 'diamond', 'cherry', 'clover', 'seven', 'bar', 'bell', 'diamond'];
const SEG = Math.PI * 2 / STRIP.length;

export function symbol(g, name) { // drawn centred on 0,0 in a 200 x 200 box
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineCap = 'round';
  const circle = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); };
  if (name === 'seven') { g.font = 'italic bold 190px Georgia,serif'; g.lineWidth = 16; g.strokeStyle = '#f2b83a'; g.strokeText('7', 0, 8); g.fillStyle = '#c0231a'; g.fillText('7', 0, 8); }
  if (name === 'bar') { g.fillStyle = '#1b1715'; g.fillRect(-88, -44, 176, 88); g.strokeStyle = '#d9ad52'; g.lineWidth = 9; g.strokeRect(-88, -44, 176, 88); g.fillStyle = '#f3d68a'; g.font = 'bold 62px Georgia,serif'; g.fillText('BAR', 0, 4); }
  if (name === 'cherry') { g.strokeStyle = '#3d7a2a'; g.lineWidth = 11; g.beginPath(); g.moveTo(-42, 30); g.quadraticCurveTo(-20, -55, 42, -75); g.moveTo(38, 30); g.quadraticCurveTo(20, -30, 42, -75); g.stroke(); circle(-42, 42, 38, '#c0231a'); circle(40, 46, 38, '#a3170f'); circle(-54, 30, 10, '#f79a8e'); circle(28, 34, 10, '#f79a8e'); }
  if (name === 'lemon') { g.fillStyle = '#eec421'; g.beginPath(); g.ellipse(0, 0, 80, 56, -.35, 0, 7); g.fill(); circle(70, -27, 13, '#d3a514'); circle(-70, 27, 13, '#d3a514'); circle(-22, -20, 15, '#fbe58a'); }
  if (name === 'bell') { g.fillStyle = '#d99b12'; g.beginPath(); g.moveTo(-80, 50); g.quadraticCurveTo(-48, 35, -48, -18); g.bezierCurveTo(-45, -88, 45, -88, 48, -18); g.quadraticCurveTo(48, 35, 80, 50); g.closePath(); g.fill(); circle(0, 66, 19, '#9a6a06'); circle(-20, -34, 12, '#f8d77c'); }
  if (name === 'diamond') { poly([[-84, -18], [-44, -64], [44, -64], [84, -18], [0, 76]], '#2f8fd0'); poly([[-44, -64], [-22, -18], [0, -64], [22, -18], [44, -64]], '#9ad8ff'); poly([[-22, -18], [22, -18], [0, 76]], '#66bdf0'); }
  if (name === 'clover') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; circle(Math.cos(a) * 38 - 8 * Math.sin(a), Math.sin(a) * 38, 37, '#248a46'); } circle(0, 0, 22, '#2fa858'); g.strokeStyle = '#186332'; g.lineWidth = 12; g.beginPath(); g.moveTo(6, 30); g.quadraticCurveTo(14, 70, 42, 84); g.stroke(); }
}

export function slots(ui) {
  const scene = baseScene();
  const mat = (color, roughness = .4, metalness = .4) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const red = mat('#6e1812', .45, .35), gold = mat('#d9ad52', .25, .85), dark = mat('#140b08', .8, .1);
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  box(6.6, 1.5, 2.6, red, 0, -2.25, 0); box(6.6, 1.3, 2.6, red, 0, 2.15, 0);
  box(.75, 3, 2.6, red, -2.93, 0, 0); box(.75, 3, 2.6, red, 2.93, 0, 0); box(5.2, 3, .2, dark, 0, 0, -1.2);
  for (const y of [-1.5, 1.5]) box(5.2, .14, .25, gold, 0, y, 1.3);
  for (const x of [-2.55, -.85, .85, 2.55]) box(.12, 3, .25, gold, x, 0, 1.3);
  box(6, .55, .9, gold, 0, -2.2, 1.5);
  const line = new THREE.Mesh(new THREE.BoxGeometry(5.3, .03, .02), new THREE.MeshBasicMaterial({ color: '#ff3b2b', transparent: true, opacity: .65 })); line.position.z = 1.42; scene.add(line);

  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.05), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 180, (g, w, h) => {
    g.fillStyle = '#1b0b07'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic bold 112px Georgia,serif'; g.shadowColor = '#ff8a2a'; g.shadowBlur = 30; g.fillStyle = '#ffd98a'; g.fillText('Johnny Jackpot', w / 2, h / 2 + 4);
    g.shadowBlur = 0; g.strokeStyle = '#d9ad52'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  }) }));
  sign.position.set(0, 2.2, 1.32); scene.add(sign);
  const bulbs = [];
  for (let i = 0; i < 26; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(.085, 12, 8), new THREE.MeshBasicMaterial());
    const top = i < 15; b.position.set(top ? -3.15 + i * .45 : (i < 20.5 ? -2.93 : 2.93), top ? 2.95 : -1.2 + ((i - 15) % 5.5) * .55, 1.33); scene.add(b); bulbs.push(b);
  }
  const lever = new THREE.Group(); lever.position.set(3.55, -.5, 1);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 2.2, 12), gold); rod.position.y = 1.1;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.3, 24, 18), mat('#c0231a', .2, .3)); knob.position.y = 2.25; lever.add(rod, knob); scene.add(lever);

  const strip = canvasTex(256 * STRIP.length, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d6c295'); gr.addColorStop(.5, '#fbf2d8'); gr.addColorStop(1, '#d6c295'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    grime(g, w, h, .35);
    STRIP.forEach((s, i) => { g.save(); g.translate(i * 256 + 128, 128); g.rotate(Math.PI / 2); g.scale(1.05, 1.05); symbol(g, s); g.restore(); g.fillStyle = 'rgba(80,50,20,.4)'; g.fillRect(i * 256, 0, 4, h); });
  });
  const reelMat = new THREE.MeshLambertMaterial({ map: strip, emissive: '#ffffff', emissiveMap: strip, emissiveIntensity: .25 });
  const R = 2.05;
  const reels = [-1.7, 0, 1.7].map((x, i) => {
    const g = new THREE.Group(); g.position.set(x, 0, 1.3 - R);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.56, 84, 1, true), reelMat); c.rotation.z = Math.PI / 2; g.add(c); scene.add(g);
    g.rotation.x = (STRIP.indexOf('seven') + .5) * SEG;
    return g;
  });

  let bet = 10, spinning = false, glow = 0;
  const table = SYMBOLS.map(s => `<div><canvas data-s="${s}" width="200" height="200"></canvas><canvas data-s="${s}" width="200" height="200"></canvas><canvas data-s="${s}" width="200" height="200"></canvas><b>×${PAYS[s]}</b></div>`).join('') +
    `<div><canvas data-s="cherry" width="200" height="200"></canvas><canvas data-s="cherry" width="200" height="200"></canvas><i></i><b>×${CHERRY2}</b></div>`;
  const pays = document.createElement('div'); pays.id = 'pays'; pays.innerHTML = table; ui.extra(pays);
  pays.querySelectorAll('canvas').forEach(c => { const g = c.getContext('2d'); g.translate(100, 100); g.scale(.95, .95); symbol(g, c.dataset.s); });

  function ready(msg) {
    ui.busy(false);
    ui.message(msg || 'Pull the lever');
    ui.chips([10, 25, 50, 100], v => { bet = v; ready(`Bet ${v} a spin`); }, Infinity, bet);
    ui.actions([[`SPIN · ${bet}`, spin, false, 'gold']]);
  }
  async function spin() {
    if (spinning) return;
    if (!wallet.spend(bet)) return ready(wallet.get() < 10 ? 'Out of Johnny Bucks. Play other games to earn more.' : 'Not enough Johnny Bucks. Lower your bet.');
    spinning = true; glow = 0; ui.busy(true); ui.actions([]); ui.chips(null); ui.message('Spinning…');
    const result = [slotPick(), slotPick(), slotPick()], stake = bet, back = stake * slotMultiple(result);
    wallet.change(back); wallet.paint(wallet.get() - back);
    tween(500, (_, t) => lever.rotation.x = Math.sin(Math.PI * t) * 1.1);
    await Promise.all(reels.map((r, i) => {
      const stops = STRIP.map((s, j) => s === result[i] ? j : -1).filter(j => j >= 0);
      const stop = stops[Math.random() * stops.length | 0], from = r.rotation.x;
      let to = (stop + .5) * SEG; while (to < from + Math.PI * 2 * (3 + i)) to += Math.PI * 2;
      let beat = 0;
      return tween(1500 + i * 550, (_, t) => {
        const back = 1 + 1.3 * Math.pow(t - 1, 3) + .3 * Math.pow(t - 1, 2) * 1;      // small overshoot
        r.rotation.x = from + (to - from) * back;
        const b = Math.floor(r.rotation.x / SEG); if (b !== beat && i === 2) { beat = b; sfx.tick(); }
      }, t => t).then(() => { r.rotation.x = to % (Math.PI * 2); sfx.chip(); });
    }));
    spinning = false; wallet.paint();
    if (back) { glow = performance.now() + 2500; sfx.win(); } else sfx.lose();
    ready(back ? `${back >= stake * 40 ? 'JACKPOT! ' : ''}You get ${back} ${JB}` : 'No win this time');
  }

  show({
    scene, target: [0, 0, 0], dir: [.04, .12, 1], headroom: 8,
    points: [[-3.4, -2.9, 1.5], [3.85, -2.9, 1.5], [-3.4, 3.1, 1.5], [3.85, 2.4, 1.5]],
    update(t) { const win = performance.now() < glow; bulbs.forEach((b, i) => b.material.color.set((Math.floor(t * (win ? 12 : 2)) + i) % 3 === 0 ? '#fff2c0' : '#8a5a14')); }
  });
  ready();
}
