/* Johnny Games "alive" layer: real site-wide play counts + trending badges,
   daily streaks, Johnny Bucks, achievements with toasts and confetti, and
   a couple of secrets. Everything personal is saved in this browser only. */
(function () {
  'use strict';
  var API = 'https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/site-analytics';
  var KEY = 'sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV';
  var isChess = /chess\.html/i.test(location.pathname), isPlay = isChess || /play\.html/i.test(location.pathname);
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
#jgl-modal .tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}#jgl-modal .tabs button{min-width:max-content;padding:0 10px}#jgl-time .pt-total{margin:4px 0 12px;color:#cfcbe0}#jgl-time .pt-total b{font-size:22px;color:#fff;margin-right:4px}#jgl-time .pt-empty{color:#aaa6bd;margin:8px 0 12px}#jgl-time ul.pt{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:6px}#jgl-time .pt li{position:relative;border-radius:10px;background:#ffffff0a;overflow:hidden}#jgl-time .pt i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffd25a33,#ffd25a14);pointer-events:none}#jgl-time .pt a{position:relative;z-index:1;display:flex;width:100%;box-sizing:border-box;justify-content:space-between;gap:10px;padding:10px 12px;color:#fff;text-decoration:none;font-weight:650}#jgl-time .pt .t{color:#ffd25a;white-space:nowrap}
#jgl-modal .tabs button{flex:1;height:38px;border-radius:10px;border:1px solid #ffffff22;background:#ffffff08;color:#cfcbe0;font:700 13px Inter,system-ui,sans-serif;cursor:pointer}
#jgl-modal .tabs button.on{background:#ffffff1c;color:#fff;border-color:#ffd25a88}
#jgl-modal .shop{display:grid;gap:9px}
#jgl-modal .item{display:flex;align-items:center;gap:12px;padding:10px;border-radius:13px;background:#ffffff08;border:1px solid #ffffff14}
#jgl-modal .item.event{margin:0 0 9px;border-color:#ff3b2b66;background:#ff2a1a12}
#jgl-modal .item.on{border-color:#43e97b88;background:#43e97b10}
#jgl-modal .sw{flex:none;width:58px;height:58px;border-radius:11px;border:1px solid #ffffff30}
#jgl-modal .tx{flex:1;min-width:0}
#jgl-modal .tx small{display:block;color:#aaa6bd;font-size:12px}#jgl-modal .tx small.gift{margin-top:3px;color:#9fd7ff}#jgl-modal .tx small.gift b{display:inline;font-size:inherit}
#jgl-modal .acts{display:flex;flex-direction:column;gap:5px;flex:none}
#jgl-modal .acts button{min-width:86px;height:32px;border-radius:9px;border:1px solid #ffffff30;background:#ffffff14;color:#fff;font:750 12px Inter,system-ui,sans-serif;cursor:pointer}
#jgl-modal .acts .buy{background:linear-gradient(135deg,#ffd25a,#ff9f1a);color:#2a1a00;border-color:#ffd25a}
#jgl-modal .acts .buy.poor{opacity:.55}
#jgl-modal .acts .eq{background:#43e97b22;border-color:#43e97b88;color:#9ff5bd;cursor:default}
#jgl-modal .adm{display:grid;gap:10px}
#jgl-modal .adm section{padding:12px;border-radius:13px;background:#ffffff08;border:1px solid #ffffff14}
#jgl-modal .adm h3{margin:0 0 8px;font-size:14px}
#jgl-modal .adm .row{display:flex;gap:6px;flex-wrap:wrap}
#jgl-modal .adm input{flex:1;min-width:90px;height:36px;padding:0 10px;border-radius:9px;border:1px solid #ffffff30;background:#0008;color:#fff;font:600 13px Inter,system-ui,sans-serif}
#jgl-modal .adm button{height:36px;padding:0 14px;border-radius:9px;border:1px solid #ffd25a;background:linear-gradient(135deg,#ffd25a,#ff9f1a);color:#2a1a00;font:800 12px Inter,system-ui,sans-serif;cursor:pointer}
#jgl-modal .adm button.off{background:#ffffff14;border-color:#ffffff30;color:#fff}
#jgl-modal .adm small{display:block;color:#aaa6bd;margin-top:6px}
#jgl-modal .pid{display:inline-block;padding:2px 8px;border-radius:7px;background:#ffffff14;font:800 12px ui-monospace,monospace;letter-spacing:1px;color:#ffd25a}
#jgl-modal .acts .pv{height:26px;background:none;border-color:#ffffff22;color:#cfcbe0;font-size:11px}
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

  // ---------- Johnny Bucks symbol (a golden ticket, like the old Tix) ----------
  if (!doc.getElementById('jg-bucks-sprite')) {
    var spr = doc.createElement('div'); spr.id = 'jg-bucks-sprite'; spr.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    spr.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="jgbG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset=".5" stop-color="#ffc928"/><stop offset="1" stop-color="#e8900a"/></linearGradient></defs>' +
      '<symbol id="jg-bucks" viewBox="0.4 3.9 23.2 16.2"><path d="M3.2 4.5h17.6a2 2 0 0 1 2 2v3.3a2.2 2.2 0 0 0 0 4.4v3.3a2 2 0 0 1-2 2H3.2a2 2 0 0 1-2-2v-3.3a2.2 2.2 0 0 0 0-4.4V6.5a2 2 0 0 1 2-2z" fill="url(#jgbG)" stroke="#9a5600" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<rect x="4.6" y="6.9" width="14.8" height="10.2" rx="1.2" fill="none" stroke="#b86c00" stroke-width=".7" stroke-dasharray="1.1 .9" opacity=".75"/>' +
      '<path d="M14.2 8.6v4.6a2.6 2.6 0 0 1-5.2.4" fill="none" stroke="#6b3a00" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M11.6 8.6h4.6" stroke="#6b3a00" stroke-width="2.3" stroke-linecap="round"/>' +
      '<path d="M3.6 5.6h16.8" stroke="#fff8d0" stroke-width=".8" stroke-linecap="round" opacity=".9"/></symbol></svg>';
    (doc.body || doc.documentElement).appendChild(spr);
    var jbst = doc.createElement('style'); jbst.textContent = '.jbx{display:inline-block;width:1.43em;height:1em;vertical-align:-.14em;flex:none}'; doc.head.appendChild(jbst);
  }
  var JB = '<svg class="jbx" role="img" aria-label="Johnny Bucks"><use href="#jg-bucks"/></svg>';
  window.JGL = { adminGrant: function (g) { return adminGrant(g); }, themes: function () { return THEMES.map(function (t) { return { id: t[0], name: t[1] }; }); }, toast: toast, confetti: confetti, JB: JB, state: S, save: function () { save(); pill(); },
    spend: function (n) { if (S.coins < n) return false; S.coins -= n; save(); pill(); return true; }, earn: function (n, why) { coins(n, why); }, openShop: function (t) { openModal(t || 'shop'); }, award: function (id) { award(id); }, counts: function () { return lastCounts; }, theme: function () { var c = (root.className.match(/\bjgt-([a-z0-9]+)/) || [])[1]; return c || 'classic'; } };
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
    ['xmas', '🎄', 'Merry Johnny-mas', 'Open all 12 doors of the 12 Days of Johnny'],
    ['rich', '💰', 'Loaded', 'Hold 500 Johnny Bucks'],
    ['konami', '🕹️', '↑↑↓↓←→←→BA', 'Find the secret code'],
    ['logo', '👀', 'Curious', 'Find out what the logo does']
  ];
  function award(id) {
    if (S.ach[id]) return;
    var a = ACH.filter(function (x) { return x[0] === id; })[0]; if (!a) return;
    S.ach[id] = Date.now(); S.coins += 100; save();
    setTimeout(function () { toast(a[1], 'Achievement unlocked: ' + a[2], a[3] + ' · +100 ' + JB, 'ach'); confetti(); }, 400);
    pill();
  }
  function coins(n, why) {
    S.coins += n; save(); pill();
    toast(JB, '+' + n + ' Johnny Bucks', why);
    if (S.coins >= 500) award('rich');
  }
  var pillEl;
  function pill() {
    if (!pillEl) return;
    pillEl.innerHTML = '<span>🔥 ' + (S.last === today() || S.last === yesterday() ? S.streak : 0) + '</span><span class="c">' + JB + ' ' + S.coins.toLocaleString() + '</span><span>🛒</span>';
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

  // when admin turns on or off (e.g. koray signs in), refresh the open panel so the Admin tab appears or goes
  doc.addEventListener('jg-admin', function () { var m = doc.getElementById('jgl-modal'); if (m && m.classList.contains('open') && m.__tab) openModal(isAdmin() || m.__tab !== 'admin' ? m.__tab : 'shop'); });
  function openModal(tab) {
    tab = tab || 'shop';
    var m = doc.getElementById('jgl-modal');
    if (!m) {
      m = doc.createElement('div'); m.id = 'jgl-modal'; doc.body.appendChild(m);
      m.addEventListener('click', function (e) {
        if (e.target === m || e.target.className === 'x') return m.classList.remove('open');
        var b = e.target.closest('[data-tab],[data-act]'); if (!b) return;
        if (b.dataset.tab === 'xmas') { m.classList.remove('open'); if (window.JGXmas) JGXmas.open(); return; }
        if (b.dataset.tab === 'avatar') { m.classList.remove('open'); if (window.JGAvatar) JGAvatar.open(); return; }
        if (b.dataset.tab) openModal(b.dataset.tab); else shopAction(b.dataset.id, b.dataset.act);
      });
    }
    var got = Object.keys(S.ach).length, streak = (S.last === today() || S.last === yesterday()) ? S.streak : 0, eq = equipped();
    var html = '<div class="box"><button class="x" aria-label="Close">×</button><h2>Your Johnny Games</h2>' +
      '<div class="stats"><div><b>' + JB + ' ' + S.coins.toLocaleString() + '</b>Johnny Bucks</div><div><b>🔥 ' + streak + '</b>day streak</div><div><b>' + got + '/' + ACH.length + '</b>achievements</div></div>' +
      '<div class="tabs"><button data-tab="shop" class="' + (tab === 'shop' ? 'on' : '') + '">🛒 Theme shop</button><button data-tab="ach" class="' + (tab === 'ach' ? 'on' : '') + '">🏆 Achievements</button><button data-tab="time" class="' + (tab === 'time' ? 'on' : '') + '">⏱ Playtime</button>' + (window.JGRewards ? '<button data-tab="rewards" class="' + (tab === 'rewards' ? 'on' : '') + '">🎯 Rewards</button>' : '') + '<button data-tab="avatar">🧍 Avatar</button>' + (window.JGXmas && JGXmas.calendar() ? '<button data-tab="xmas">🎁 12 Days</button>' : '') +
      (isAdmin() ? '<button data-tab="admin" class="' + (tab === 'admin' ? 'on' : '') + '">🛡️ Admin</button>' : '') + '</div>';
    if (tab === 'shop') {
      var evOff = false; try { evOff = localStorage.getItem('jg_event_off') === '1'; } catch (e) {}
      if (Date.now() < Date.UTC(2026, 11, 11, 0, 0, 0) || eventOn()) {
        html += '<div class="item event"><div class="sw" style="background:radial-gradient(circle,#ff2a1a,#2a0000)"></div><div class="tx"><b>☢️ Doomsday event theme</b><small>' +
          (eventOn() ? 'On right now. Turn it off to use your own theme.' : 'Switched off for you.') + '</small></div><div class="acts">' +
          (eventOn() ? '<button data-act="eventoff" data-id="x">Turn off</button>' : '<button data-act="eventon" data-id="x">Turn on</button>') + '</div></div>';
      }
      if (window.JGXmas && JGXmas.event()) {
        html += '<div class="item event" style="border-color:#ffd84d66;background:#ff3b4b14"><div class="sw" style="background:radial-gradient(circle at 50% 30%,#fff 0 6%,transparent 7%),linear-gradient(135deg,#d8283a,#1f9a4c)"></div><div class="tx"><b>🎄 Christmas event theme</b><small>' +
          (JGXmas.isOff() ? 'Switched off for you.' : 'Snow and fairy lights until 6 January. Bought themes keep their look and just get the snow.') + '</small></div><div class="acts">' +
          '<button data-act="xmastoggle" data-id="x">' + (JGXmas.isOff() ? 'Turn on' : 'Turn off') + '</button><button class="pv" data-act="xmasopen" data-id="x">🎁 12 Days</button></div></div>';
      }
      html += (eventOn() ? '<p class="sub">☢️ Doomsday is overriding all themes right now. Anything you buy will show once it ends.</p>' : '<p class="sub">Earn coins by playing. Themes are saved in this browser.</p>') +
        '<p class="sub" style="margin-top:-8px">Your player ID: <span class="pid">' + playerId() + '</span></p>' +
        '<div class="shop">' + THEMES.map(function (t) {
          var own = S.owned[t[0]] || t[0] === 'xmas', on = eq === t[0], btn, gi = window.JGAvatar && JGAvatar.rewardFor ? JGAvatar.rewardFor(t[0]) : null;
          if (on) btn = '<button class="eq" disabled>✓ Equipped</button>';
          else if (own || (t[0] === 'surv' && S.survivor)) btn = '<button data-act="equip" data-id="' + t[0] + '">Equip</button>';
          else if (t[0] === 'surv') btn = '<button class="buy poor" data-act="buy" data-id="surv">🔒 Survivors</button>';
          else btn = '<button class="buy' + (S.coins < t[2] ? ' poor' : '') + '" data-act="buy" data-id="' + t[0] + '">' + JB + ' ' + t[2] + '</button>';
          return '<div class="item' + (on ? ' on' : '') + '"><div class="sw" style="background:' + t[4] + '"></div><div class="tx"><b>' + t[1] + '</b><small>' + t[3] + '</small>' + (gi ? '<small class="gift">🎁 ' + (own || (t[0] === 'surv' && S.survivor) ? 'Unlocked' : 'Free') + ' avatar item: <b>' + gi.name + '</b></small>' : '') + '</div><div class="acts">' + btn +
            (on || t[0] === 'classic' ? '' : '<button class="pv" data-act="preview" data-id="' + t[0] + '">Preview</button>') + '</div></div>';
        }).join('') + '</div>';
    } else if (tab === 'time') {
      html += '<div id="jgl-time"><p class="pt-empty">Loading your playtime…</p></div>';
      setTimeout(fillPlaytime, 0);
    } else if (tab === 'rewards' && window.JGRewards) {
      html += JGRewards.html();
    } else if (tab === 'admin' && isAdmin()) {
      var tev = !!CFG.themesEvents;
      html += '<div class="adm">' +
        (window.JG_ADMIN_ACCOUNT ? '<p class="sub">🛡️ Signed in as <b>' + String(window.JG_ADMIN_ACCOUNT).replace(/[&<>"']/g, '') + '</b>, a permanent admin.</p>' : '') +
        '<section><h3>👥 Players</h3><div class="row"><button data-act="admplayers" data-id="x">Open the Players panel</button></div><small>See every account with its playtime, Johnny Bucks, streak, friends and reports, and ban or unban players.</small></section>' +
        '<section><h3>🚩 Reports</h3><div class="row"><button data-act="admreports" data-id="x">View reports</button></div><small>Every report players have sent about each other, with the message that was reported. Mark them as dealt with when you\'re done.</small></section>' +
        '<section><h3>📢 Announcements</h3><div class="row"><button data-act="admannounce" data-id="x">Send an announcement</button></div><small>A pop-up every signed-in player sees once, the next time they open Johnny Games.</small></section>' +
        (window.JGAdsManager ? '<section><h3>📣 Ads</h3><div class="row"><button data-act="admads" data-id="x">Manage ads</button></div><small>Change or turn off the banner and popup ads on the home page.</small></section>' : '') +
        '<section><h3>' + JB + ' Give myself Johnny Bucks</h3><div class="row"><input id="jga-self" type="number" min="1" max="100000" value="1000"><button data-act="admself" data-id="x">Add to me</button></div></section>' +
        '<section><h3>🎁 Give coins to players</h3><div class="row"><input id="jga-to" placeholder="Player ID or ALL" maxlength="8" style="text-transform:uppercase"><input id="jga-amt" type="number" min="1" max="100000" value="500"></div>' +
        '<div class="row" style="margin-top:6px"><input id="jga-note" placeholder="Message (optional)" maxlength="60"><button data-act="admgive" data-id="x">Send gift</button></div>' +
        '<small>Players see their ID in the theme shop. Gifts arrive within a minute while they have Johnny Games open (or next time they visit, up to 7 days). ALL only goes to players who already have an account when you send it. To give a theme, open the Players panel and pick a player.</small></section>' +
        '<section><h3>☢️ Doomsday on this device</h3><div class="row">' + (function () { var off = false; try { off = localStorage.getItem('jg_event_off') === '1'; } catch (e) {} return off ? '<button data-act="eventon" data-id="x" class="off">OFF here: turn Doomsday back on</button>' : '<button data-act="eventoff" data-id="x">ON here: turn Doomsday off</button>'; })() + '</div>' +
        '<small>Only changes this browser. Everyone else still gets the Doomsday theme and clock.</small></section>' +
        '<section><h3>🎨 Shop themes during events</h3><div class="row"><button data-act="admevents" data-id="x" class="' + (tev ? '' : 'off') + '">' + (tev ? '✓ ON: players\' own themes beat the event' : 'OFF: the event theme takes over') + '</button></div>' +
        '<small>When ON, anyone who has equipped a shop theme keeps it during Doomsday and other events. Players on the classic look still get the event.</small></section>' +
        '<small id="jga-msg"></small></div>';
    } else {
      html += '<ul>' + ACH.map(function (a) { var on = S.ach[a[0]], secret = !on && (a[0] === 'konami' || a[0] === 'logo'); return '<li class="' + (on ? '' : 'locked') + '"><span class="i">' + (secret ? '❓' : a[1]) + '</span><div><b>' + (secret ? 'Secret' : a[2]) + '</b><small>' + (secret ? 'Keep exploring…' : a[3] + ' · +100 ' + JB) + '</small></div></li>'; }).join('') + '</ul>';
    }
    m.innerHTML = html + '</div>';
    m.__tab = tab; m.classList.add('open');
  }

  // ---------- theme shop ----------
  // Real James Webb Space Telescope photos (NASA, ESA, CSA, STScI; public domain). Hosted in images/ on
  // Johnny Games itself, because school filters block Wikimedia.
  var GAL = ['cliffs', 'pillars', 'quintet'].map(function (n) { return 'images/galaxy-' + n + '.jpg'; });
  var THEMES = [
    ['classic', 'Johnny Classic', 0, 'The original purple arcade look.', 'linear-gradient(135deg,#a18aff,#4430a2)'],
    ['xmas', 'Johnny Christmas', 0, 'Falling snow, twinkling fairy lights and candy-cane red. A Christmas present for everyone: yours to keep all year.', 'radial-gradient(circle at 30% 30%,#fff 0 4%,transparent 5%),radial-gradient(circle at 70% 60%,#fff 0 3%,transparent 4%),linear-gradient(135deg,#d8283a,#7a0d18 55%,#1f7a3a)'],
    ['galaxy', 'Galaxy', 300, 'Real James Webb telescope photos, a new one each day, slowly drifting.', 'url(images/galaxy-cliffs-sm.jpg) center/cover,#04020d'],
    ['retro', 'Retro Bowl', 400, 'Pixel font, turf stripes and scoreboard navy.', 'repeating-linear-gradient(90deg,#3d9140 0 20px,#368638 20px 40px)'],
    ['ps4', 'PS4', 500, 'Deep blue waves and clean, thin console UI.', 'linear-gradient(180deg,#001a5c,#0a5ad6)'],
    ['x360', 'Xbox 360', 500, 'Glossy silver blades with a green glow.', 'radial-gradient(circle at 75% 25%,#7ee02e,transparent 40%),linear-gradient(180deg,#f4f5f6,#b9bec3)'],
    ['rbx16', 'Roblox 2016', 600, 'The 2016 Roblox site: blue top bar and classic game tiles with Playing counts and vote bars.', 'linear-gradient(180deg,#0074bd 0 26%,#e3e3e3 26%),#e3e3e3'],
    ['rbxx', 'Roblox Xbox', 600, 'The Roblox Xbox One app: slate-blue wall with glowing light bars, big blue tabs and picture-only game tiles.', 'linear-gradient(90deg,transparent 55%,#7cc3ff 57%,transparent 59%),linear-gradient(160deg,#243444,#121b24)'],
    ['aero', 'Frutiger Aero', 500, 'Glossy glass, aqua buttons, bubbles, blue sky and green hills. Pure 2008.', 'radial-gradient(circle at 30% 30%,#fff 0 6%,transparent 7%),radial-gradient(ellipse at 50% 120%,#5cc93a 0 40%,transparent 41%),linear-gradient(180deg,#2aa4f4,#c8ecff)'],
    ['backrooms', 'The Backrooms', 700, 'Mono-yellow wallpaper, buzzing fluorescent lights and a few things that are not quite right. Level 0.', 'repeating-linear-gradient(90deg,#c9b458 0 6px,#bba64c 6px 12px),#c9b458'],
    ['vice', 'Vice City', 800, 'A GTA VI-style pause menu home screen over a Vice City sunset, and your messages become Snapmatic.', 'url(images/vice-city-thumb.webp) center/cover,#c98bc0'],
    ['surv', 'Doomsday Survivor', 0, 'Wasteland sky, falling ash and hazard stripes. Only for players who were here on Doomsday.', 'linear-gradient(180deg,#2a1d12,#7a3b12 80%),#2a1d12']
  ];
  S.owned = S.owned || { classic: 1 }; S.claimed = S.claimed || {};
  function eventOn() { return root.classList.contains('jg-doomtheme') || root.classList.contains('jg-horror'); }
  function equipped() { try { return localStorage.getItem('jg_shop_theme') || 'classic'; } catch (e) { return 'classic'; } }
  function applyTheme(id) {
    THEMES.forEach(function (t) { root.classList.remove('jgt-' + t[0]); });
    if (id && id !== 'classic' && !eventOn()) { root.classList.add('jgt-' + id); doc.body && doc.body.classList.remove('jg-light'); }
    var kick = doc.querySelector('.hero-kicker');
    if (kick) { if (!kick.dataset.jgOrig) kick.dataset.jgOrig = kick.textContent; kick.textContent = id === 'surv' && root.classList.contains('jgt-surv') ? '☢ SURVIVOR · DOOMSDAY 10.12.2026 ☢' : id === 'vice' && root.classList.contains('jgt-vice') ? 'WELCOME TO VICE CITY' : kick.dataset.jgOrig; }
    var oldFx = doc.getElementById('jgbr-fx'); if (oldFx && !root.classList.contains('jgt-backrooms')) oldFx.remove();
    if (root.classList.contains('jgt-backrooms') && !doc.getElementById('jgbr-fx') && doc.body) {
      var fx = doc.createElement('div'); fx.id = 'jgbr-fx'; fx.setAttribute('aria-hidden', 'true');
      fx.innerHTML = '<svg width="0" height="0" style="position:absolute"><filter id="jgbr-warp"><feTurbulence type="fractalNoise" baseFrequency="0.011 0.03" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>' +
        '<filter id="jgbr-smear"><feTurbulence type="fractalNoise" baseFrequency="0.002 0.09" numOctaves="1" seed="3"/><feDisplacementMap in="SourceGraphic" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter></svg>' +
        '<span class="rec">● REC</span><span class="cam">CAM 03 &nbsp;LEVEL 0</span><span class="ts">' + new Date().toLocaleDateString('en-GB') + ' &nbsp;03:33:07</span>';
      doc.body.appendChild(fx);
    }
    shell();
    if (window.JGXmas) JGXmas.refresh();
    try { doc.dispatchEvent(new CustomEvent('jg-theme', { detail: id })); } catch (e) {}
    if (id === 'galaxy') galaxyBg();
  }
  // Today's photo; if it won't load, fall back to the previous day's, then the day before, and so on.
  var galDay = -1;
  function galaxyBg() {
    var day = Math.floor(Date.now() / 864e5);
    if (galDay === day) return; galDay = day;
    var lastGood = ''; try { lastGood = localStorage.getItem('jg_gal_last') || ''; } catch (e) {}
    if (GAL.indexOf(lastGood) < 0) lastGood = ''; // ignore old saved Wikimedia links
    if (lastGood) root.style.setProperty('--jgt-gal', 'url("' + lastGood + '")'); // show something right away
    (function tryDay(back) {
      if (back >= GAL.length) return; // none loaded: keep the last good one / the CSS default
      var url = GAL[(day - back) % GAL.length], img = new Image();
      img.onload = function () {
        root.style.setProperty('--jgt-gal', 'url("' + url + '")');
        try { localStorage.setItem('jg_gal_last', url); } catch (e) {}
      };
      img.onerror = function () { tryDay(back + 1); };
      img.src = url;
    })(0);
  }
  var previewT = 0;
  function shopAction(id, act) {
    if (act === 'ptacct') { var mm = doc.getElementById('jgl-modal'); if (mm) mm.classList.remove('open'); JGAccount.open(); return; }
    if (act === 'eventoff' || act === 'eventon') {
      try {
        if (act === 'eventoff') localStorage.setItem('jg_event_off', '1'); else localStorage.removeItem('jg_event_off');
        sessionStorage.removeItem('jg_doompreview'); sessionStorage.removeItem('jgh_intro');
      } catch (e) {}
      var u = new URL(location.href); u.searchParams.delete('doompreview'); location.replace(u.toString());
      return;
    }
    if (act === 'xmastoggle') { if (window.JGXmas) JGXmas.toggle(); return openModal('shop'); }
    if (act === 'xmasopen') { if (window.JGXmas) JGXmas.open(); return; }
    if (act.indexOf('adm') === 0) return adminAction(act);
    var t = THEMES.filter(function (x) { return x[0] === id; })[0]; if (!t) return;
    if (id === 'surv' && !S.survivor && (act === 'buy' || act === 'equip')) { toast('☢️', 'Survivors only', 'This theme is for players who were on Johnny Games on Doomsday'); return; }
    if (act === 'buy') {
      if (S.coins < t[2]) { toast(JB, 'Not enough Johnny Bucks', 'You need ' + (t[2] - S.coins) + ' more. Play games to earn them!'); return; }
      var gift = window.JGAvatar && JGAvatar.rewardFor ? JGAvatar.rewardFor(id) : null;
      S.coins -= t[2]; S.owned[id] = 1; save(); pill(); confetti(); toast('🛍️', 'Unlocked: ' + t[1], gift ? '🎁 Free avatar item: ' + gift.name + '!' : 'Equipped and ready'); act = 'equip';
    }
    if (act === 'equip') {
      clearTimeout(previewT);
      try { localStorage.setItem('jg_shop_theme', id); if (id !== 'classic') localStorage.setItem('jg_theme', 'dark'); } catch (e) {}
      applyTheme(id);
      if (eventOn() && id !== 'classic') toast('☢️', t[1] + ' equipped', 'It will show once the Doomsday event is over');
    }
    if (act === 'preview') {
      if (eventOn()) { toast('☢️', 'Previews are off during Doomsday', 'Come back once the event is over'); return; }
      clearTimeout(previewT); applyTheme(id);
      doc.getElementById('jgl-modal').classList.remove('open');
      toast('👀', 'Previewing ' + t[1], 'Back to your theme in 8 seconds');
      previewT = setTimeout(function () { applyTheme(equipped()); }, 8000);
      return;
    }
    openModal('shop');
  }

  // ---------- admin tools + site config (stored with the ad settings on the Johnny Games proxy) ----------
  var ADS = 'https://johnny-games-proxy.onrender.com/api/ads', CFG = {};
  try { CFG.themesEvents = localStorage.getItem('jg_cfg_themes_events') === '1'; } catch (e) {}
  function isAdmin() { return !!window.JG_ADMIN_PASSWORD; }
  function playerId() {
    var v = '';
    try {
      v = localStorage.getItem('jg_analytics_visitor') || localStorage.getItem('jg_player_id') || '';
      if (!v) { v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('jg_player_id', v); }
    } catch (e) { v = 'guest0'; }
    return v.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase();
  }
  function adminSave(change) {
    var pw = window.JG_ADMIN_PASSWORD;
    if (!pw) return Promise.reject(new Error('Use Admin login in Settings first.'));
    return fetch(ADS, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('Could not reach the Johnny Games server.'); return r.json(); }).then(function (d) {
      d = d && typeof d === 'object' ? d : {}; d.jg = d.jg || {}; change(d.jg);
      return fetch(ADS, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pw }, body: JSON.stringify(d) });
    }).then(function (r) { if (!r.ok) throw new Error(r.status === 401 ? 'Admin session expired. Sign in again.' : 'The server rejected the save.'); });
  }
  // gifts older than a week are dropped; a theme given to one account is kept for 90 days so they get it next time they log in
  var KEEP = 7 * 864e5, KEEP_USER = 90 * 864e5;
  function prune(j) {
    var g = j.grants || {}, now = Date.now();
    Object.keys(g).forEach(function (k) { var x = g[k]; if (!x || x.t < now - (x.user ? KEEP_USER : KEEP)) delete g[k]; });
    j.grants = g;
  }
  function adminGrant(gr) {
    var gid = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return adminSave(function (j) { prune(j); gr.t = Date.now(); j.grants[gid] = gr; });
  }
  // this device's account: when it was made (0 = no account / not known yet) and its username
  function acct() { try { return JSON.parse(localStorage.getItem('jg_account') || 'null') || {}; } catch (e) { return {}; } }
  function joinedAt() { var a = acct(); return a.token && a.c ? +a.c : 0; }
  // ---------- your playtime (recorded by the accounts server while you play, so it follows you across devices) ----------
  function hm(s) { s = +s || 0; if (s < 60) return s ? '<1m' : '0m'; var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? h + 'h ' + m + 'm' : m + 'm'; }
  function fillPlaytime() {
    var box = doc.getElementById('jgl-time'); if (!box) return;
    var esc2 = function (x) { return String(x).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
    if (!window.JGAccount || !JGAccount.playtime || !acct().token) {
      box.innerHTML = '<p class="pt-empty">Make a free account (or log in) and Johnny Games will keep track of how long you play each game, on every device.</p>' + (window.JGAccount ? '<div class="row"><button data-act="ptacct" data-id="x">Sign up / log in</button></div>' : '');
      return;
    }
    JGAccount.playtime().then(function (d) {
      if (!doc.getElementById('jgl-time')) return;
      if (!d || d.error) { box.innerHTML = '<p class="pt-empty">' + esc2(d && d.error || 'Could not load your playtime right now.') + '</p>'; return; }
      var gs = d.games || [], top = gs.length ? gs[0].seconds : 1;
      box.innerHTML = '<div class="pt-total"><b>' + hm(d.total) + '</b> played in total across ' + gs.length + ' game' + (gs.length === 1 ? '' : 's') + '</div>' +
        (gs.length ? '<ul class="pt">' + gs.map(function (g) {
          return '<li><a href="play.html?g=' + encodeURIComponent(g.game) + '"><span class="n">' + esc2(g.game) + '</span><span class="t">' + hm(g.seconds) + '</span></a><i style="width:' + Math.max(3, Math.round(g.seconds / top * 100)) + '%"></i></li>';
        }).join('') + '</ul>' : '<p class="pt-empty">No playtime yet. Play any game while logged in and it shows up here.</p>') +
        '<small style="opacity:.65">Counted while a game is open and you\'re logged in. Updates every 30 seconds.</small>';
    }).catch(function () { var b = doc.getElementById('jgl-time'); if (b) b.innerHTML = '<p class="pt-empty">Could not reach the Johnny Games server.</p>'; });
  }
  function admMsg(t, bad) { var m = doc.getElementById('jga-msg'); if (m) { m.textContent = t; m.style.color = bad ? '#ff8a80' : '#9ff5bd'; } }
  function adminAction(act) {
    if (!isAdmin()) return toast('🛡️', 'Admin only', 'Use Admin login in Settings first');
    var val = function (id) { var e = doc.getElementById(id); return e ? e.value.trim() : ''; };
    if (act === 'admplayers' || act === 'admreports' || act === 'admannounce') {
      if (!window.JGAdminPanel) return admMsg('Open the Johnny Games home page to use this.', true);
      var mm = doc.getElementById('jgl-modal'); if (mm) mm.classList.remove('open');
      JGAdminPanel.open(act === 'admreports' ? 'reports' : act === 'admannounce' ? 'announce' : 'players'); return;
    }
    if (act === 'admads') { var m2 = doc.getElementById('jgl-modal'); if (m2) m2.classList.remove('open'); if (window.JGAdsManager) JGAdsManager.open(); return; }
    if (act === 'admself') {
      var n = Math.floor(+val('jga-self'));
      if (!(n > 0 && n <= 100000)) return admMsg('Enter an amount from 1 to 100,000.', true);
      coins(n, 'Admin bonus'); return openModal('admin');
    }
    if (act === 'admgive') {
      var to = val('jga-to').toUpperCase(), amt = Math.floor(+val('jga-amt')), note = val('jga-note').slice(0, 60);
      if (to !== 'ALL' && !/^[A-Z0-9]{6}$/.test(to)) return admMsg('Player IDs are 6 letters/numbers (or type ALL).', true);
      if (!(amt > 0 && amt <= 100000)) return admMsg('Enter an amount from 1 to 100,000.', true);
      admMsg('Sending…');
      var gid = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      adminSave(function (j) {
        prune(j); j.grants[gid] = { to: to, amount: amt, note: note, t: Date.now() };
      }).then(function () {
        if (to === playerId() || (to === 'ALL' && joinedAt())) S.claimed[gid] = 1, coins(amt, 'Admin gift' + (note ? ': ' + note : ''));
        admMsg('🎁 Sent ' + amt.toLocaleString() + ' coins to ' + (to === 'ALL' ? 'everyone' : to) + '.');
      }).catch(function (e) { admMsg(e.message, true); });
      return;
    }
    if (act === 'admevents') {
      var next = !CFG.themesEvents; admMsg('Saving…');
      adminSave(function (j) { j.themesEvents = next; }).then(function () {
        setCfgFlag(next); admMsg(next ? 'Shop themes now beat event themes for everyone.' : 'Event themes take over again.');
        setTimeout(function () { openModal('admin'); }, 900);
      }).catch(function (e) { admMsg(e.message, true); });
    }
  }
  function setCfgFlag(on) {
    var before = !!CFG.themesEvents; CFG.themesEvents = !!on;
    try { localStorage.setItem('jg_cfg_themes_events', on ? '1' : '0'); } catch (e) {}
    // Reload only when it changes what this visitor sees right now.
    if (before !== !!on && !isPlay && equipped() !== 'classic' && (on ? eventOn() : Date.now() < Date.UTC(2026, 11, 11))) {
      toast('🎨', on ? 'Your theme is back' : 'The event is taking over', 'Refreshing…');
      setTimeout(function () { location.reload(); }, 1600);
    }
  }
  function loadCfg() {
    fetch(ADS, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return; var j = d.jg || {};
      setCfgFlag(!!j.themesEvents);
      var g = j.grants || {}, me = playerId(), now = Date.now(), joined = joinedAt(), a = acct(), user = a.token && a.u ? String(a.u).toLowerCase() : '';
      Object.keys(g).sort().forEach(function (k) {
        var x = g[k]; if (!x || S.claimed[k]) return;
        if (x.user) {
          // a theme given to one account from the Players panel
          if (!user || String(x.user).toLowerCase() !== user || x.t < now - KEEP_USER) return;
          S.claimed[k] = 1;
          var th = THEMES.filter(function (t) { return t[0] === x.theme; })[0];
          if (th && !S.owned[th[0]]) { S.owned[th[0]] = 1; save(); toast('🎨', 'New theme: ' + th[1], '🎁 A gift from the admin' + (x.note ? ': ' + String(x.note).replace(/[<>&]/g, '') : '') + '. Equip it in the theme shop!'); confetti(); }
          else save();
          return;
        }
        if (x.t < now - KEEP) return;
        if (x.to === 'ALL') {
          // only players who already had an account when the gift was sent; wait (don't mark it) until this device knows when its account was made
          if (!joined) return;
          if (joined > x.t) { S.claimed[k] = 1; save(); return; }
        } else if (x.to !== me) return;
        var n = Math.min(100000, Math.max(0, Math.floor(+x.amount) || 0)); S.claimed[k] = 1; save();
        if (n) { coins(n, '🎁 Gift from the admin' + (x.note ? ': ' + String(x.note).replace(/[<>&]/g, '') : '')); confetti(); }
      });
    }).catch(function () {});
  }

  // ---------- console shells (shells.js builds each theme's own home screen and pages) ----------
  var lastCounts = {};
  function shell() { if (window.JGShell) JGShell.refresh(); }
  function watchGrid() {
    if (watchGrid.on) return; watchGrid.on = 1;
    var g = doc.getElementById('grid'); if (!g) return;
    new MutationObserver(function () { shell(); }).observe(g, { childList: true });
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
      var counts = {}, total = 0, favs = {};
      Object.keys(d.favorites || {}).forEach(function (g) { favs[g] = Object.keys(d.favorites[g] || {}).length; });
      Object.keys(d.plays).forEach(function (g) { counts[g] = Object.keys(d.plays[g] || {}).length; total += counts[g]; });
      lastCounts = counts; shell();
      var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3);
      var stat = doc.getElementById('jgl-stat');
      if (!stat) { var t = doc.getElementById('allTitle'); if (t) { stat = doc.createElement('span'); stat.id = 'jgl-stat'; t.insertAdjacentElement('afterend', stat); } }
      if (stat) stat.innerHTML = '<span class="dot"></span><b>' + total.toLocaleString() + '</b> games launched on Johnny Games';
      function badge() {
        doc.querySelectorAll('#grid .card').forEach(function (c) {
          var name = (c.querySelector('p') || {}).textContent || '';
          if (c.dataset.jglName === name) return; c.dataset.jglName = name;
          c.querySelectorAll('.jgl-hot,.jgl-plays,.jgr-meta').forEach(function (x) { x.remove(); });
          var i = top.indexOf(name);
          if (i >= 0) { var h = doc.createElement('span'); h.className = 'jgl-hot'; h.textContent = '🔥 #' + (i + 1) + ' TRENDING'; c.appendChild(h); }
          if (counts[name]) { var p = doc.createElement('span'); p.className = 'jgl-plays'; p.textContent = '▶ ' + counts[name].toLocaleString(); c.appendChild(p); }
          // Roblox-style tile info (only shown by the Roblox themes)
          var n = counts[name] || 0, f = favs[name] || 0, m = doc.createElement('div');
          m.className = 'jgr-meta';
          m.innerHTML = '<span class="jgr-play">' + (n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : n) + ' Playing</span>' +
            '<span class="jgr-vote"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21h4V9H2v12zm20-11a2 2 0 0 0-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.4-1.1L13.2 1 6.6 7.6C6.2 8 6 8.5 6 9v10a2 2 0 0 0 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7v-2z"/></svg><i style="--v:' + Math.round(55 + 45 * (f + 1) / (f + 4)) + '%"></i></span>';
          var a = c.querySelector('a'); (a || c).appendChild(m);
        });
      }
      badge(); var g = doc.getElementById('grid');
      if (g && !g.dataset.jglObs) { g.dataset.jglObs = 1; new MutationObserver(function () { badge(); }).observe(g, { childList: true }); }
    }).catch(function () {});
  }

  function init() {
    // Anyone on Johnny Games during Doomsday (10 Dec 2026, until the horror ends) survives it.
    var nowT = Date.now(), DOOM_DAY = Date.UTC(2026, 11, 10, 0, 0, 0), DOOM_OVER = Date.UTC(2026, 11, 11, 0, 0, 0), pvw = '';
    try { pvw = sessionStorage.getItem('jg_doompreview') || ''; } catch (e) {}
    if (!S.survivor && !pvw && nowT >= DOOM_DAY && nowT < DOOM_OVER) { S.survivor = nowT; save(); }
    if (S.survivor && nowT >= DOOM_OVER && !S.survivorToast && !isPlay) {
      S.survivorToast = 1; save();
      setTimeout(function () { confetti(220); toast('☢️', 'You survived Doomsday', 'The Doomsday Survivor theme is unlocked in the shop. Free.'); }, 2200);
    }
    if (!eventOn()) { applyTheme(equipped()); watchGrid(); }
    if (isPlay) {
      var g = isChess ? 'Johnny Chess' : new URLSearchParams(location.search).get('g');
      if (g) setTimeout(function () { recordLaunch(g); }, 1500);
      return;
    }
    // coins/streak pill in the top rail
    var rail = doc.querySelector('.console-rail');
    if (rail) {
      pillEl = doc.createElement('button'); pillEl.id = 'jgl-pill'; pillEl.type = 'button'; pillEl.title = 'Coins, theme shop and achievements';
      var link = rail.querySelector('.rail-link'); (link ? link.parentNode : rail).insertBefore(pillEl, link ? link.nextSibling : null);
      pillEl.onclick = function () { openModal('shop'); }; pill(); pillEl.classList.remove('bump');
    }
    // welcome gift so new players can start shopping sooner
    if (!S.welcomed) { S.welcomed = 1; setTimeout(function () { coins(100, 'Welcome gift — spend it in the theme shop!'); }, 1200); }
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
    loadCfg(); setInterval(loadCfg, 60000);
    doc.addEventListener('jg-account', function () { setTimeout(loadCfg, 1500); });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
