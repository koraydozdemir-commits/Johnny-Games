/* Johnny Casino kit: renderer, camera fitting, cards, chips, table, sound and the Johnny Bucks wallet. */
import * as THREE from '../../vendor/three.module.min.js';
export { THREE };
export const $ = s => document.querySelector(s);
export const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- wallet: the real site balance ---------- */
const site = (() => { try { return window.parent !== window && window.parent.JGL && window.parent.JGL.state ? window.parent.JGL : null; } catch (e) { return null; } })();
function read() { try { return JSON.parse(localStorage.getItem('jg_live_v1') || '{}') || {}; } catch (e) { return {}; } }
let memory = null;                                   // used only if storage is blocked
export const wallet = {
  get() { if (site) return site.state.coins; if (memory !== null) return memory; const c = read().coins; return typeof c === 'number' ? c : 1000; },
  change(n) {
    const v = Math.max(0, wallet.get() + n);
    if (site) { site.state.coins = v; site.save(); }
    else try { const s = read(); s.coins = v; localStorage.setItem('jg_live_v1', JSON.stringify(s)); } catch (e) { memory = v; }
    wallet.paint();
  },
  spend(n) { if (n > wallet.get()) return false; wallet.change(-n); return true; },
  paint(v) { const e = $('#bal'); if (e) e.textContent = (v ?? wallet.get()).toLocaleString(); }
};
export const JB = '<svg class="jb" viewBox="0 0 24 16"><path d="M2 1h20v4a3 3 0 000 6v4H2v-4a3 3 0 000-6z" fill="#ffc928" stroke="#9a5600"/><path d="M14 4v6a2.4 2.4 0 01-4.800.3M11 4h5" fill="none" stroke="#6b3a00" stroke-width="2"/></svg>';

/* ---------- sound ---------- */
let ac = null, muted = false;
try { muted = localStorage.getItem('jg_casino_mute') === '1'; } catch (e) {}
function tone(f, dur, type = 'sine', vol = 0.12, at = 0) {
  if (muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  } catch (e) {}
}
export const sfx = {
  chip() { tone(2300, .05, 'triangle'); tone(3100, .04, 'triangle', .08, .03); },
  card() { tone(320, .06, 'sawtooth', .05); },
  tick() { tone(1400, .025, 'square', .04); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .13, i * .09)); },
  lose() { tone(220, .25, 'sine', .12); tone(165, .35, 'sine', .12, .14); },
  get muted() { return muted; },
  toggle() { muted = !muted; try { localStorage.setItem('jg_casino_mute', muted ? '1' : '0'); } catch (e) {} return muted; }
};

/* ---------- renderer + camera that fits the play area into the space the HUD leaves ---------- */
export const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
let room = null;
export function show(r) { room = r; fit(); }
export function fit() {
  const W = innerWidth, H = innerHeight;
  renderer.setSize(W, H);
  if (!room) return;
  const top = $('#top').getBoundingClientRect().bottom, p = $('#panel').getBoundingClientRect();
  const side = p.width < W * .7;                       // landscape: panel sits on the right
  const x1 = 6, x2 = (side ? p.left : W) - 6, y1 = top + (room.headroom || 6), y2 = (side ? H : p.top) - 6;
  camera.aspect = W / H;
  camera.setViewOffset(W, H, W / 2 - (x1 + x2) / 2, H / 2 - (y1 + y2) / 2, W, H);
  const target = new THREE.Vector3(...room.target), dir = new THREE.Vector3(...room.dir).normalize(), v = new THREE.Vector3();
  let lo = 2, hi = 120;
  for (let i = 0; i < 24; i++) {
    const d = (lo + hi) / 2;
    camera.position.copy(target).addScaledVector(dir, d); camera.lookAt(target); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const inside = room.points.every(q => { v.set(...q).project(camera); const sx = (v.x + 1) * W / 2, sy = (1 - v.y) * H / 2; return sx >= x1 && sx <= x2 && sy >= y1 && sy <= y2; });
    inside ? hi = d : lo = d;
  }
  camera.position.copy(target).addScaledVector(dir, hi); camera.lookAt(target); camera.updateMatrixWorld();
}
addEventListener('resize', fit);
new ResizeObserver(() => fit()).observe($('#panel'));

/* ---------- tweens + loop ---------- */
const tweens = new Set();
export const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export function tween(ms, fn, curve = ease) { return new Promise(done => tweens.add({ t0: performance.now(), ms, fn, curve, done })); }
export function move(o, to, ms = 380, lift = 0) {
  const a = o.position.clone(), b = new THREE.Vector3(...to);
  return tween(ms, k => { o.position.lerpVectors(a, b, k); o.position.y += Math.sin(Math.PI * k) * lift; });
}
const v3 = new THREE.Vector3();
export function screenPos(p) { v3.set(...p).project(camera); return [(v3.x + 1) * innerWidth / 2, (1 - v3.y) * innerHeight / 2]; }
export function label(el, p) { const [x, y] = screenPos(p); el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
renderer.setAnimationLoop(now => {
  for (const w of tweens) {
    const k = Math.min(1, Math.max(0, (now - w.t0) / w.ms));
    w.fn(w.curve(k), k);
    if (k >= 1) { tweens.delete(w); w.done(); }
  }
  if (!room) return;
  room.update?.(now / 1000);
  renderer.render(room.scene, camera);
});

/* ---------- textures ---------- */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
export function grime(g, w, h, n = 1) { // scuffs, stains and scratches: the worn look
  for (let i = 0; i < 260 * n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = Math.random() * w * .035 + 2, dark = Math.random() < .65;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, dark ? 'rgba(15,5,0,.16)' : 'rgba(235,205,160,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineWidth = 1;
  for (let i = 0; i < 420 * n; i++) {
    const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.3, l = Math.random() * 30 + 4;
    g.strokeStyle = `rgba(240,215,180,${Math.random() * .12})`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 9000 * n; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.14)' : 'rgba(255,225,190,.07)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}

/* ---------- cards ---------- */
const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const rankText = r => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[r] || String(r);
export const cardName = c => rankText(c.r) + SUIT[c.s];
function suitPath(g, s, x, y, size) { // drawn, not typed, so no phone swaps in emoji
  g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.beginPath();
  if (s === 'H') { g.moveTo(0, 45); g.bezierCurveTo(-75, -5, -45, -65, 0, -25); g.bezierCurveTo(45, -65, 75, -5, 0, 45); }
  else if (s === 'D') { g.moveTo(0, -52); g.quadraticCurveTo(18, -20, 38, 0); g.quadraticCurveTo(18, 20, 0, 52); g.quadraticCurveTo(-18, 20, -38, 0); g.quadraticCurveTo(-18, -20, 0, -52); }
  else if (s === 'S') { g.moveTo(0, -50); g.bezierCurveTo(75, 0, 45, 55, 5, 20); g.lineTo(16, 50); g.lineTo(-16, 50); g.lineTo(-5, 20); g.bezierCurveTo(-45, 55, -75, 0, 0, -50); }
  else { g.arc(0, -25, 23, 0, 7); g.moveTo(3, 10); g.arc(-22, 10, 23, 0, 7); g.moveTo(45, 10); g.arc(22, 10, 23, 0, 7); g.moveTo(5, 8); g.lineTo(16, 50); g.lineTo(-16, 50); g.lineTo(-5, 8); }
  g.fill(); g.restore();
}
const PIPS = { 2: [[1, 0], [1, 4]], 3: [[1, 0], [1, 2], [1, 4]], 4: [[0, 0], [2, 0], [0, 4], [2, 4]], 5: [[0, 0], [2, 0], [1, 2], [0, 4], [2, 4]],
  6: [[0, 0], [2, 0], [0, 2], [2, 2], [0, 4], [2, 4]], 7: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [0, 4], [2, 4]], 8: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [1, 3], [0, 4], [2, 4]],
  9: [[0, 0], [2, 0], [0, 1.33], [2, 1.33], [1, 2], [0, 2.67], [2, 2.67], [0, 4], [2, 4]], 10: [[0, 0], [2, 0], [1, .67], [0, 1.33], [2, 1.33], [0, 2.67], [2, 2.67], [1, 3.33], [0, 4], [2, 4]] };
function rounded(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function paper(g, w, h) {
  rounded(g, 0, 0, w, h, 24); g.clip();
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f8eed2'); gr.addColorStop(1, '#e2cd9c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  grime(g, w, h, .12);
  g.strokeStyle = 'rgba(90,60,25,.55)'; g.lineWidth = 5; rounded(g, 3, 3, w - 6, h - 6, 22); g.stroke();
}
const cache = {};
function faceTex(c) {
  return cache[c.r + c.s] || (cache[c.r + c.s] = canvasTex(256, 368, (g, w, h) => {
    paper(g, w, h);
    g.fillStyle = c.s === 'H' || c.s === 'D' ? '#b3241c' : '#17130f';
    const corner = () => { g.font = 'bold 62px Georgia,serif'; g.textAlign = 'center'; g.fillText(rankText(c.r), 40, 66); suitPath(g, c.s, 40, 102, 50); };
    corner(); g.save(); g.translate(w, h); g.rotate(Math.PI); corner(); g.restore();
    if (c.r === 14) suitPath(g, c.s, w / 2, h / 2, 140);
    else if (c.r > 10) {
      const col = g.fillStyle;
      g.fillStyle = 'rgba(150,100,30,.2)'; g.fillRect(70, 70, w - 140, h - 140); g.strokeStyle = col; g.lineWidth = 4; g.strokeRect(70, 70, w - 140, h - 140);
      g.fillStyle = '#c99a2e'; g.beginPath(); g.moveTo(92, 160); g.lineTo(92, 110); g.lineTo(111, 134); g.lineTo(128, 100); g.lineTo(145, 134); g.lineTo(164, 110); g.lineTo(164, 160); g.fill();
      g.fillStyle = col; g.font = 'bold 100px Georgia,serif'; g.textAlign = 'center'; g.fillText(rankText(c.r), w / 2, 260); suitPath(g, c.s, w / 2, 282, 34);
    } else for (const [col, row] of PIPS[c.r]) {
      g.save(); g.translate(82 + col * 46, 62 + row * 61); if (row > 2) g.rotate(Math.PI); suitPath(g, c.s, 0, 0, c.r > 8 ? 46 : 52); g.restore();
    }
  }));
}
function backTex() {
  return cache.back || (cache.back = canvasTex(256, 368, (g, w, h) => {
    paper(g, w, h);
    g.fillStyle = '#6e1812'; g.fillRect(18, 18, w - 36, h - 36);
    g.strokeStyle = 'rgba(233,190,110,.45)'; g.lineWidth = 2;
    for (let i = -h; i < w + h; i += 26) { g.beginPath(); g.moveTo(i, 18); g.lineTo(i + h, h - 18); g.moveTo(i, h - 18); g.lineTo(i + h, 18); g.stroke(); }
    g.fillStyle = '#6e1812'; g.beginPath(); g.arc(w / 2, h / 2, 62, 0, 7); g.fill(); g.strokeStyle = '#e9be6e'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#e9be6e'; g.font = 'bold 66px Georgia,serif'; g.textAlign = 'center'; g.fillText('JC', w / 2, h / 2 + 23);
  }));
}
const cardGeo = new THREE.PlaneGeometry(1.15, 1.65);
export function makeCard(card) { // face down until flip()
  const o = new THREE.Group(), inner = new THREE.Group();
  const face = new THREE.Mesh(cardGeo, new THREE.MeshLambertMaterial({ map: card ? faceTex(card) : backTex(), alphaTest: .5 }));
  const back = new THREE.Mesh(cardGeo, new THREE.MeshLambertMaterial({ map: backTex(), alphaTest: .5 }));
  face.rotation.x = -Math.PI / 2; back.rotation.x = Math.PI / 2;
  face.position.y = .004; back.position.y = -.004; face.receiveShadow = back.receiveShadow = true; back.castShadow = face.castShadow = true;
  inner.add(face, back); inner.rotation.z = Math.PI; o.add(inner);
  o.userData = { card, inner, face, up: false };
  return o;
}
export function flip(o, up = true) {
  if (o.userData.up === up) return Promise.resolve();
  o.userData.up = up; sfx.card();
  const a = o.userData.inner.rotation.z, b = up ? 0 : Math.PI;
  return tween(300, k => { o.userData.inner.rotation.z = a + (b - a) * k; o.userData.inner.position.y = Math.sin(Math.PI * k) * .7; });
}

/* ---------- chips ---------- */
export const CHIPS = { 5: ['#2f7d46', '#eee'], 10: ['#2c4a9a', '#eee'], 25: ['#2f7d46', '#eee'], 50: ['#9a2620', '#eee'], 100: ['#1c1b1b', '#e8c25a'], 500: ['#e9e2cc', '#6e1812'] };
const chipGeo = new THREE.CylinderGeometry(.34, .34, .085, 36);
const chipMats = {};
function chipMat(v) {
  if (chipMats[v]) return chipMats[v];
  const [a, b] = CHIPS[v];
  const top = canvasTex(128, 128, g => {
    g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = b; g.lineWidth = 16; g.setLineDash([22, 29.5]); g.beginPath(); g.arc(64, 64, 55, 0, 7); g.stroke(); g.setLineDash([]);
    g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 38, 0, 7); g.stroke();
    g.fillStyle = b; g.font = 'bold 34px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, 64, 66);
  });
  const side = canvasTex(256, 16, g => { g.fillStyle = a; g.fillRect(0, 0, 256, 16); g.fillStyle = b; for (let i = 0; i < 6; i++) g.fillRect(i * 256 / 6, 0, 16, 16); });
  const m = x => new THREE.MeshStandardMaterial({ map: x, roughness: .5 });
  return chipMats[v] = [m(side), m(top), m(top)];
}
export function chipStack(amount, values = [500, 100, 50, 25, 10, 5]) {
  const g = new THREE.Group(), stacks = [];
  for (const v of values) { const n = Math.floor(amount / v); if (n) { stacks.push([v, Math.min(n, 12)]); amount -= n * v; } }
  stacks.forEach(([v, n], s) => {
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(chipGeo, chipMat(v));
      c.position.set((s - (stacks.length - 1) / 2) * .72 + (Math.random() - .5) * .04, .045 + i * .088, (Math.random() - .5) * .04);
      c.rotation.y = Math.random() * 6; c.castShadow = c.receiveShadow = true; g.add(c);
    }
  });
  return g;
}

/* ---------- scenes ---------- */
export function baseScene() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#140a07'); scene.fog = new THREE.Fog('#140a07', 40, 90);
  scene.add(new THREE.HemisphereLight('#ffe6c4', '#2a140a', 1.25));
  const sun = new THREE.DirectionalLight('#ffd9a0', 1.7); sun.position.set(-4, 10, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); sun.shadow.bias = -.001;
  const lamp = new THREE.PointLight('#ffb866', 30, 22, 1.6); lamp.position.set(2.5, 4.5, -2);
  scene.add(sun, lamp);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#2b130f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a2416'; g.lineWidth = 5;
    for (let x = 0; x <= w; x += 128) for (let y = 0; y <= h; y += 128) { g.beginPath(); g.arc(x, y, 58, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 64, y + 64, 26, 0, 7); g.stroke(); }
    grime(g, w, h, .4);
  }) }));
  floor.material.map.wrapS = floor.material.map.wrapT = THREE.RepeatWrapping; floor.material.map.repeat.set(9, 9);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -3; scene.add(floor);
  return scene;
}
function roundShape(w, d, r, cls = THREE.Shape) {
  const s = new cls(), x = w / 2, y = d / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
/* A table w x d units. paint(g, U, X, Z) draws the felt: U = pixels per unit, X/Z turn table positions into pixels. */
export function table(scene, w, d, colour, paint) {
  const U = 1024 / Math.max(w, d);
  const tex = canvasTex(Math.round(w * U), Math.round(d * U), (g, W, H) => {
    const gr = g.createRadialGradient(W / 2, H / 2, W * .08, W / 2, H / 2, Math.max(W, H) * .7);
    gr.addColorStop(0, colour[0]); gr.addColorStop(1, colour[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    paint(g, U, x => (x + w / 2) * U, z => (z + d / 2) * U);
    grime(g, W, H, 1);
  });
  const geo = new THREE.ShapeGeometry(roundShape(w, d, 2), 24), uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / d + .5);
  const felt = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
  felt.rotation.x = -Math.PI / 2; felt.receiveShadow = true; scene.add(felt);
  const ring = (grow, hole, depth, bevel, mat, y) => {
    const s = roundShape(w + grow, d + grow, 2 + grow / 2); s.holes.push(roundShape(w + hole, d + hole, 2 + hole / 2, THREE.Path));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 24 }), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.castShadow = m.receiveShadow = true; scene.add(m);
  };
  ring(1.1, .1, .18, .14, new THREE.MeshStandardMaterial({ color: '#2a1b14', roughness: .45, metalness: .15 }), 0);
  ring(1.6, 1.3, .25, .05, new THREE.MeshStandardMaterial({ color: '#77736a', roughness: .35, metalness: .8 }), -.1);
  const base = new THREE.Mesh(new THREE.ExtrudeGeometry(roundShape(w + 1.4, d + 1.4, 2.6), { depth: .8, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#23130b', roughness: .8 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -.82; scene.add(base);
}
