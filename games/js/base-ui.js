// Johnny base UI: the classic block-game frame shared by the Johnny originals.
// Top bar (menu, chat, backpack), your name + health, player rows, square item slots,
// see-through thumbstick and jump button. It only reuses / restyles each game's own
// controls; gameplay UI stays with the game. Load with a classic <script> and call JBase({...}).
'use strict';
window.JBase = function (o) {
  const $ = (id) => document.getElementById(id);
  const svg = (p) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  const ICON = {
    menu: svg('<path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'),
    chat: svg('<path fill="#fff" d="M4 4h16a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 17h-8l-5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 4z"/>'),
    bag: svg('<path fill="#fff" d="M9 3h6a2 2 0 0 1 2 2v1.3a6 6 0 0 1 2.5 4.9V19a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-7.8A6 6 0 0 1 7 6.300V5a2 2 0 0 1 2-2zm0 3h6V5H9zm-1 7v2h8v-2z"/>'),
    jump: svg('<g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v5M12 14l-3.5 3 1 4M12 14l4 2v4.500M5 8l4 2.500 3-1.500 3 1.500 4-3.500"/></g><circle cx="12" cy="4.200" r="2.4" fill="#fff"/>'),
  };
  const css = document.createElement('style');
  css.textContent = `
#hud{--st:calc(env(safe-area-inset-top,0px) + 36px)}
#jbTop{position:absolute;left:0;right:0;top:0;height:calc(36px + env(safe-area-inset-top,0px));padding:env(safe-area-inset-top,0px) calc(4px + var(--sr,0px)) 0 calc(4px + var(--sl,0px));box-sizing:border-box;display:flex;align-items:center;background:rgba(24,26,30,.5);pointer-events:auto}
#jbTop button,#jbTop #menuB,#jbTop #jcB{position:relative!important;top:auto!important;left:auto!important;width:44px;height:36px;margin:0;padding:0;border:0!important;border-radius:6px;background:transparent!important;box-shadow:none;display:grid;place-items:center;cursor:pointer;pointer-events:auto;font-size:0;backdrop-filter:none;-webkit-backdrop-filter:none}
#jbTop button:active{background:rgba(255,255,255,.18)!important}
#jbTop button svg{width:23px;height:23px}
#jbTop .off svg{opacity:.45}
#jbMe{margin-left:auto;width:min(170px,34vw);padding:0 6px;text-align:left;font:700 13px/1.25 system-ui,-apple-system,sans-serif;color:#fff;text-shadow:0 1px 2px #000;cursor:pointer}
#jbMe b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#jbHp{display:block;height:5px;margin-top:3px;background:rgba(0,0,0,.45);border-radius:2px;overflow:hidden}
#jbHp i{display:block;height:100%;width:100%;background:#3fd13f;transition:width .15s}
#jbHp i.mid{background:#f2c230}#jbHp i.low{background:#e8433a}
#hud #plist{top:calc(env(safe-area-inset-top,0px) + 39px);right:calc(4px + var(--sr,0px));width:min(178px,34vw);max-height:min(400px,52vh);overflow:hidden;background:none;border:0;border-radius:0;padding:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;pointer-events:none;color:#fff;font:700 12px/1 system-ui,-apple-system,sans-serif}
#hud #plist .r,#hud #plist .hd,#hud #plist .more{display:flex;justify-content:space-between;align-items:center;gap:8px;height:21px;margin:0 0 1px;padding:0 7px;background:rgba(20,22,26,.52);border-radius:0;font-size:12px;white-space:nowrap;text-shadow:0 1px 2px #000}
#hud #plist .r span:first-child,#hud #plist .hd span:first-child{overflow:hidden;text-overflow:ellipsis}
#hud #plist .hd{background:rgba(10,11,14,.62);text-transform:none;letter-spacing:0}
#hud.jb-nolist #plist{display:none}
#hud .jb-slots{gap:4px}
#hud .jb-slots button{position:relative;width:56px;height:56px;border-radius:4px;border:1px solid rgba(255,255,255,.14);background:rgba(16,28,22,.46);font-size:26px;display:grid;place-items:center;padding:0;pointer-events:auto;touch-action:manipulation;cursor:pointer;color:#fff;backdrop-filter:none;-webkit-backdrop-filter:none}
#hud .jb-slots button.on{border:2px solid #4fb4ff;background:rgba(30,60,90,.55)}
#hud .jb-slots button i{display:block;position:absolute;top:2px;left:4px;font:700 11px system-ui;opacity:.85}
#hud .jb-slots button small{position:absolute;bottom:2px;left:0;right:0;font:700 9px system-ui;opacity:.85;white-space:nowrap;overflow:hidden}
.touch #hud .jb-slots button{width:50px;height:50px;font-size:22px}
@media (max-width:600px),(max-height:420px){#hud .jb-slots button{width:42px!important;height:42px!important;font-size:19px!important}#hud .jb-slots button small{display:none}#hud .jb-slots{gap:3px}}
.jb-shut{display:none!important}
#hud #hpw{display:none}
#tc #stk{border:3px solid rgba(255,255,255,.34);background:rgba(0,0,0,.14);box-shadow:none}
#tc #knob{background:rgba(255,255,255,.5);box-shadow:none}
#tc #jump{border:3px solid rgba(255,255,255,.5);border-radius:50%;background:rgba(0,0,0,.24);backdrop-filter:none;-webkit-backdrop-filter:none;font-size:0;display:grid;place-items:center}
#tc #jump svg{width:48%;height:48%;opacity:.85}
#tc #jump.on{background:rgba(255,255,255,.34)}`;
  document.head.appendChild(css);

  const hud = $('hud');
  const top = document.createElement('div'); top.id = 'jbTop';
  hud.appendChild(top);
  const menu = $('menuB'); if (menu) { menu.innerHTML = ICON.menu; top.appendChild(menu); }
  const btn = (id, icon, label, fn) => {
    const b = document.createElement('button'); b.id = id; b.type = 'button'; b.innerHTML = icon; b.setAttribute('aria-label', label);
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); fn(b); });
    top.appendChild(b); return b;
  };
  // the chat button is made by the game's own JChat(); move it up into the bar when it exists
  const chatSlot = document.createElement('span'); chatSlot.style.display = 'contents'; top.appendChild(chatSlot);
  const takeChat = () => { const c = $('jcB'); if (!c) return false; c.innerHTML = ICON.chat; chatSlot.appendChild(c); return true; };
  if (!takeChat()) { const w = new MutationObserver(() => { if (takeChat()) w.disconnect(); }); w.observe(hud, { childList: true, subtree: true }); }

  const bag = o.bag && $(o.bag);
  if (bag) {
    bag.classList.add('jb-slots');
    const toggle = (b) => { const shut = bag.classList.toggle('jb-shut'); b.classList.toggle('off', shut); };
    const bb = btn('jbBag', ICON.bag, 'Backpack', toggle);
    addEventListener('keydown', (e) => { if (e.key === '`' && document.activeElement.tagName !== 'INPUT') toggle(bb); });
  }

  const me = document.createElement('div'); me.id = 'jbMe';
  me.innerHTML = '<b></b><span id="jbHp"><i></i></span>';
  top.appendChild(me);
  // phones start with the player rows tucked away (tap your name to show them), like the classic mobile client
  const small = () => innerWidth < 600 || innerHeight < 500;
  let userList = null;
  const list = () => hud.classList.toggle('jb-nolist', userList === null ? small() : !userList);
  me.addEventListener('click', () => { userList = hud.classList.contains('jb-nolist'); list(); });
  addEventListener('resize', list); list();

  const jump = $('jump'); if (jump) jump.innerHTML = ICON.jump;

  const nameEl = me.firstChild, bar = me.querySelector('#jbHp i');
  let lastName = '', lastHp = -1;
  const tick = () => {
    const n = o.name() || '';
    if (n !== lastName) { lastName = n; nameEl.textContent = n; }
    const hp = Math.max(0, Math.min(100, Math.round(o.hp ? o.hp() : 100)));
    if (hp !== lastHp) { lastHp = hp; bar.style.width = hp + '%'; bar.className = hp < 30 ? 'low' : hp < 60 ? 'mid' : ''; }
    if (o.tick) o.tick();
  };
  setInterval(tick, 150); tick();
};
