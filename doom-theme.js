/* Temporary doomsday theme. Active until the doomsday clock hits zero
   (10:00 Dublin, 10 Dec 2026), then switches itself off. Delete this file
   and its <script> tags to remove it for good. */
(function () {
  var END = Date.UTC(2026, 11, 10, 10, 0, 0);        // doomsday clock hits zero
  var HORROR_END = Date.UTC(2026, 11, 11, 0, 0, 0);  // midnight Dublin: back to normal
  // Preview: add ?doompreview=doom or ?doompreview=horror (or =off) to any page.
  var pv = null;
  try {
    var q = new URLSearchParams(location.search).get('doompreview');
    if (q) sessionStorage.setItem('jg_doompreview', q);
    pv = sessionStorage.getItem('jg_doompreview');
    if (pv === 'off') { sessionStorage.removeItem('jg_doompreview'); pv = null; }
  } catch (e) {}
  var now = Date.now();
  // Visitors can switch the event theme off from the theme shop.
  var optOut = false;
  try { optOut = localStorage.getItem('jg_event_off') === '1'; } catch (e) {}
  // The admin can let players' own shop themes win over event themes.
  try {
    var shopT = localStorage.getItem('jg_shop_theme');
    if (localStorage.getItem('jg_cfg_themes_events') === '1' && shopT && shopT !== 'classic') optOut = true;
  } catch (e) {}
  if (optOut && !pv) return;
  var phase = pv === 'horror' || pv === 'doom' ? pv : now < END ? 'doom' : now < HORROR_END ? 'horror' : 'off';
  if (phase === 'off') {
    // Doomsday is over: hide the leftover clock so the site is back to normal.
    if (now >= HORROR_END && !pv) { var hs0 = document.createElement('style'); hs0.textContent = '#jg-doom{display:none!important}'; document.head.appendChild(hs0); }
    return;
  }
  if (phase === 'horror') {
    var hs = document.createElement('script');
    hs.src = (document.currentScript && document.currentScript.src || 'doom-theme.js').replace(/doom-theme\.js.*$/, 'horror-theme.js');
    hs.dataset.end = pv === 'horror' ? String(Date.now() + 864e5) : String(HORROR_END);
    // Hide the page until the horror layer is ready, so the normal look never flashes.
    document.documentElement.classList.add('jg-horror', 'jg-horror-loading');
    var hide = document.createElement('style');
    hide.textContent = 'html.jg-horror-loading body{opacity:0!important}html.jg-horror-loading{background:#000}';
    document.head.appendChild(hide);
    setTimeout(function () { document.documentElement.classList.remove('jg-horror-loading'); }, 4000);
    document.head.appendChild(hs);
    return;
  }
  if (pv === 'doom' && now >= END) END = now + 3600e3;
  var root = document.documentElement;
  root.classList.add('jg-doomtheme');
  var isHome = !/play\.html/i.test(location.pathname);
  if (isHome) root.classList.add('jg-doomhome');

  var css = `
html.jg-doomtheme{--acc:#ff2a1a;--acc-strong:#b30000;--hot:#ff2a1a;--cyan:#ff6b4a;--txt:#ffe9e4;--dim:#c99a92;--bg:#050000;--card:#170404;--line:rgba(255,40,20,.22)}
html.jg-doomtheme body{background:#040000!important;color:var(--txt)}
html.jg-doomtheme body:before{
 background:
  radial-gradient(ellipse at 50% 120%,rgba(255,40,0,.38),transparent 55%),
  radial-gradient(ellipse at 15% 10%,rgba(140,0,0,.35),transparent 40%),
  radial-gradient(ellipse at 85% 30%,rgba(90,0,0,.35),transparent 40%),
  linear-gradient(180deg,rgba(10,0,0,.65),rgba(0,0,0,.9)),
  url("images/Wallpaper.jpg") center/cover fixed no-repeat!important;
 filter:grayscale(1) sepia(1) hue-rotate(-50deg) saturate(3.2) brightness(.45) contrast(1.2)!important;
 animation:jgDoomFlicker 7s infinite}
html.jg-doomhome body:after{content:"";position:fixed;inset:0;z-index:2;pointer-events:none;
 background:radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,.85) 100%),
  repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 2px,transparent 2px 4px);mix-blend-mode:multiply}
@keyframes jgDoomFlicker{0%,100%{opacity:1}92%{opacity:1}93%{opacity:.55}94%{opacity:1}96%{opacity:.7}97%{opacity:1}}
html.jg-doomtheme .console-rail,html.jg-doomtheme .tb{background:rgba(14,0,0,.86)!important;border-bottom:1px solid #6b0000!important;box-shadow:0 0 30px rgba(255,0,0,.18)!important}
html.jg-doomtheme .brand-mark{background:linear-gradient(145deg,#ff3b2b,#8b0000 60%,#2a0000)!important;border-color:#ff5a4a80!important;box-shadow:0 0 22px rgba(255,20,0,.6)!important;animation:jgDoomBeat 1.2s ease-in-out infinite}
@keyframes jgDoomBeat{0%,100%{transform:scale(1)}12%{transform:scale(1.08)}24%{transform:scale(1)}36%{transform:scale(1.05)}}
html.jg-doomtheme .tab.on,html.jg-doomtheme .tab:hover{background:#3a0303!important;border-color:#ff3b2b80!important}
html.jg-doomtheme .rail-link,html.jg-doomtheme #jg-tools button,html.jg-doomtheme #jg-tools select,html.jg-doomtheme #jg-tools .jg-popular,html.jg-doomtheme #jg-feedback summary,html.jg-doomtheme .tb a,html.jg-doomtheme .tb button,html.jg-doomtheme .hero-action{border-color:#7a0b0b!important;background:#1d0303!important;color:#ffd9d4!important}
html.jg-doomtheme .rail-link:hover,html.jg-doomtheme #jg-tools button:hover,html.jg-doomtheme .tb a:hover,html.jg-doomtheme .tb button:hover,html.jg-doomtheme .hero-action:hover{border-color:#ff3b2b!important;background:#3a0303!important;box-shadow:0 0 16px rgba(255,30,0,.4)!important}
html.jg-doomtheme .bar{background:rgba(14,0,0,.86)!important;border-color:#6b0000!important}
html.jg-doomtheme .search-shell{border-color:#6b0000!important;background:#1a0202!important}
html.jg-doomtheme .search-shell:focus-within{border-color:#ff3b2b!important;box-shadow:0 0 0 3px rgba(255,30,0,.25)!important}
html.jg-doomtheme .hero img{filter:grayscale(1) sepia(1) hue-rotate(-50deg) saturate(4) brightness(.55)!important}
html.jg-doomtheme .hero-kicker{color:#ff3b2b!important;letter-spacing:.3em}
html.jg-doomtheme .hero h1{color:#fff!important;font-family:Impact,"Arial Black",sans-serif!important;letter-spacing:.03em;text-shadow:0 0 18px #ff0000,0 0 46px #8b0000!important}
html.jg-doomtheme .hero p{color:#e0a59c!important}
html.jg-doomtheme .card{border-color:#5a0808!important;background:#120202!important}
html.jg-doomtheme #grid .card img{filter:saturate(.75) sepia(.25) brightness(.9)}
html.jg-doomtheme #grid .card:hover img,html.jg-doomtheme #grid .card.is-selected img{filter:none}
html.jg-doomtheme #grid.grid>.card.is-selected,html.jg-doomtheme #grid .card:hover{border-color:#ff3b2b!important;box-shadow:0 0 0 2px #ff1a1a90,0 26px 70px #000d,0 0 46px rgba(255,20,0,.55)!important}
html.jg-doomtheme #grid .card:after{background:linear-gradient(0deg,#120000ee,transparent)!important}
html.jg-doomtheme #allTitle,html.jg-doomtheme #selectedGameInfo strong{color:#ffdcd6!important;text-shadow:0 0 14px #ff0000a0!important}
html.jg-doomtheme .jg-badge{color:#ffb3a8!important;border-color:#7a0b0b!important;background:#1d0303d9!important}
html.jg-doomtheme ::selection{background:#ff1a1a;color:#000}
html.jg-doomtheme ::-webkit-scrollbar-thumb{background:#5a0000}
#jg-embers{position:fixed;inset:0;z-index:3;pointer-events:none}
#jg-doom-ticker{position:fixed;left:0;right:0;bottom:0;z-index:60;height:22px;overflow:hidden;background:#000;border-top:1px solid #6b0000;color:#ff3b2b;
 font:700 11px/22px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.25em;white-space:nowrap;pointer-events:none}
#jg-doom-ticker span{display:inline-block;padding-left:100%;animation:jgDoomTick 40s linear infinite}
@keyframes jgDoomTick{to{transform:translateX(-100%)}}
html.jg-doomtheme .bar{bottom:calc(30px + env(safe-area-inset-bottom))!important}
@media (prefers-reduced-motion:reduce){html.jg-doomtheme body:before,html.jg-doomtheme .brand-mark,#jg-doom-ticker span{animation:none}#jg-embers{display:none}}
`;
  var style = document.createElement('style');
  style.id = 'jg-doom-style';
  style.textContent = css;
  (document.head || root).appendChild(style);


  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function left() {
    var s = Math.max(0, Math.floor((END - Date.now()) / 1000));
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
  }

  function setup() {
    var oldTitle = document.title;
    document.title = isHome ? '☢ THE END IS NEAR · Johnny Games' : '☢ ' + oldTitle;

    if (isHome) {
      var k = document.querySelector('.hero-kicker'), h = document.querySelector('.hero h1'), p = document.querySelector('.hero p'), r = document.getElementById('rnd');
      if (k) k.textContent = '⚠ FINAL TRANSMISSION ⚠';
      if (h) h.innerHTML = 'Play while you<br>still can.';
      if (p) p.textContent = 'The clock is running out. Every game could be your last. Choose wisely.';
      if (r) r.innerHTML = '☠ &nbsp; TEMPT FATE';
      var rb = document.querySelector('.rail-bottom');
      if (rb) rb.textContent = 'NO ONE IS COMING';
    }

    // Scrolling warning ticker.
    var t = document.createElement('div');
    t.id = 'jg-doom-ticker';
    t.setAttribute('aria-hidden', 'true');
    var line = '☢ DOOMSDAY IN <b class="jgt">' + left() + '</b> ☢ DO NOT LOOK AWAY ☢ THE COUNTDOWN CANNOT BE STOPPED ☢ STAY INSIDE ☢ THIS IS NOT A DRILL ☢ ';
    t.innerHTML = '<span>' + line + line + '</span>';
    if (isHome) document.body.appendChild(t);

    // Drifting embers / ash.
    if (isHome && !(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches)) {
      var c = document.createElement('canvas');
      c.id = 'jg-embers';
      document.body.appendChild(c);
      var x = c.getContext('2d'), W, H, P = [];
      function size() { W = c.width = innerWidth; H = c.height = innerHeight; }
      size(); addEventListener('resize', size);
      for (var i = 0; i < 55; i++) P.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2 + .5, v: Math.random() * .6 + .2, d: Math.random() * 6.28, a: Math.random() * .6 + .2 });
      (function frame() {
        if (!root.classList.contains('jg-doomtheme')) { c.remove(); return; }
        x.clearRect(0, 0, W, H);
        for (var i = 0; i < P.length; i++) {
          var e = P[i];
          e.y -= e.v; e.d += .02; e.x += Math.sin(e.d) * .4;
          if (e.y < -5) { e.y = H + 5; e.x = Math.random() * W; }
          x.beginPath(); x.arc(e.x, e.y, e.r, 0, 6.28);
          x.fillStyle = 'rgba(255,' + (60 + (e.r * 30 | 0)) + ',20,' + e.a + ')';
          x.shadowBlur = 8; x.shadowColor = '#ff3000'; x.fill();
        }
        requestAnimationFrame(frame);
      })();
    }

    var timer = setInterval(function () {
      document.querySelectorAll('#jg-doom-ticker .jgt').forEach(function (b) { b.textContent = left(); });
      if (Date.now() >= END) {
        // Time's up: switch the theme off.
        clearInterval(timer);
        root.classList.remove('jg-doomtheme', 'jg-doomhome');
        style.remove(); t.remove();
        document.title = oldTitle;
        if (isHome) location.reload();
      }
    }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
