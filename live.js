/* Johnny Games "alive" layer: real site-wide play counts + trending badges,
   daily streaks, Johnny Coins, achievements with toasts and confetti, and
   a couple of secrets. Everything personal is saved in this browser only. */
(function () {
  'use strict';
  var API = 'https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/site-analytics';
  var KEY = 'sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV';
  var isPlay = /play\.html/i.test(location.pathname);
  var doc = document, root = doc.documentElement;

  // ---------- saved state ----------
  var S = {};
  try { S = JSON.parse(localStorage.getItem('jg_live_v1') || '{}') || {}; } catch (e) {}
  S.coins = S.coins || 0; S.ach = S.ach || {}; S.played = S.played || {}; S.days = S.days || {};
  S.streak = S.streak || 0; S.last = S.last || ''; S.launches = S.launches || 0;
  function save() { try { localStorage.setItem('jg_live_v1', JSON.stringify(S)); } catch (e) {} }
  function today(d) { d = d || new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function yesterday() { var d = new Date(); d.setDate(d.getDate() - 1); return today(d); }

  // ---------- styles ----------
  var css = `
#jgl-toasts{position:fixed;top:calc(var(--rail-h,64px) + 12px);left:50%;transform:translateX(-50%);z-index:99990;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;width:min(92vw,420px)}
.jgl-toast{display:flex;align-items:center;gap:12px;width:100%;padding:11px 15px;border-radius:14px;background:rgba(14,15,26,.94);border:1px solid rgba(255,255,255,.16);box-shadow:0 14px 40px rgba(0,0,0,.5);color:#fff;font:600 14px/1.3 Inter,system-ui,sans-serif;backdrop-filter:blur(14px);animation:jglIn .45s cubic-bezier(.2,1.4,.4,1) both}
.jgl-toast.out{animation:jglOut .35s ease forwards}
.jgl-toast .i{font-size:26px;line-height:1;flex:none}
.jgl-toast small{display:block;color:#b8b4cc;font-weight:500;font-size:12px;margin-top:2px}
.jgl-toast.ach{border-color:#ffd25a88;box-shadow:0 0 0 1px #ffd25a33,0 14px 40px rgba(0,0,0,.5),0 0 30px #ffc8302e}
@keyframes jglIn{from{opacity:0;transform:translateY(-14px) scale(.92)}}
@keyframes jglOut{to{opacity:0;transform:translateY(-10px) scale(.95)}}
#jgl-pill{display:inline-flex;align-items:center;gap:10px;height:36px;padding:0 12px;border:1px solid #ffffff27;border-radius:10px;background:#ffffff0d;color:#fff;font:750 13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap;flex:0 0 auto}
#jgl-pill:hover{background:#ffffff18;border-color:#ffd25a88}
#jgl-pill .c{color:#ffd25a}
#jgl-pill.bump{animation:jglBump .5s}
@keyframes jglBump{30%{transform:scale(1.15)}}
#jgl-stat{display:block;margin:4px 0 0;text-align:center;color:#cfc9e6;font:700 11px/1.4 Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}
#jgl-stat b{color:#fff;font-variant-numeric:tabular-nums}
#jgl-stat .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#43e97b;box-shadow:0 0 8px #43e97b;margin-right:7px;vertical-align:1px;animation:jglPulse 1.6s infinite}
@keyframes jglPulse{50%{opacity:.35}}
.jgl-hot{position:absolute;z-index:4;left:12px;bottom:58px;padding:4px 8px;border-radius:7px;background:linear-gradient(135deg,#ff7a18,#ff3d5a);color:#fff;font:850 10px Inter,system-ui,sans-serif;letter-spacing:.06em;box-shadow:0 4px 14px #ff3d5a66;pointer-events:none}
.jgl-plays{position:absolute;z-index:4;right:12px;bottom:58px;padding:4px 7px;border-radius:7px;background:#0b0c15d9;border:1px solid #ffffff2a;color:#e9e6f5;font:750 10px Inter,system-ui,sans-serif;pointer-events:none}
#jgl-modal{position:fixed;inset:0;z-index:99980;display:none;place-items:center;padding:16px;background:#05050bd9;backdrop-filter:blur(8px)}
#jgl-modal.open{display:grid}
#jgl-modal .box{width:min(560px,100%);max-height:86vh;overflow:auto;padding:22px;border-radius:18px;background:#111322;border:1px solid #ffffff22;color:#f2f0fb;font:14px/1.45 Inter,system-ui,sans-serif;box-shadow:0 30px 80px #000c}
#jgl-modal h2{margin:0 0 4px;font-size:22px}
#jgl-modal .sub{color:#aaa6bd;margin:0 0 14px}
#jgl-modal .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 16px}
#jgl-modal .stats div{padding:10px;border-radius:12px;background:#ffffff0a;text-align:center}
#jgl-modal .stats b{display:block;font-size:22px}
#jgl-modal ul{list-style:none;margin:0;padding:0;display:grid;gap:7px}
#jgl-modal li{display:flex;gap:12px;align-items:center;padding:9px 11px;border-radius:11px;background:#ffffff08;border:1px solid #ffffff12}
#jgl-modal li.locked{opacity:.45;filter:grayscale(1)}
#jgl-modal li .i{font-size:24px;width:30px;text-align:center}
#jgl-modal li small{display:block;color:#aaa6bd}
#jgl-modal .x{float:right;background:none;border:0;color:#fff;font-size:22px;cursor:pointer}
#jgl-confetti{position:fixed;inset:0;z-index:99985;pointer-events:none}
html.jgl-party body{animation:jglHue 2s linear infinite}
@keyframes jglHue{to{filter:hue-rotate(360deg)}}
@media(max-width:600px){#jgl-pill{height:32px;padding:0 9px;font-size:12px;gap:7px}}
`;
  var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);

  // ---------- toasts + confetti ----------
  var box;
  function toast(icon, title, sub, cls) {
    if (!box) { box = doc.createElement('div'); box.id = 'jgl-toasts'; doc.body.appendChild(box); }
    var t = doc.createElement('div'); t.className = 'jgl-toast ' + (cls || '');
    t.innerHTML = '<span class="i">' + icon + '</span><div>' + title + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
    box.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, isPlay ? 2600 : 3800);
  }
  function confetti(n) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    var c = doc.createElement('canvas'); c.id = 'jgl-confetti'; doc.body.appendChild(c);
    var x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, P = [], cols = ['#ffd25a', '#ff5c8a', '#7c5cff', '#43e97b', '#38c8ff', '#fff'];
    for (var i = 0; i < (n || 140); i++) P.push({ x: W / 2 + (Math.random() - .5) * 120, y: H * .35, vx: (Math.random() - .5) * 16, vy: -Math.random() * 14 - 4, s: Math.random() * 7 + 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length] });
    var t0 = performance.now();
    (function f(t) {
      x.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += .42; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      if (t - t0 < 3200) requestAnimationFrame(f); else c.remove();
    })(t0);
  }

  // ---------- coins + achievements ----------
  var ACH = [
    ['first', '🎮', 'First Launch', 'Play your first game'],
    ['five', '🧭', 'Explorer', 'Play 5 different games'],
    ['ten', '🗺️', 'Globetrotter', 'Play 10 different games'],
    ['twenty', '👑', 'Completionist', 'Play 20 different games'],
    ['grind', '⚡', 'No Life', 'Launch 50 games'],
    ['streak3', '🔥', 'On Fire', 'Play 3 days in a row'],
    ['streak7', '☄️', 'Unstoppable', 'Play 7 days in a row'],
    ['owl', '🦉', 'Night Owl', 'Play a game after 10pm'],
    ['early', '🌅', 'Early Bird', 'Play a game before 8am'],
    ['doom', '☢️', 'Survived Doomsday', 'Play a game on 10 December 2026'],
    ['rich', '💰', 'Loaded', 'Hold 500 Johnny Coins'],
    ['konami', '🕹️', '↑↑↓↓←→←→BA', 'Find the secret code'],
    ['logo', '👀', 'Curious', 'Find out what the logo does']
  ];
  function award(id) {
    if (S.ach[id]) return;
    var a = ACH.filter(function (x) { return x[0] === id; })[0]; if (!a) return;
    S.ach[id] = Date.now(); S.coins += 100; save();
    setTimeout(function () { toast(a[1], 'Achievement unlocked: ' + a[2], a[3] + ' · +100 🪙', 'ach'); confetti(); }, 400);
    pill();
  }
  function coins(n, why) {
    S.coins += n; save(); pill();
    toast('🪙', '+' + n + ' Johnny Coins', why);
    if (S.coins >= 500) award('rich');
  }
  var pillEl;
  function pill() {
    if (!pillEl) return;
    pillEl.innerHTML = '<span>🔥 ' + (S.last === today() || S.last === yesterday() ? S.streak : 0) + '</span><span class="c">🪙 ' + S.coins.toLocaleString() + '</span>';
    pillEl.classList.remove('bump'); void pillEl.offsetWidth; pillEl.classList.add('bump');
  }

  function recordLaunch(game) {
    var key = 'jgl_launched_' + game;
    try { if (sessionStorage.getItem(key) && Date.now() - Number(sessionStorage.getItem(key)) < 60000) return; sessionStorage.setItem(key, String(Date.now())); } catch (e) {}
    var t = today(), first = !S.days[t];
    if (first) {
      S.streak = S.last === yesterday() ? S.streak + 1 : S.last === t ? S.streak : 1;
      S.last = t; S.days[t] = 1;
    }
    var isNew = !S.played[game];
    S.played[game] = (S.played[game] || 0) + 1; S.launches++; save();
    var n = Object.keys(S.played).length, h = new Date().getHours();
    if (first) coins(50 + Math.min(S.streak, 10) * 10, S.streak > 1 ? '🔥 ' + S.streak + '-day streak bonus!' : 'First game of the day');
    else coins(isNew ? 25 : 10, isNew ? 'New game discovered: ' + game : 'Played ' + game);
    award('first');
    if (n >= 5) award('five'); if (n >= 10) award('ten'); if (n >= 20) award('twenty');
    if (S.launches >= 50) award('grind');
    if (S.streak >= 3) award('streak3'); if (S.streak >= 7) award('streak7');
    if (h >= 22) award('owl'); if (h < 8 && h >= 4) award('early');
    var d = new Date(); if (d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() === 10) award('doom');
  }

  function openModal() {
    var m = doc.getElementById('jgl-modal');
    if (!m) { m = doc.createElement('div'); m.id = 'jgl-modal'; doc.body.appendChild(m); m.addEventListener('click', function (e) { if (e.target === m || e.target.className === 'x') m.classList.remove('open'); }); }
    var got = Object.keys(S.ach).length, streak = (S.last === today() || S.last === yesterday()) ? S.streak : 0;
    m.innerHTML = '<div class="box"><button class="x" aria-label="Close">×</button><h2>Your Johnny Games</h2><p class="sub">Saved in this browser. Play daily to keep your streak alive.</p>' +
      '<div class="stats"><div><b>🪙 ' + S.coins.toLocaleString() + '</b>coins</div><div><b>🔥 ' + streak + '</b>day streak</div><div><b>' + Object.keys(S.played).length + '</b>games tried</div></div>' +
      '<p class="sub"><b>' + got + ' / ' + ACH.length + '</b> achievements</p><ul>' +
      ACH.map(function (a) { var on = S.ach[a[0]], secret = !on && (a[0] === 'konami' || a[0] === 'logo'); return '<li class="' + (on ? '' : 'locked') + '"><span class="i">' + (secret ? '❓' : a[1]) + '</span><div><b>' + (secret ? 'Secret' : a[2]) + '</b><small>' + (secret ? 'Keep exploring…' : a[3]) + '</small></div></li>'; }).join('') +
      '</ul></div>';
    m.classList.add('open');
  }

  // ---------- secrets ----------
  var seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'], pos = 0;
  addEventListener('keydown', function (e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    pos = k === seq[pos] ? pos + 1 : (k === seq[0] ? 1 : 0);
    if (pos === seq.length) {
      pos = 0; root.classList.add('jgl-party'); confetti(260);
      toast('🕹️', 'CHEAT CODE ACTIVATED', 'Party mode for 15 seconds');
      award('konami'); setTimeout(function () { root.classList.remove('jgl-party'); }, 15000);
    }
  });

  // ---------- real site-wide numbers ----------
  function loadStats() {
    fetch(API, { headers: { apikey: KEY }, cache: 'no-store', mode: 'cors' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.plays) return;
      var counts = {}, total = 0;
      Object.keys(d.plays).forEach(function (g) { counts[g] = Object.keys(d.plays[g] || {}).length; total += counts[g]; });
      var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3);
      var stat = doc.getElementById('jgl-stat');
      if (!stat) { var t = doc.getElementById('allTitle'); if (t) { stat = doc.createElement('span'); stat.id = 'jgl-stat'; t.insertAdjacentElement('afterend', stat); } }
      if (stat) stat.innerHTML = '<span class="dot"></span><b>' + total.toLocaleString() + '</b> games launched on Johnny Games';
      function badge() {
        doc.querySelectorAll('#grid .card').forEach(function (c) {
          var name = (c.querySelector('p') || {}).textContent || '';
          if (c.dataset.jglName === name) return; c.dataset.jglName = name;
          c.querySelectorAll('.jgl-hot,.jgl-plays').forEach(function (x) { x.remove(); });
          var i = top.indexOf(name);
          if (i >= 0) { var h = doc.createElement('span'); h.className = 'jgl-hot'; h.textContent = '🔥 #' + (i + 1) + ' TRENDING'; c.appendChild(h); }
          if (counts[name]) { var p = doc.createElement('span'); p.className = 'jgl-plays'; p.textContent = '▶ ' + counts[name].toLocaleString(); c.appendChild(p); }
        });
      }
      badge(); var g = doc.getElementById('grid');
      if (g && !g.dataset.jglObs) { g.dataset.jglObs = 1; new MutationObserver(function () { badge(); }).observe(g, { childList: true }); }
    }).catch(function () {});
  }

  function init() {
    if (isPlay) {
      var g = new URLSearchParams(location.search).get('g');
      if (g) setTimeout(function () { recordLaunch(g); }, 1500);
      return;
    }
    // coins/streak pill in the top rail
    var rail = doc.querySelector('.console-rail');
    if (rail) {
      pillEl = doc.createElement('button'); pillEl.id = 'jgl-pill'; pillEl.type = 'button'; pillEl.title = 'Your coins, streak and achievements';
      var link = rail.querySelector('.rail-link'); (link ? link.parentNode : rail).insertBefore(pillEl, link ? link.nextSibling : null);
      pillEl.onclick = openModal; pill(); pillEl.classList.remove('bump');
    }
    // greet returning players
    if (S.last && S.last !== today()) setTimeout(function () {
      if (S.last === yesterday()) toast('🔥', 'Your ' + S.streak + '-day streak is alive!', 'Play any game today to keep it going');
      else if (S.streak > 1) toast('💔', 'Your streak reset', 'Play today to start a new one');
    }, 1800);
    // the logo secret
    var clicks = 0, logo = doc.querySelector('.brand-mark');
    if (logo) logo.addEventListener('click', function (e) {
      e.preventDefault();
      if (++clicks >= 7) { clicks = 0; logo.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(720deg) scale(1.4)' }, { transform: 'rotate(1080deg)' }], { duration: 1200 }); confetti(80); award('logo'); }
    });
    loadStats(); setInterval(loadStats, 60000);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
