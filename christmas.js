/* Johnny Games Christmas 2026: a festive look (snow, fairy lights, Christmas colours)
   and the "12 Days of Johnny" advent calendar: one free gift a day, either a
   Christmas avatar item or Johnny Bucks.
   - The event look runs 11 Dec 2026 (straight after Doomsday) until the end of 6 Jan 2027.
     Everyone also gets a free "Johnny Christmas" shop theme they can keep using all year.
   - Door 1 opens 14 Dec, one more each day at midnight (Dublin), door 12 on Christmas Day.
   - Anyone can open a door on its own day. Missed doors build up for players whose account
     existed before that door opened; they can claim them any time until the end of Jan 2027.
   - Claims are saved with your coins, so they sync to your account and pay once.
   - Players can switch the event look off from the calendar or the theme shop.
   Preview any time: add ?xmaspreview=1 (or =5 to pretend it's day 5, =off to stop).
   In preview nothing is saved or paid out.
   To remove it after Christmas: delete this file and its <script> tag. */
(function () {
  'use strict';
  var START = Date.UTC(2026, 11, 11, 0, 0, 0);   // theme on (Dublin is on UTC in winter)
  var END = Date.UTC(2027, 0, 7, 0, 0, 0);       // event look off
  var CAL_END = Date.UTC(2027, 1, 1, 0, 0, 0);   // calendar gone: last chance to claim saved-up gifts
  var DAY1 = Date.UTC(2026, 11, 14, 0, 0, 0);    // door 1; door 12 = 25 Dec
  var DAY = 864e5;
  // each day gives avatar items, Johnny Bucks, or both
  var DAYS = [
    { items: ['t_santa'], icon: '🎅' },
    { jb: 150, icon: '💰' },
    { items: ['t_antlers'], icon: '🦌' },
    { items: ['s_jumper'], icon: '🧶' },
    { items: ['a_rudolph'], icon: '🔴' },
    { jb: 200, icon: '💰' },
    { items: ['a_candycane'], icon: '🍬' },
    { items: ['p_elf'], icon: '🧝' },
    { items: ['a_lights'], icon: '💡' },
    { jb: 300, icon: '💰' },
    { items: ['a_present'], icon: '🎁' },
    { items: ['s_santa', 'a_beard'], jb: 500, icon: '🎄' }
  ];
  var NAMES = { t_santa: 'Santa Hat', t_antlers: 'Reindeer Antlers', s_jumper: 'Christmas Jumper', a_rudolph: 'Rudolph Nose', a_candycane: 'Candy Cane', p_elf: 'Elf Stripes', a_lights: 'Fairy Light Scarf', a_present: 'Present Pack', s_santa: 'Santa Suit', a_beard: 'Santa Beard' };

  var doc = document, root = doc.documentElement;

  // ---------- preview ----------
  var pv = null;
  try {
    var q = new URLSearchParams(location.search).get('xmaspreview');
    if (q) sessionStorage.setItem('jg_xmaspreview', q);
    pv = sessionStorage.getItem('jg_xmaspreview');
    if (pv === 'off') { sessionStorage.removeItem('jg_xmaspreview'); pv = null; }
  } catch (e) {}
  var pvDay = pv ? Math.max(0, Math.min(12, parseInt(pv, 10) || 12)) : 0;

  // ---------- time (the server's clock when we can get it, so changing the device clock doesn't open doors early) ----------
  var skew = 0, synced = null;
  function now() { return Date.now() + skew; }
  function sync() {
    if (!synced) synced = fetch('robots.txt?t=' + Date.now(), { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      var d = Date.parse(r.headers.get('date') || ''); if (d) skew = d - Date.now();
    }).catch(function () {});
    return synced;
  }
  function liveNow() { var t = now(); return t >= START && t < END; }   // event look
  function calNow() { var t = now(); return t >= START && t < CAL_END; } // calendar + button
  function inEvent() { return !!pv || liveNow(); }
  function dayNow() { // how many doors have opened so far (0-12)
    if (pv) return pvDay;
    var t = now(); if (t < DAY1 || t >= CAL_END) return 0;
    return Math.min(12, Math.floor((t - DAY1) / DAY) + 1);
  }
  function released(n) { return DAY1 + (n - 1) * DAY; }
  function isToday(n) { if (pv) return n === pvDay; var t = now(); return t >= released(n) && t < released(n) + DAY; }
  // when this player's account was made (from the accounts server), or 0 if they haven't signed up
  function joinedAt() { try { var a = JSON.parse(localStorage.getItem('jg_account') || 'null'); return a && a.token && a.c ? +a.c : 0; } catch (e) { return 0; } }
  function signedIn() { try { var a = JSON.parse(localStorage.getItem('jg_account') || 'null'); return !!(a && a.token); } catch (e) { return false; } }
  // a door can be opened on its day by anyone, or later if your account existed before it opened
  function canClaim(n) {
    if (n > dayNow() || claimed(n)) return false;
    if (isToday(n)) return true;
    var j = joinedAt(); return !!j && j < released(n);
  }
  function doorDate(n) { return new Date(DAY1 + (n - 1) * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Dublin' }); }

  // ---------- look on/off ----------
  function off() { try { return localStorage.getItem('jg_xmas_off') === '1'; } catch (e) { return false; } }
  function shopTheme() { try { return localStorage.getItem('jg_shop_theme') || 'classic'; } catch (e) { return 'classic'; } }
  function otherEvent() { return root.classList.contains('jg-doomtheme') || root.classList.contains('jg-horror'); }
  function refresh() {
    // the free "Johnny Christmas" shop theme: the full look, any time of year
    var mine = otherEvent() ? false : doc.body ? root.classList.contains('jgt-xmas') : shopTheme() === 'xmas';
    var ev = inEvent() && !off() && !otherEvent();
    root.classList.toggle('jg-xmas', ev || mine);
    // during the event the skin replaces the classic look; other bought themes keep their look and just get the snow
    root.classList.toggle('jg-xmas-skin', mine || (ev && (doc.body ? !/\bjgt-[a-z0-9]/.test(root.className) : shopTheme() === 'classic')));
    if (doc.body) decorate();
  }
  refresh();

  // ---------- styles ----------
  var hatSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 34"><path d="M4 26C6 10 16 2 28 4c6 1 9 7 9 14l-5 1c0-4-2-7-5-8 2 5 2 10 1 15z" fill="#d41f2b"/><rect x="1" y="23" width="30" height="9" rx="4.5" fill="#f6f6f6"/><circle cx="34.5" cy="20" r="4.5" fill="#f6f6f6"/></svg>';
  var driftSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 70Q120 30 260 62T540 58T820 64T1060 50T1200 60V120H0z" fill="#dfe9f7"/><path d="M0 92Q160 60 330 86T690 84T1010 88T1200 80V120H0z" fill="#f4f8ff"/></svg>';
  var u = function (svg) { return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'; };
  var css = `
#jgx-snow{position:fixed;inset:0;z-index:30;pointer-events:none}
html.jg-xmas-skin{--acc:#ff5a63;--hot:#ff5a63;--cyan:#9ff5bd}
html.jg-xmas-skin body:before{background:radial-gradient(ellipse at 78% -8%,rgba(255,226,150,.28),transparent 45%),radial-gradient(ellipse at 10% 110%,rgba(40,160,90,.28),transparent 55%),linear-gradient(180deg,rgba(6,12,34,.62),rgba(9,22,44,.66) 55%,rgba(6,12,28,.86)),url("images/Wallpaper.jpg") center/cover no-repeat;filter:saturate(.8) brightness(.72) hue-rotate(-12deg)}
html.jg-xmas-skin .console-rail{background:linear-gradient(180deg,rgba(60,6,14,.9),rgba(28,8,18,.66));border-bottom:0;box-shadow:0 7px 30px #0005}
html.jg-xmas-skin .console-rail:after{content:"";position:absolute;left:0;right:0;bottom:-4px;height:4px;background:repeating-linear-gradient(-45deg,#e3101e 0 10px,#fff 10px 20px);opacity:.9}
html.jg-xmas-skin .brand-mark{position:relative;background:linear-gradient(135deg,#ff4d5a,#b3101e);box-shadow:0 0 24px #ff3b4b70}
html.jg-xmas-skin .brand-mark:after{content:"";position:absolute;top:-15px;right:-11px;width:30px;height:26px;background:${u(hatSVG)} center/contain no-repeat;transform:rotate(18deg);pointer-events:none;filter:drop-shadow(0 2px 3px #0008)}
html.jg-xmas-skin .tab.on{border-color:#ffd84d88;box-shadow:inset 0 1px #ffffff20,0 0 16px #ffd84d33}
html.jg-xmas-skin #grid.grid>.card.is-selected{border-color:#ffe08a;box-shadow:0 0 0 2px #ff4d5a90,0 26px 70px #000d,0 0 46px #ff3b4b55,0 0 90px #ffd84d22}
html.jg-xmas-skin .bar{background:rgba(24,8,14,.84);border-color:#ff5a6340}
html.jg-xmas-skin .search-shell:focus-within{border-color:#ff8a92b0;box-shadow:0 0 0 3px #ff5a6328}
html.jg-xmas-skin #jg-feedback summary{background:linear-gradient(135deg,#e3313f,#a3101e);border-color:#ff8a92aa;box-shadow:0 4px 17px #c51a2a55}
html.jg-xmas-skin #allTitle{color:#fff3d6;text-shadow:0 0 14px #ffd84d55,0 2px 12px #000d}
#jgx-drift{position:fixed;left:0;right:0;bottom:0;height:min(14vh,110px);z-index:0;pointer-events:none;background:${u(driftSVG)} bottom/100% 100% no-repeat;opacity:.9;filter:drop-shadow(0 -6px 14px #b9d4ff33)}
#jgx-lights{position:absolute;left:0;right:0;top:100%;height:30px;pointer-events:none;overflow:visible}
#jgx-lights svg{position:absolute;inset:0 0 auto;width:100%;height:16px}
#jgx-lights i{position:absolute;top:var(--y);width:8px;height:12px;margin-left:-4px;border-radius:40% 40% 50% 50%/30% 30% 70% 70%;background:var(--c);box-shadow:0 0 10px 2px var(--c);animation:jgxTw 1.8s ease-in-out infinite;animation-delay:var(--d)}
#jgx-lights i:before{content:"";position:absolute;left:1px;top:-4px;width:6px;height:5px;border-radius:2px;background:#2b3a2e}
@keyframes jgxTw{50%{opacity:.35;box-shadow:0 0 3px 0 var(--c)}}
#jgx-btn{position:relative;flex:0 0 auto;display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 12px;border:1px solid #ffd84d88;border-radius:10px;background:linear-gradient(135deg,#e3313f,#9e0f1d);color:#fff;font:800 12px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap;box-shadow:0 0 18px #ff3b4b44}
#jgx-btn:hover{filter:brightness(1.12)}
#jgx-btn.ready{animation:jgxWig 2.4s ease-in-out infinite}
#jgx-btn .n{position:absolute;top:-7px;right:-7px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#ffd84d;color:#3a2200;font:900 11px/19px Inter,system-ui,sans-serif;text-align:center;box-shadow:0 2px 8px #0008}
#jgx-btn.float{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:99970;height:42px;font-size:13px}
@keyframes jgxWig{0%,70%,100%{transform:none}75%{transform:rotate(-6deg) scale(1.06)}80%{transform:rotate(6deg) scale(1.06)}85%{transform:rotate(-4deg)}90%{transform:rotate(3deg)}}
@media(max-width:600px){#jgx-btn{height:32px;padding:0 6px;font-size:0;gap:0}#jgx-btn .e{font-size:16px}#jgx-btn .n{top:-6px;right:-6px;min-width:16px;height:16px;font-size:10px;line-height:16px;padding:0 4px}}
#jgx-cal{position:fixed;inset:0;z-index:99982;display:none;place-items:center;padding:14px;background:#03060fd9;backdrop-filter:blur(8px);font:14px/1.45 Inter,system-ui,sans-serif;color:#f6f2ff}
#jgx-cal.open{display:grid}
#jgx-cal .box{position:relative;width:min(720px,100%);max-height:92vh;overflow:auto;padding:22px 22px 18px;border-radius:20px;background:radial-gradient(ellipse at 50% -20%,#5a1420,transparent 60%),linear-gradient(180deg,#1a0d18,#0d1424);border:1px solid #ffd84d40;box-shadow:0 30px 90px #000d,0 0 0 1px #ff3b4b22 inset}
#jgx-cal .x{position:absolute;top:10px;right:12px;background:none;border:0;color:#fff;font-size:28px;line-height:1;cursor:pointer}
#jgx-cal h2{margin:0;font-size:clamp(22px,4vw,30px);letter-spacing:-.01em}
#jgx-cal h2 span{background:linear-gradient(90deg,#ff6b74,#ffd84d,#7bf0a6);-webkit-background-clip:text;background-clip:text;color:transparent}
#jgx-cal .sub{margin:4px 0 14px;color:#cfc5dc}
#jgx-cal .pvw{margin:0 0 12px;padding:8px 12px;border-radius:10px;background:#ffd84d1c;border:1px solid #ffd84d55;color:#ffe9a3;font-weight:700;font-size:13px}
#jgx-cal .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
@media(max-width:520px){#jgx-cal .grid{grid-template-columns:repeat(3,1fr);gap:8px}#jgx-cal .box{padding:18px 14px 14px}}
.jgx-d{position:relative;aspect-ratio:1/1.05;perspective:700px;border:0;padding:0;background:none;color:#fff;cursor:pointer;font:inherit}
.jgx-d .in,.jgx-d .door{position:absolute;inset:0;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;padding:6px}
.jgx-d .in{background:radial-gradient(circle at 50% 35%,#fff6d8,#ffd27a 55%,#c9861a);color:#3a2200;box-shadow:inset 0 0 0 2px #ffffff60,inset 0 -8px 18px #0003}
.jgx-d .in img{width:72%;height:62%;object-fit:contain;filter:drop-shadow(0 4px 6px #0005)}
.jgx-d .in .ic{font-size:clamp(28px,6vw,40px);line-height:1}
.jgx-d .in .jbx{width:2.2em;height:1.55em}
.jgx-d .in b{font-size:11.5px;line-height:1.15;font-weight:850}
.jgx-d .in .ok{position:absolute;top:5px;right:6px;font-size:13px}
.jgx-d .door{transform-origin:left center;transition:transform .9s cubic-bezier(.3,1.2,.4,1),opacity .3s .6s;backface-visibility:hidden;border:2px solid #ffffff22;box-shadow:0 8px 20px #0007}
.jgx-d .door .num{font:900 clamp(30px,7vw,46px)/1 Georgia,"Times New Roman",serif;text-shadow:0 2px 0 #0004}
.jgx-d .door small{font-size:11px;font-weight:750;opacity:.85}
.jgx-d:nth-child(4n+1) .door{background:linear-gradient(145deg,#d8283a,#8e0e1c)}
.jgx-d:nth-child(4n+2) .door{background:linear-gradient(145deg,#1f9a4c,#0d5a2a)}
.jgx-d:nth-child(4n+3) .door{background:linear-gradient(145deg,#2c5fd8,#14306e)}
.jgx-d:nth-child(4n) .door{background:linear-gradient(145deg,#c99a1a,#7a5608)}
.jgx-d .door:before{content:"";position:absolute;inset:0;border-radius:12px;background:repeating-linear-gradient(90deg,transparent 0 46%,#ffd84d55 46% 54%,transparent 54%),repeating-linear-gradient(0deg,transparent 0 46%,#ffd84d55 46% 54%,transparent 54%);pointer-events:none}
.jgx-d.locked{cursor:default}.jgx-d.locked .door{filter:saturate(.35) brightness(.6)}
.jgx-d.missed{cursor:default}.jgx-d.missed .door{filter:grayscale(1) brightness(.45)}.jgx-d.missed .door small:before{content:"⏰ "}
.jgx-d.locked .door small:before{content:"🔒 "}
.jgx-d.ready .door{animation:jgxGlow 1.6s ease-in-out infinite}
.jgx-d.ready .door small{color:#fff6c8}
@keyframes jgxGlow{50%{box-shadow:0 0 0 3px #ffd84d,0 0 28px #ffd84daa}}
.jgx-d.open .door,.jgx-d.opening .door{transform:rotateY(-108deg);opacity:0}
.jgx-d.today:after{content:"TODAY";position:absolute;left:50%;bottom:-7px;transform:translateX(-50%);padding:1px 7px;border-radius:6px;background:#ffd84d;color:#3a2200;font:900 9px/1.6 Inter,system-ui,sans-serif;letter-spacing:.08em;z-index:2}
#jgx-cal .foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:16px;color:#bfb6cc;font-size:12.5px}
#jgx-cal .foot button{height:32px;padding:0 12px;border-radius:9px;border:1px solid #ffffff30;background:#ffffff12;color:#fff;font:750 12px Inter,system-ui,sans-serif;cursor:pointer}
#jgx-rev{position:absolute;inset:0;z-index:3;display:none;backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:20px;border-radius:20px;background:radial-gradient(circle at 50% 40%,#3a1522f2,#0b0f1cf7 70%);text-align:center}
#jgx-rev.show{display:flex;animation:jgxPop .45s cubic-bezier(.2,1.4,.4,1)}
@keyframes jgxPop{from{opacity:0;transform:scale(.9)}}
#jgx-rev .k{color:#ffd84d;font-weight:850;letter-spacing:.16em;font-size:12px;text-transform:uppercase}
#jgx-rev h3{margin:0;font-size:clamp(22px,4.4vw,30px)}
#jgx-rev .art{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;min-height:150px}
#jgx-rev .art img{width:150px;height:150px;object-fit:contain;filter:drop-shadow(0 10px 18px #000a)}
#jgx-rev .art .ic{font-size:80px}
#jgx-rev .art .jb{display:flex;align-items:center;gap:8px;font:900 40px Inter,system-ui,sans-serif;color:#ffd84d}
#jgx-rev .art .jb .jbx{width:1.6em;height:1.1em}
#jgx-rev p{margin:0;color:#d6cde3;max-width:380px}
#jgx-rev .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px}
#jgx-rev .row button{height:40px;padding:0 16px;border-radius:11px;border:1px solid #ffffff30;background:#ffffff14;color:#fff;font:800 13px Inter,system-ui,sans-serif;cursor:pointer}
#jgx-rev .row .go{border-color:#ffd84d;background:linear-gradient(135deg,#ffd84d,#ff9f1a);color:#2a1a00}
@media(prefers-reduced-motion:reduce){.jgx-d .door{transition:none}.jgx-d.ready .door,#jgx-btn.ready,#jgx-lights i{animation:none}}
`;
  var st = doc.createElement('style'); st.textContent = css; (doc.head || root).appendChild(st);

  // ---------- decorations ----------
  var snow = null;
  function decorate() {
    var on = root.classList.contains('jg-xmas'), skin = root.classList.contains('jg-xmas-skin');
    var isPlay = /play\.html/i.test(location.pathname);
    // snow (not over games: it would cost frames on iPads)
    if (on && !isPlay) startSnow(); else stopSnow();
    var dr = doc.getElementById('jgx-drift');
    if (skin && !isPlay && !dr) { dr = doc.createElement('div'); dr.id = 'jgx-drift'; dr.setAttribute('aria-hidden', 'true'); doc.body.appendChild(dr); }
    else if (!(skin && !isPlay) && dr) dr.remove();
    var rail = doc.querySelector('.console-rail'), li = doc.getElementById('jgx-lights');
    if (skin && rail && !li) rail.appendChild(lights());
    else if (!skin && li) li.remove();
    placeButton();
  }
  function lights() {
    var el = doc.createElement('div'); el.id = 'jgx-lights'; el.setAttribute('aria-hidden', 'true');
    var n = 28, cols = ['#ff3b3b', '#ffd84d', '#3fb4ff', '#43e97b', '#ff6fd8'], path = 'M0 2', h = '';
    for (var i = 0; i < n; i++) path += 'Q' + ((i + 0.5) / n * 1000).toFixed(1) + ' 16 ' + ((i + 1) / n * 1000).toFixed(1) + ' 2';
    h += '<svg viewBox="0 0 1000 16" preserveAspectRatio="none"><path d="' + path + '" stroke="#1d2b20" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/></svg>';
    for (var j = 0; j < n; j++) h += '<i style="left:' + ((j + 0.5) / n * 100).toFixed(2) + '%;--y:9px;--c:' + cols[j % 5] + ';--d:-' + ((j * 0.37) % 1.8).toFixed(2) + 's"></i>';
    el.innerHTML = h; return el;
  }
  function startSnow() {
    if (snow) return;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    var c = doc.createElement('canvas'); c.id = 'jgx-snow'; c.setAttribute('aria-hidden', 'true'); doc.body.appendChild(c);
    var x = c.getContext('2d'), W, H, dpr = Math.min(1.5, window.devicePixelRatio || 1), F = [], run = true;
    function size() { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener('resize', size);
    var count = Math.round(Math.min(110, Math.max(40, W * H / 14000)));
    for (var i = 0; i < count; i++) F.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2.2 + 0.8, s: Math.random() * 0.6 + 0.35, w: Math.random() * 6.28, o: Math.random() * 0.5 + 0.35 });
    var last = performance.now();
    function frame(t) {
      if (!run) return;
      var dt = Math.min(50, t - last) / 16.7; last = t;
      x.clearRect(0, 0, W, H); x.fillStyle = '#fff';
      for (var i = 0; i < F.length; i++) {
        var f = F[i];
        if (!reduce) { f.y += f.s * f.r * 0.55 * dt; f.w += 0.012 * dt; f.x += Math.sin(f.w) * 0.35 * dt; }
        if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
        if (f.x > W + 4) f.x = -4; else if (f.x < -4) f.x = W + 4;
        x.globalAlpha = f.o; x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill();
      }
      x.globalAlpha = 1;
      if (!reduce) requestAnimationFrame(frame);
    }
    function vis() { if (!doc.hidden && run && !reduce) { last = performance.now(); requestAnimationFrame(frame); } }
    doc.addEventListener('visibilitychange', vis);
    requestAnimationFrame(frame);
    snow = { stop: function () { run = false; removeEventListener('resize', size); doc.removeEventListener('visibilitychange', vis); c.remove(); } };
  }
  function stopSnow() { if (snow) { snow.stop(); snow = null; } }

  // ---------- claims ----------
  function L() { return window.JGL; }
  function R() { var S = L() && L().state; if (!S) return null; S.xmas = S.xmas || {}; S.xmas.got = S.xmas.got || {}; return S.xmas; }
  function claimed(n) { var r = R(); return !!(r && r.got[n]); }
  function readyCount() { if (!calNow() && !pv) return 0; var d = dayNow(), c = 0; for (var i = 1; i <= d; i++) if (canClaim(i)) c++; return c; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }
  function rewardText(n) {
    var d = DAYS[n - 1], parts = (d.items || []).map(function (id) { return NAMES[id] || id; });
    if (d.jb) parts.push(d.jb + ' Johnny Bucks');
    return parts.join(' + ');
  }

  function claim(n) {
    var r = R(); if (!r || !L()) return Promise.resolve(false);
    if (pv) return Promise.resolve('preview');
    return sync().then(function () {
      if (!canClaim(n)) return false;
      var d = DAYS[n - 1];
      r.got[n] = now(); L().save(); // record first so it can never pay twice
      (d.items || []).forEach(function (id) { if (window.JGAvatar && JGAvatar.grant) JGAvatar.grant(id, false); });
      if (d.jb) L().earn(d.jb, '🎄 12 Days of Johnny · Day ' + n);
      else L().toast(d.icon, 'Day ' + n + ': ' + rewardText(n), 'A free Christmas item for your avatar!');
      var all = true; for (var i = 1; i <= 12; i++) if (!r.got[i]) all = false;
      if (all && L().award) L().award('xmas');
      return true;
    });
  }

  // ---------- the calendar ----------
  var cal, tick;
  function art(id) { return window.JGAvatar && JGAvatar.itemSnap ? JGAvatar.itemSnap(id) : Promise.resolve(null); }
  function doorHTML(n) {
    var d = DAYS[n - 1], out = dayNow() >= n, got = claimed(n), first = (d.items || [])[0], open = out && canClaim(n);
    var cls = got ? 'open' : open ? 'ready' : out ? 'missed' : 'locked';
    if (isToday(n) && !pv) cls += ' today';
    var inside = first ? '<span class="ic" data-art="' + first + '">' + d.icon + '</span>' : '<span class="ic">' + (L() ? L().JB : '💰') + '</span>';
    return '<button class="jgx-d ' + cls + '" data-n="' + n + '" aria-label="Day ' + n + (got ? ', opened: ' + esc(rewardText(n)) : open ? ', ready to open' : out ? ', missed' : ', opens ' + doorDate(n)) + '">' +
      '<span class="in">' + (got ? '<span class="ok">✅</span>' : '') + inside + '<b>' + esc(rewardText(n)) + '</b></span>' +
      '<span class="door"><span class="num">' + n + '</span><small>' + (got ? 'Opened' : open ? 'Tap to open!' : out ? 'Missed' : doorDate(n)) + '</small></span></button>';
  }
  function status() {
    var t = now(), d = dayNow();
    if (pv) return '👀 Preview: pretending ' + (pvDay ? 'door ' + pvDay + ' is the latest' : 'the doors are still shut') + '. Nothing you open here is saved.';
    if (t < DAY1) { var days = Math.ceil((DAY1 - t) / DAY); return '⏳ The first door opens on 14 December — ' + (days === 1 ? 'tomorrow!' : 'in ' + days + ' days.'); }
    if (d < 12) { var next = DAY1 + d * DAY - t, h = Math.floor(next / 36e5), m = Math.floor(next / 6e4) % 60; return '⏰ Door ' + (d + 1) + ' opens in ' + h + 'h ' + m + 'm.'; }
    return signedIn() ? '🎄 All 12 doors have opened. Gifts you saved up can be claimed until 31 January.' : '🎄 All 12 doors have opened. Merry Christmas!';
  }
  function render() {
    if (!cal) return;
    var h = '<div class="box"><button class="x" data-x aria-label="Close">×</button>' +
      '<h2>🎁 <span>12 Days of Johnny</span></h2>' +
      '<p class="sub">A free Christmas gift every day from 14 December to Christmas Day: avatar items you can\'t get anywhere else, or Johnny Bucks. ' +
        (signedIn() ? 'You have an account, so any gift you miss waits for you here (gifts that came out before you signed up don\'t count).' : 'Open each one on its day, or <b>make an account</b> and gifts you miss from then on will wait for you.') + '</p>' +
      (pv ? '<p class="pvw">' + status() + '</p>' : '') +
      '<div class="grid">' + DAYS.map(function (d, i) { return doorHTML(i + 1); }).join('') + '</div>' +
      '<div class="foot"><span id="jgx-st">' + (pv ? '' : status()) + '</span><span>' + (!signedIn() && window.JGAccount ? '<button data-signup style="border-color:#ffd84d;background:linear-gradient(135deg,#ffd84d,#ff9f1a);color:#2a1a00">☁️ Sign up to save missed gifts</button> ' : '') + '<button data-look>' + (off() ? '🎄 Turn the Christmas look on' : 'Turn the Christmas look off') + '</button></span></div>' +
      '<div id="jgx-rev"></div></div>';
    cal.innerHTML = h;
    // swap emoji for the 3D item pictures on opened doors
    cal.querySelectorAll('.jgx-d.open [data-art]').forEach(function (el) {
      art(el.dataset.art).then(function (url) { if (url && el.isConnected) el.outerHTML = '<img src="' + url + '" alt="">'; });
    });
  }
  function reveal(n, saved) {
    var d = DAYS[n - 1], rv = cal.querySelector('#jgx-rev'); if (!rv) return;
    var items = d.items || [];
    rv.innerHTML = '<span class="k">Day ' + n + ' of 12</span><h3>' + esc(rewardText(n)) + '</h3><div class="art">' +
      items.map(function (id) { return '<span class="ic" data-rv="' + id + '">' + d.icon + '</span>'; }).join('') +
      (d.jb ? '<span class="jb">+' + d.jb + ' ' + (L() ? L().JB : '') + '</span>' : '') + '</div>' +
      '<p>' + (saved === 'preview' ? 'Preview only: this wasn\'t saved.' : items.length ? (items.length > 1 ? 'They\'re' : 'It\'s') + ' in your avatar now. Only players who open this door get ' + (items.length > 1 ? 'them' : 'it') + '!' : 'Added to your Johnny Bucks. Spend them in the shop!') + '</p>' +
      '<div class="row">' + (items.length && saved === true ? '<button class="go" data-wear="' + n + '">Wear ' + (items.length > 1 ? 'them' : 'it') + ' now</button>' : '') + '<button data-back>Back to the calendar</button></div>';
    rv.classList.add('show');
    rv.querySelectorAll('[data-rv]').forEach(function (el) { art(el.dataset.rv).then(function (url) { if (url && el.isConnected) el.outerHTML = '<img src="' + url + '" alt="">'; }); });
  }
  function open() {
    if (!cal) {
      cal = doc.createElement('div'); cal.id = 'jgx-cal'; cal.setAttribute('role', 'dialog'); cal.setAttribute('aria-label', '12 Days of Johnny'); doc.body.appendChild(cal);
      cal.addEventListener('click', onClick);
      doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cal.classList.contains('open')) close(); });
    }
    var m = doc.getElementById('jgl-modal'); if (m) m.classList.remove('open');
    render(); cal.classList.add('open');
    clearInterval(tick); tick = setInterval(function () { var s = doc.getElementById('jgx-st'); if (s && !pv) s.textContent = status(); }, 30000);
    sync().then(function () { if (cal.classList.contains('open') && !cal.querySelector('#jgx-rev.show')) render(); });
  }
  function close() { if (cal) cal.classList.remove('open'); clearInterval(tick); placeButton(); }
  function onClick(e) {
    if (e.target === cal || e.target.closest('[data-x]')) return close();
    if (e.target.closest('[data-back]')) return render();
    if (e.target.closest('[data-look]')) { toggle(); return render(); }
    if (e.target.closest('[data-signup]')) { close(); if (window.JGAccount) JGAccount.open('signup'); return; }
    var w = e.target.closest('[data-wear]');
    if (w) { (DAYS[+w.dataset.wear - 1].items || []).forEach(function (id) { JGAvatar.grant(id, true); }); close(); if (window.JGAvatar) JGAvatar.open('xmas'); return; }
    var b = e.target.closest('.jgx-d'); if (!b) return;
    var n = +b.dataset.n;
    if (b.classList.contains('locked')) { if (L()) L().toast('🔒', 'Door ' + n + ' opens on ' + doorDate(n), 'Come back then for your gift!'); return; }
    if (b.classList.contains('missed')) {
      if (L()) L().toast('⏰', 'Door ' + n + ' was ' + doorDate(n), signedIn() ? 'It came out before you made your account' : 'Make an account so gifts you miss wait for you');
      return;
    }
    if (b.classList.contains('open')) return reveal(n, false);
    if (b.classList.contains('opening')) return;
    b.classList.add('opening');
    claim(n).then(function (ok) {
      if (!ok) { render(); if (L()) L().toast('⏳', 'Not yet!', 'This door opens on ' + doorDate(n)); return; }
      if (L() && L().confetti) L().confetti(160);
      setTimeout(function () { reveal(n, ok); placeButton(); }, 650);
    });
  }
  function toggle() {
    try { if (off()) localStorage.removeItem('jg_xmas_off'); else localStorage.setItem('jg_xmas_off', '1'); } catch (e) {}
    refresh();
  }

  // ---------- the gift button in the top bar ----------
  function placeButton() {
    if (!doc.body) return;
    var b = doc.getElementById('jgx-btn'), n = readyCount();
    // after Christmas Day it only shows while someone still has saved-up gifts to open
    if (/play\.html/i.test(location.pathname) || !(calNow() || pv) || (!pv && now() >= released(13) && !n)) { if (b) b.remove(); return; }
    if (!b) {
      b = doc.createElement('button'); b.id = 'jgx-btn'; b.type = 'button'; b.title = '12 Days of Johnny';
      b.onclick = open;
    }
    // in the top bar next to the coins; console themes hide that bar, so then it floats in a corner
    var rail = doc.querySelector('.console-rail'), pill = doc.getElementById('jgl-pill');
    if (rail && !(rail.getClientRects().length && getComputedStyle(rail).visibility !== 'hidden')) rail = null;
    if (rail) {
      b.classList.remove('float');
      if (pill && rail.contains(pill)) { if (b.previousSibling !== pill) pill.parentNode.insertBefore(b, pill.nextSibling); }
      else if (b.parentNode !== rail) rail.appendChild(b);
    } else if (b.parentNode !== doc.body || !b.classList.contains('float')) { b.classList.add('float'); doc.body.appendChild(b); }
    b.innerHTML = '<span class="e">🎁</span><span>12 Days</span>' + (n ? '<span class="n">' + n + '</span>' : '');
    b.classList.toggle('ready', !!n);
  }

  function init() {
    refresh();
    sync().then(function () { refresh(); });
    // the coins pill and the shells arrive a moment later
    var tries = 0, iv = setInterval(function () { placeButton(); if (++tries > 10) clearInterval(iv); }, 600);
    if (window.JGShell) setTimeout(decorate, 800);
    setTimeout(function () {
      if (!L() || /play\.html/i.test(location.pathname) || !(calNow() || pv)) return;
      var r = R(), n = readyCount();
      if (!r.themeToast && liveNow() && !pv) { r.themeToast = 1; L().save(); setTimeout(function () { L().toast('🎄', 'Free Christmas theme!', 'Johnny Christmas is yours in the theme shop. Keep it all year'); }, 4200); }
      if (n && !pv) L().toast('🎁', n === 1 ? 'Day ' + dayNow() + ' of the 12 Days of Johnny is ready!' : n + ' Christmas gifts are waiting for you!', 'Tap the 🎁 12 Days button to open ' + (n === 1 ? 'it' : 'them'));
      else if (!r.seenIntro && !pv && now() < released(13)) {
        r.seenIntro = 1; L().save();
        L().toast('🎄', 'Merry Christmas from Johnny Games!', dayNow() ? 'Open a free gift every day in 12 Days of Johnny' : '12 Days of Johnny starts 14 Dec: a free gift every day');
      }
    }, 2600);
    // a new door opens at midnight: refresh the badge every minute
    setInterval(placeButton, 60000);
    // signing up / logging in changes which missed doors can be claimed
    doc.addEventListener('jg-account', function () { placeButton(); if (cal && cal.classList.contains('open') && !cal.querySelector('#jgx-rev.show')) render(); });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();

  window.JGXmas = { calendar: function () { return calNow() || !!pv; }, event: inEvent, open: open, toggle: toggle, refresh: refresh, isOn: function () { return root.classList.contains('jg-xmas'); }, isOff: off, ready: readyCount, preview: !!pv };
})();
