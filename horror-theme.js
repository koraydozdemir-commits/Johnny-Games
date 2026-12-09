/* Doomsday horror mode: analog-horror takeover that runs from the moment the
   doomsday clock hits zero until midnight Dublin, then everything is normal
   again. Loaded by doom-theme.js. Delete both files (and their <script> tags)
   to remove it for good. */
(function () {
  var me = document.currentScript;
  var END = Number(me && me.dataset.end) || Date.UTC(2026, 11, 11, 0, 0, 0);
  var CLOCK_ZERO = Date.UTC(2026, 11, 10, 10, 0, 0);
  var root = document.documentElement;
  var isHome = !/play\.html/i.test(location.pathname);
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var preview = false;
  try { preview = sessionStorage.getItem('jg_doompreview') === 'horror'; } catch (e) {}
  var since0 = preview ? Date.now() - 754e3 : CLOCK_ZERO; // "time since" counter start
  var arrived = Date.now();
  root.classList.add('jg-horror');
  if (isHome) root.classList.add('jg-horror-home');

  var css = `
html.jg-horror{--acc:#d8ded8;--hot:#c9302c;--txt:#d9dcd6;--dim:#8a908a;color-scheme:dark}
html.jg-horror body{background:#000!important;color:#d9dcd6}
html.jg-horror body:before{background:linear-gradient(180deg,rgba(0,0,0,.6),rgba(0,0,0,.92)),url("images/Wallpaper.jpg") center/cover fixed no-repeat!important;filter:grayscale(1) contrast(1.4) brightness(.32) blur(1.5px)!important}
html.jg-horror .console-rail,html.jg-horror .tb,html.jg-horror .bar{background:rgba(6,7,6,.94)!important;border-color:#262a26!important;box-shadow:none!important;backdrop-filter:none!important}
html.jg-horror .brand-mark{background:#111!important;border-color:#444!important;box-shadow:none!important;color:#ddd!important;filter:blur(.3px)}
html.jg-horror .tab.on,html.jg-horror .tab:hover{background:#151715!important;border-color:#3a3f3a!important}
html.jg-horror .rail-link,html.jg-horror #jg-tools button,html.jg-horror #jg-tools select,html.jg-horror #jg-tools .jg-popular,html.jg-horror #jg-feedback summary,html.jg-horror .tb a,html.jg-horror .tb button,html.jg-horror .hero-action{border-color:#303530!important;background:#0d0f0d!important;color:#cfd4cf!important;box-shadow:none!important}
html.jg-horror .search-shell{border-color:#303530!important;background:#0b0c0b!important;box-shadow:none!important}
html.jg-horror .hero{filter:grayscale(1) contrast(1.3) brightness(.7)}
html.jg-horror .hero-kicker{color:#e8ebe6!important;letter-spacing:.3em;font-family:ui-monospace,"Courier New",monospace!important}
html.jg-horror .hero h1,html.jg-horror #allTitle,html.jg-horror #selectedGameInfo strong{color:#e8ebe6!important;font-family:"Courier New",ui-monospace,monospace!important;font-weight:700!important;letter-spacing:.02em;
 text-shadow:-2px 0 rgba(255,0,40,.65),2px 0 rgba(0,255,230,.5),0 0 12px rgba(255,255,255,.15)!important;animation:jgHJit 4s steps(1) infinite}
html.jg-horror .hero p,html.jg-horror .section-subtitle{color:#9aa09a!important;font-family:ui-monospace,"Courier New",monospace!important}
@keyframes jgHJit{0%,100%{transform:none}91%{transform:translate(1px,0) skewX(-2deg)}92%{transform:translate(-2px,1px)}93%{transform:none}}
html.jg-horror .card{border-color:#262a26!important;background:#0a0b0a!important;box-shadow:none!important}
html.jg-horror #grid .card img{filter:grayscale(1) contrast(1.25) brightness(.55)!important;transition:filter 1.5s}
html.jg-horror #grid .card:hover img,html.jg-horror #grid .card.is-selected img{filter:grayscale(.6) contrast(1.2) brightness(.8)!important}
html.jg-horror #grid.grid>.card.is-selected,html.jg-horror #grid .card:hover{border-color:#8a8f8a!important;box-shadow:0 0 0 1px #000,0 30px 70px #000!important}
html.jg-horror #grid .card p{font-family:ui-monospace,"Courier New",monospace;color:#cfd4cf}
html.jg-horror #grid .card p.jg-h-sub{color:#c9302c!important;letter-spacing:.15em}
html.jg-horror .jg-badge{background:#000!important;border-color:#333!important;color:#aaa!important}
/* doomsday clock becomes "time since" */
html.jg-horror #jg-doom{background:#000!important;border-color:#2a2a2a!important;box-shadow:none!important;animation:none!important;color:#d9dcd6}
html.jg-horror #jg-doom .doom-num{color:#e8ebe6!important;background:#050505!important;border-color:#222!important;text-shadow:-2px 0 rgba(255,0,40,.6),2px 0 rgba(0,255,230,.45)!important}
html.jg-horror #jg-doom .doom-title{color:#e8ebe6!important;text-shadow:-3px 0 rgba(255,0,40,.7),3px 0 rgba(0,255,230,.5)!important;font-family:"Courier New",monospace!important}
html.jg-horror #jg-doom .doom-title::before,html.jg-horror #jg-doom .doom-title::after{display:none}
html.jg-horror #jg-doom .doom-kicker,html.jg-horror #jg-doom .doom-foot{color:#c9302c!important}
html.jg-horror #jg-doom .doom-lbl{color:#777!important}
html.jg-horror #jg-doom .doom-fill{background:#c9302c!important;box-shadow:none!important}
html.jg-horror #jg-doom .doom-dot{background:#c9302c!important;box-shadow:none!important}
html.jg-horror #jg-doom .doom-sep{color:#555!important;text-shadow:none!important}
/* the VHS layers */
.jgh-layer{position:fixed;inset:0;pointer-events:none}
#jgh-tint{z-index:9000;background:#46523f;mix-blend-mode:color;opacity:.55}
#jgh-noise{z-index:9001;width:100%;height:100%;opacity:.085;image-rendering:pixelated}
#jgh-scan{z-index:9002;background:repeating-linear-gradient(0deg,rgba(0,0,0,.28) 0 1px,transparent 1px 3px),radial-gradient(ellipse at center,transparent 40%,rgba(0,0,0,.9) 100%)}
#jgh-band{z-index:9003;top:-20%;bottom:auto;height:14%;background:linear-gradient(180deg,transparent,rgba(255,255,255,.07) 40%,rgba(255,255,255,.12) 50%,rgba(255,255,255,.04) 60%,transparent);animation:jgHBand 9s linear infinite;mix-blend-mode:screen}
@keyframes jgHBand{0%{transform:translateY(0)}100%{transform:translateY(900%)}}
.jgh-osd{position:fixed;z-index:9004;pointer-events:none;color:#f0f0ea;font:700 clamp(13px,1.8vw,20px)/1 "Courier New",ui-monospace,monospace;letter-spacing:.08em;text-shadow:2px 2px 0 #000,-1px 0 rgba(255,0,60,.6),1px 0 rgba(0,255,230,.5)}
#jgh-play{top:calc(var(--rail-h,70px) + 14px);left:18px}
#jgh-ch{top:calc(var(--rail-h,70px) + 14px);right:18px;text-align:right}
#jgh-time{bottom:44px;right:18px;text-align:right}
#jgh-rec{bottom:44px;left:18px}
#jgh-rec i{display:inline-block;width:.6em;height:.6em;border-radius:50%;background:#e02020;margin-right:.4em;animation:jgHBlink 1s steps(2) infinite}
@keyframes jgHBlink{50%{opacity:0}}
#jgh-mute{position:fixed;z-index:9005;right:18px;top:calc(var(--rail-h,70px) + 44px);pointer-events:auto;background:#000a;border:1px solid #444;color:#ccc;font:700 11px "Courier New",monospace;letter-spacing:.1em;padding:4px 7px;cursor:pointer}
#jgh-ticker{position:fixed;left:0;right:0;bottom:0;z-index:9006;height:26px;overflow:hidden;background:#000;border-top:1px solid #333;color:#e8e8e2;font:700 12px/26px "Courier New",monospace;letter-spacing:.2em;white-space:nowrap;pointer-events:none}
#jgh-ticker b{color:#000;background:#d9d9d2;padding:0 8px;margin-right:12px}
#jgh-ticker span{display:inline-block;padding-left:100%;animation:jgHTick 70s linear infinite}
@keyframes jgHTick{to{transform:translateX(-100%)}}
html.jg-horror-home .bar{bottom:calc(34px + env(safe-area-inset-bottom))!important}
html.jg-horror-home #cbtn{bottom:40px!important}
#jgh-whisper{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:9007;pointer-events:none;color:#e8ebe6;font:700 clamp(16px,2.4vw,26px) "Courier New",monospace;letter-spacing:.12em;opacity:0;transition:opacity 2.5s;text-align:center;text-shadow:-2px 0 rgba(255,0,40,.6),2px 0 rgba(0,255,230,.5),0 0 20px #000}
#jgh-whisper.on{opacity:1}
#jgh-black{position:fixed;inset:0;z-index:9100;background:#000;display:none;align-items:center;justify-content:center;flex-direction:column;gap:18px;color:#e8ebe6;font:700 clamp(18px,3.4vw,40px) "Courier New",monospace;letter-spacing:.12em;text-align:center;padding:24px;cursor:pointer}
#jgh-black.on{display:flex}
#jgh-black small{font-size:.45em;color:#777;letter-spacing:.3em}
#jgh-face{position:fixed;inset:0;z-index:9050;display:none;pointer-events:none;background:#000}
#jgh-face.on{display:block}
#jgh-face svg{position:absolute;left:50%;top:50%;width:min(92vw,92vh);height:min(92vw,92vh);transform:translate(-50%,-50%) scale(1.05);filter:contrast(1.7) blur(.5px)}
html.jg-h-glitch #jgh-noise{opacity:.32}
html.jg-h-glitch #jgh-band{animation-duration:.6s;height:30%}
html.jg-h-glitch .console-main,html.jg-h-glitch .console-rail{animation:jgHShake .12s steps(2) infinite}
html.jg-h-glitch .hero h1{text-shadow:-9px 0 rgba(255,0,40,.9),9px 0 rgba(0,255,230,.8)!important}
@keyframes jgHShake{0%{transform:translate(0,0)}25%{transform:translate(-6px,2px) skewX(3deg)}50%{transform:translate(5px,-1px)}75%{transform:translate(-2px,3px) skewX(-4deg)}}
@media(max-width:600px){#jgh-mute{font-size:9px;padding:3px 5px}#jgh-time{bottom:36px;font-size:11px}#jgh-rec{bottom:36px;font-size:11px}#jgh-play,#jgh-ch{top:calc(var(--rail-h,56px) + 8px)}#jgh-play{left:10px}#jgh-ch{right:10px}#jgh-time{right:10px}#jgh-rec{left:10px}#jgh-mute{right:10px;top:calc(var(--rail-h,56px) + 34px)}}
html.jg-horror .tb .t:before{content:"▶ ";color:#e02020}
html.jg-horror .tb:after{content:"● REC";color:#e02020;font:700 11px "Courier New",monospace;letter-spacing:.15em;margin-left:6px;animation:jgHBlink 1s steps(2) infinite}
@media (prefers-reduced-motion:reduce){#jgh-band,html.jg-horror .hero h1,#jgh-ticker span{animation:none!important}}
`;
  var style = document.createElement('style');
  style.id = 'jgh-style';
  style.textContent = css;
  document.head.appendChild(style);

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hms(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function el(tag, id, cls, html) { var e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }

  // ---------- audio (only after the visitor interacts; browsers require it) ----------
  var AC = null, master = null, muted = false;
  try { muted = localStorage.getItem('jg_horror_mute') === '1'; } catch (e) {}
  function audioStart() {
    if (AC || muted) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
      // low drone
      [55, 55.7, 82.4].forEach(function (f, i) {
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.value = i === 2 ? 0.012 : 0.035;
        o.connect(g); g.connect(master); o.start();
      });
      // faint tape hiss
      var n = noiseSource(), f = AC.createBiquadFilter(), g2 = AC.createGain();
      f.type = 'highpass'; f.frequency.value = 3000; g2.gain.value = 0.012;
      n.connect(f); f.connect(g2); g2.connect(master); n.start();
    } catch (e) { AC = null; }
  }
  function noiseSource(sec) {
    var len = AC.sampleRate * (sec || 2), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var s = AC.createBufferSource(); s.buffer = buf; s.loop = !sec; return s;
  }
  function staticBurst(vol, dur) {
    if (!AC || muted) return;
    var s = noiseSource(dur || 0.25), g = AC.createGain(), f = AC.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.6;
    g.gain.value = vol || 0.12; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function lowHit() {
    if (!AC || muted) return;
    var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.9);
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 1.2);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) { addEventListener(t, audioStart, { once: false, passive: true, capture: true }); });

  // ---------- the face (drawn here; not a photo) ----------
  var FACE = '<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><defs>' +
    '<radialGradient id="jgfg" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#d6d6cc"/><stop offset=".45" stop-color="#8a8c84"/><stop offset=".8" stop-color="#1c1c1a"/><stop offset="1" stop-color="#000"/></radialGradient>' +
    '<linearGradient id="jgfd" x1="0" y1="0" x2="0" y2="1"><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000"/></linearGradient>' +
    '<filter id="jgfn" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".012 .6" numOctaves="1" seed="3" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="14" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence baseFrequency=".85" numOctaves="2" seed="9" result="g"/><feColorMatrix in="g" type="saturate" values="0" result="gg"/><feBlend in="d" in2="gg" mode="multiply"/></filter></defs>' +
    '<rect width="400" height="400" fill="#000"/>' +
    '<g filter="url(#jgfn)" transform="rotate(-4 200 200)">' +
    '<path d="M200 28 C268 28 300 90 302 170 C304 250 276 330 200 382 C124 330 96 250 98 170 C100 90 132 28 200 28Z" fill="url(#jgfg)"/>' +
    '<path d="M138 150 C150 128 182 132 186 158 C190 186 168 214 150 210 C132 206 128 172 138 150Z" fill="#000"/>' +
    '<path d="M222 162 C226 134 258 130 266 152 C274 176 262 214 242 218 C222 222 219 186 222 162Z" fill="#000"/>' +
    '<path d="M150 208 L147 262 L153 262 L156 210Z M170 206 L172 236 L176 236 L175 205Z M240 216 L238 288 L245 288 L246 217Z" fill="#000" opacity=".85"/>' +
    '<circle cx="163" cy="176" r="2.2" fill="#e8e8de"/><circle cx="246" cy="182" r="2.2" fill="#e8e8de"/>' +
    '<path d="M52 268 C120 300 160 318 204 318 C252 318 296 298 352 258 C300 286 252 300 204 300 C158 300 118 290 52 268Z" fill="#000"/>' +
    '<path d="M84 280 l6 11 M104 288 l5 13 M124 295 l4 14 M146 300 l3 15 M168 303 l2 15 M190 304 l0 15 M212 304 l-1 15 M234 302 l-2 15 M256 297 l-3 14 M278 289 l-4 13 M300 279 l-5 12 M322 268 l-5 10" stroke="#a9a99f" stroke-width="3.5" stroke-linecap="round"/>' +
    '</g><rect width="400" height="400" fill="url(#jgfd)"/>' +
    '<text x="200" y="392" fill="#e8e8de" font-family="Courier New,monospace" font-size="13" letter-spacing="6" text-anchor="middle" opacity=".7">I CAN SEE YOU</text></svg>';

  var lines = {
    foot: ['YOU ARE STILL HERE.', 'WHY ARE YOU STILL HERE?', 'IT NOTICED YOU WAITING.', 'DO NOT REFRESH THE PAGE. IT REMEMBERS.', 'THE CLOCK WAS NEVER COUNTING DOWN TO THE END.', 'IT WAS COUNTING DOWN TO YOU.', 'KEEP PLAYING.'],
    sub: ['HELP ME', 'BEHIND YOU', 'DON’T LOOK UP', 'IT’S IN THE HOUSE', 'I SEE YOU', 'STILL PLAYING', 'NOT ALONE', 'LET ME OUT', 'TURN IT OFF', 'YOU LEFT THE DOOR OPEN'],
    whisper: ['are you still there?', 'I can wait.', 'I have all night.', 'you stopped moving.', 'it’s okay. I’ll be quiet.'],
    ticker: 'THE FOLLOWING IS AN EMERGENCY BROADCAST — REMAIN INDOORS — KEEP ALL LIGHTS ON — DO NOT ANSWER THE DOOR, EVEN IF THE VOICE IS FAMILIAR — IF YOU SEE A TALL FIGURE AT THE END OF A HALLWAY, DO NOT ACKNOWLEDGE IT — IT CANNOT ENTER A ROOM YOU ARE NOT LOOKING AT — COUNT THE PEOPLE IN YOUR HOUSE. COUNT THEM AGAIN — THIS IS NOT A TEST — THIS MESSAGE WILL REPEAT — '
  };

  function dublinStamp() {
    var d = new Date(), M = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    var h = d.getUTCHours(), ap = h < 12 ? 'AM' : 'PM', h12 = h % 12 || 12; // Dublin = UTC in December
    return ap + ' ' + h12 + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + '<br>' + M[d.getUTCMonth()] + '. ' + pad(d.getUTCDate()) + ' ' + d.getUTCFullYear();
  }

  function setup() {
    var oldTitle = document.title;
    var b = document.body;

    if (isHome) {
      b.appendChild(el('div', 'jgh-tint', 'jgh-layer'));
      var cv = el('canvas', 'jgh-noise', 'jgh-layer'); b.appendChild(cv);
      b.appendChild(el('div', 'jgh-scan', 'jgh-layer'));
      b.appendChild(el('div', 'jgh-band', 'jgh-layer'));
      var osdPlay = el('div', 'jgh-play', 'jgh-osd', 'PLAY ▶'); b.appendChild(osdPlay);
      b.appendChild(el('div', 'jgh-ch', 'jgh-osd', 'CH 03'));
      var osdTime = el('div', 'jgh-time', 'jgh-osd', dublinStamp()); b.appendChild(osdTime);
      b.appendChild(el('div', 'jgh-rec', 'jgh-osd', '<i></i>SP'));
      var mute = el('button', 'jgh-mute', '', muted ? 'AUDIO OFF' : 'AUDIO ON'); mute.type = 'button'; b.appendChild(mute);
      mute.onclick = function (e) {
        e.stopPropagation(); muted = !muted; mute.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
        try { localStorage.setItem('jg_horror_mute', muted ? '1' : '0'); } catch (x) {}
        if (AC) { muted ? AC.suspend() : AC.resume(); } else if (!muted) audioStart();
      };
      b.appendChild(el('div', 'jgh-ticker', '', '<span><b>EMERGENCY BROADCAST</b>' + lines.ticker + '<b>EMERGENCY BROADCAST</b>' + lines.ticker + '</span>'));
      var whisper = el('div', 'jgh-whisper'); b.appendChild(whisper);
      var black = el('div', 'jgh-black'); b.appendChild(black);
      var face = el('div', 'jgh-face', '', FACE); b.appendChild(face);

      // words on the page
      var set = function (sel, html) { var e = document.querySelector(sel); if (e) e.innerHTML = html; return e; };
      set('.hero-kicker', '● REC — EMERGENCY BROADCAST — CH 03');
      set('.hero h1', 'It’s already<br>inside.');
      set('.hero p', 'Remain indoors. Keep the lights on. If something knocks, do not answer — it already knows you’re home. Keep playing. It’s quieter when you keep playing.');
      set('#rnd', 'DON’T PRESS THIS');
      set('.rail-bottom', 'IT KNOWS YOUR NAME');
      set('#allTitle', 'They are still playing');
      set('.section-subtitle', 'Nobody who started a game today has stopped. Pick one. You won’t notice the time.');
      var q = document.getElementById('q'); if (q) q.placeholder = 'Search for a way out…';

      // doomsday clock -> "time since"
      var doom = document.getElementById('jg-doom');
      if (doom) {
        var k = doom.querySelector('.doom-kicker'); if (k) k.innerHTML = '<span class="doom-dot"></span> TIME SINCE DOOMSDAY';
        var t = doom.querySelector('.doom-title'); if (t) { t.textContent = 'IT HAS BEGUN'; t.setAttribute('data-text', 'IT HAS BEGUN'); }
        var fill = document.getElementById('doom-fill'); if (fill) fill.style.width = '100%';
        doom.classList.remove('doom-final', 'doom-done');
      }

      // static noise
      if (!reduced) {
        var x = cv.getContext('2d'); cv.width = 160; cv.height = 90;
        var img = x.createImageData(160, 90), last = 0;
        (function frame(ts) {
          if (!root.classList.contains('jg-horror')) return;
          if (ts - last > 50) {
            last = ts;
            for (var i = 0; i < img.data.length; i += 4) { var v = Math.random() * 255 | 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
            x.putImageData(img, 0, 0);
          }
          requestAnimationFrame(frame);
        })(0);
      }

      // every second: clocks
      var fi = 0;
      setInterval(function () {
        osdTime.innerHTML = dublinStamp();
        var at = document.getElementById('allTitle'); if (at && at.textContent !== 'They are still playing') at.textContent = 'They are still playing';
        var ms = Date.now() - since0, s = Math.max(0, Math.floor(ms / 1000));
        var H = document.getElementById('doom-h'), M = document.getElementById('doom-m'), S = document.getElementById('doom-s');
        if (H) { H.textContent = pad(Math.floor(s / 3600)); M.textContent = pad(Math.floor(s / 60) % 60); S.textContent = pad(s % 60); }
        var ft = document.getElementById('doom-foot');
        if (ft && s % 6 === 0) ft.textContent = lines.foot[fi++ % lines.foot.length];
        if (s % 6 === 3 && ft) ft.textContent = 'YOU HAVE BEEN WATCHING FOR ' + hms(Date.now() - arrived);
        if (Date.now() >= END) location.reload();
      }, 1000);

      // ----- scares -----
      function glitch(ms) {
        root.classList.add('jg-h-glitch'); osdPlay.textContent = 'TRACKING';
        staticBurst(0.08, ms / 1000);
        setTimeout(function () { root.classList.remove('jg-h-glitch'); osdPlay.innerHTML = 'PLAY ▶'; }, ms);
      }
      function subliminal() {
        var cards = document.querySelectorAll('#grid .card p');
        if (cards.length) {
          var p = pick(cards), was = p.textContent;
          p.textContent = pick(lines.sub); p.classList.add('jg-h-sub');
          setTimeout(function () { p.textContent = was; p.classList.remove('jg-h-sub'); }, 170);
        }
        setTimeout(subliminal, rand(6000, 13000));
      }
      function faceFlash() {
        if (document.hidden || black.classList.contains('on')) return setTimeout(faceFlash, 8000);
        face.classList.add('on'); staticBurst(0.22, 0.3); lowHit();
        setTimeout(function () { face.classList.remove('on'); glitch(400); }, 160);
        setTimeout(faceFlash, rand(70000, 140000));
      }
      function glitchLoop() { if (!document.hidden) glitch(rand(220, 520)); setTimeout(glitchLoop, rand(14000, 38000)); }
      function blackout() {
        black.innerHTML = 'DON’T TURN AROUND.<small>(it’s fine. it’s probably fine.)</small>';
        black.classList.add('on'); lowHit();
        setTimeout(function () { black.classList.remove('on'); }, 2600);
      }

      // intro tape, once per visit
      var seen = false; try { seen = sessionStorage.getItem('jgh_intro') === '1'; sessionStorage.setItem('jgh_intro', '1'); } catch (e) {}
      if (!seen) {
        black.innerHTML = '▶ PLAY<small>THIS BROADCAST IS NOT FOR YOU</small>';
        black.classList.add('on');
        var go = function () { black.classList.remove('on'); black.onclick = null; };
        black.onclick = go; setTimeout(go, 3200);
      }

      // idle watcher
      var idleT = 0, wi = 0, wasIdle = false;
      function poke() {
        idleT = 0;
        if (wasIdle) { wasIdle = false; whisper.textContent = 'there you are.'; whisper.classList.add('on'); setTimeout(function () { whisper.classList.remove('on'); }, 1600); }
      }
      ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (t) { addEventListener(t, poke, { passive: true }); });
      setInterval(function () {
        idleT++;
        if (idleT === 30 || (idleT > 30 && idleT % 25 === 0)) {
          wasIdle = true; whisper.textContent = lines.whisper[wi++ % lines.whisper.length]; whisper.classList.add('on');
          setTimeout(function () { if (wasIdle) whisper.classList.remove('on'); }, 6000);
        }
      }, 1000);

      if (!reduced) {
        setTimeout(glitchLoop, rand(5000, 9000));
        setTimeout(subliminal, rand(7000, 11000));
        setTimeout(faceFlash, rand(28000, 45000));
        setTimeout(blackout, rand(180000, 260000));
      } else {
        setTimeout(subliminal, 9000);
      }
    }

    // tab title games (both pages)
    var baseTitle = isHome ? '▶ CH 03 — Johnny Games' : '▶ ' + oldTitle.replace(/^☢\s*/, '');
    document.title = baseTitle;
    var awayAt = 0;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { awayAt = Date.now(); document.title = 'come back.'; }
      else {
        document.title = baseTitle;
        var w = document.getElementById('jgh-whisper');
        if (w && Date.now() - awayAt > 3000) {
          w.textContent = 'where did you go?'; w.classList.add('on');
          setTimeout(function () { w.classList.remove('on'); }, 2800);
        }
      }
    });
    root.classList.remove('jg-horror-loading');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
