import { THREE, $, wallet, sfx, show, fit, renderer, baseScene, makeCard, chipStack, canvasTex, JB } from './kit.js';
import { blackjack } from './blackjack.js';
import { roulette } from './roulette.js';
import { poker } from './poker.js';
import { slots } from './slots.js';

const GAMES = [['blackjack', 'Blackjack', 'Pays 3 to 2', blackjack], ['roulette', 'Roulette', 'Single zero, up to 35 to 1', roulette],
  ['poker', '5 Card Draw', 'Beat the regulars', poker], ['slots', 'Slots', 'Up to ×250', slots]];

const ui = {
  message(t) { $('#msg').innerHTML = t; },
  busy(b) { $('#back').disabled = b; },
  actions(list) {
    const box = $('#actions'); box.innerHTML = '';
    for (const [text, fn, off, cls] of list) {
      const b = document.createElement('button'); b.innerHTML = text; b.disabled = !!off; b.className = cls || '';
      b.onclick = fn; box.appendChild(b);
    }
  },
  chips(values, pick, max = Infinity, selected) {
    const box = $('#chips'); box.innerHTML = '';
    for (const v of values || []) {
      const b = document.createElement('button'); b.className = 'chip c' + v + (v === selected ? ' on' : ''); b.textContent = v;
      b.disabled = v > max; b.setAttribute('aria-label', 'Chip ' + v); b.onclick = () => pick(v); box.appendChild(b);
    }
  },
  tag() { const d = document.createElement('div'); d.className = 'tag'; d.hidden = true; $('#tags').appendChild(d); return d; },
  extra(el) { $('#extra').appendChild(el); }
};

function clear() {
  for (const id of ['#actions', '#chips', '#tags', '#extra', '#msg', '#history']) $(id).innerHTML = '';
  $('#history').hidden = true; renderer.domElement.onpointerdown = null; ui.busy(false);
}

let lobbyRoom = null;
function makeLobby() {
  const scene = baseScene(), float = [];
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(1024, 512, (g, w) => {
    g.textAlign = 'center'; g.shadowColor = '#ff6a1a'; g.shadowBlur = 45; g.fillStyle = '#ffd98a';
    g.font = 'italic bold 210px Georgia,serif'; g.fillText('Johnny', w / 2, 230); g.font = 'bold 150px Georgia,serif'; g.fillText('CASINO', w / 2, 400); g.fillText('CASINO', w / 2, 400);
  }) }));
  sign.position.set(0, 2, 0); scene.add(sign);
  [[14, 'S'], [13, 'H'], [12, 'D'], [14, 'C'], [11, 'S']].forEach(([r, s], i) => {
    const c = makeCard({ r, s }); c.userData.inner.rotation.z = 0; c.rotation.set(Math.PI / 2, 0, (2 - i) * .22); c.position.set((i - 2) * .95, -.6 - Math.abs(i - 2) * .18, .3 + i * .05); c.scale.setScalar(1.25); scene.add(c);
  });
  [[-3, .4, 500], [3, .2, 100], [-2.6, -1.9, 50], [2.7, -1.8, 25], [0, -2.3, 10]].forEach(([x, y, v], i) => {
    const s = chipStack(v, [v]); s.position.set(x, y, 1); s.scale.setScalar(1.4); scene.add(s); float.push([s, y, i]);
  });
  return { scene, target: [0, .4, 0], dir: [0, .06, 1], points: [[-3.6, -3.1, 0], [3.6, -3.1, 0], [-3.6, 3.3, 0], [3.6, 3.3, 0]],
    update(t) { for (const [s, y, i] of float) { s.position.y = y + Math.sin(t * 1.3 + i * 2) * .14; s.rotation.set(1.1 + Math.sin(t + i) * .3, t * .7 + i, 0); } sign.position.y = 2 + Math.sin(t) * .07; } };
}
function lobby() {
  clear(); document.body.className = 'lobby'; $('#title').textContent = 'Johnny Casino';
  const menu = document.createElement('div'); menu.id = 'menu';
  for (const [key, name, sub] of GAMES) {
    const b = document.createElement('button'); b.className = 'm-' + key; b.dataset.game = key;
    b.innerHTML = `<b>${name}</b><small>${sub}</small>`; b.onclick = () => open(key); menu.appendChild(b);
  }
  ui.extra(menu);
  ui.message(`Play with your ${JB} Johnny Bucks. No real money.`);
  show(lobbyRoom || (lobbyRoom = makeLobby()));
}
function open(key) {
  const g = GAMES.find(x => x[0] === key);
  clear(); document.body.className = key; $('#title').textContent = g[1];
  g[3](ui); fit();
}
$('#back').onclick = () => document.body.className === 'lobby' ? null : lobby();
const mute = $('#mute'); const paintMute = () => mute.textContent = sfx.muted ? '🔇' : '🔊';
mute.onclick = () => { sfx.toggle(); paintMute(); }; paintMute();
wallet.paint();
setInterval(() => { if (!$('#back').disabled) wallet.paint(); }, 2000);
lobby();
$('#loading').remove();
