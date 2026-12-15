/* Johnny Games accounts: sign up with a username + password and your save data
   (coins, themes, achievements, favorites and in-game saves) is backed up to the
   Johnny Games server. Log in on any device or any domain to get it back.
   There are no guest accounts: you need to be signed in to play. A banned account
   stays signed in, so logging out can't be used to get around the ban. */
(function () {
  'use strict';
  var FN = 'https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/jg-accounts';
  var KEY = 'sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV';
  var doc = document, isPlay = /(play|chess)\.html/i.test(location.pathname);
  var SKIP_LS = /^(jg_account|jg_cfg_themes_events$)/;
  // Caches and chat sign-in data aren't save data, so they stay out of the backup.
  var SKIP_DB = /^(UnityCache|CachedXMLHttpRequest|firebase|\/idbfs-test)/;
  var MAX = 4300000;

  function acct() { try { return JSON.parse(localStorage.getItem('jg_account') || 'null'); } catch (e) { return null; } }
  function setAcct(a) { try { a ? localStorage.setItem('jg_account', JSON.stringify(a)) : localStorage.removeItem('jg_account'); } catch (e) {} setTimeout(adminCheck, 0); }
  // ---------- admin accounts: some accounts (e.g. koray) are always admins while signed in, no password needed ----------
  // The server decides who is an admin. When it says yes, admin tools use "jg:<session token>" in place of the password.
  var adminTok = null;
  function setAdmin(v, u) {
    window.JG_ADMIN_PASSWORD = v; window.JG_ADMIN_ACCOUNT = v ? u : '';
    try { doc.dispatchEvent(new CustomEvent('jg-admin', { detail: { on: !!v } })); } catch (e) {}
  }
  function adminCheck() {
    var a = acct(), t = a && a.token || null;
    if (t === adminTok) return; adminTok = t;
    var fromAcct = String(window.JG_ADMIN_PASSWORD || '').indexOf('jg:') === 0;
    if (!t) { if (fromAcct) setAdmin(''); return; }
    api({ action: 'admin_check', admin: 'jg:' + t }).then(function (d) {
      if (adminTok !== t) return;
      if (d.ok) setAdmin('jg:' + t, a.u);
      else if (String(window.JG_ADMIN_PASSWORD || '').indexOf('jg:') === 0) setAdmin('');
    }).catch(function () { adminTok = null; });
  }
  function api(body, token) {
    var h = { apikey: KEY, 'content-type': 'application/json' }; if (token) h.authorization = 'Bearer ' + token;
    return fetch(FN, { method: 'POST', headers: h, body: JSON.stringify(body), cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d._status = r.status; if (d.banned) banned(d, body.username); if (d.must_change && body.action !== 'login') mustChange(); return d; });
    });
  }
  // ---------- password resets: after an admin resets a password, the player has to choose a new one before playing ----------
  var pendingLogin = null; // the login reply, kept until the new password is saved
  function mustChange() { var a = acct(); if (!a || a.mc) return; a.mc = true; setAcct(a); if (doc.body) open('force'); }
  // ---------- bans: a full-screen notice that stays on this device until the ban ends or the admin lifts it ----------
  function isBanned() { try { return !!localStorage.getItem('jg_ban'); } catch (e) { return false; } }
  function banned(d, name) {
    var a = acct(), u = name || (a && a.u) || '';
    var b = { u: String(u).toLowerCase(), reason: d.reason || '', until: d.until || null };
    try { localStorage.setItem('jg_ban', JSON.stringify(b)); } catch (e) {}
    banScreen(b);
  }
  function banScreen(b) {
    var doc = document, el = doc.getElementById('jg-ban');
    if (!el) {
      el = doc.createElement('div'); el.id = 'jg-ban';
      el.setAttribute('style', 'position:fixed;inset:0;z-index:2147483000;background:radial-gradient(circle at 50% 30%,#3a0f18,#09060a 70%);color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center');
      (doc.body || doc.documentElement).appendChild(el);
    }
    var game = doc.getElementById('wrap'); if (game && isPlay) game.innerHTML = ''; // stop the game running underneath
    if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur();
    var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
    el.innerHTML = '<div style="max-width:440px"><div style="font-size:64px">⛔</div><h1 style="margin:8px 0;font-size:28px">You\'ve been banned</h1>' +
      '<p style="opacity:.85;margin:0 0 14px">' + (b.u ? 'The account <b>' + esc(b.u) + '</b> was banned from Johnny Games ' : 'This account was banned from Johnny Games ') +
      (b.until ? 'until <b>' + esc(new Date(b.until).toLocaleString()) + '</b>.' : '<b>permanently</b>.') + '</p>' +
      (b.reason ? '<p style="background:#ffffff14;border-radius:12px;padding:12px;margin:0 0 14px">Reason: ' + esc(b.reason) + '</p>' : '') +
      '<button id="jg-ban-re" style="background:#ffffff22;color:#fff;border:0;border-radius:10px;padding:10px 16px;font:inherit;cursor:pointer">Check again</button></div>';
    doc.getElementById('jg-ban-re').onclick = function () { checkBan(true); };
  }
  function checkBan(loud) {
    var b = null; try { b = JSON.parse(localStorage.getItem('jg_ban') || 'null'); } catch (e) {}
    if (!b) return;
    var lift = function () { try { localStorage.removeItem('jg_ban'); } catch (e) {} if (document.getElementById('jg-ban')) location.reload(); };
    if (b.until && Date.parse(b.until) <= Date.now()) return lift();
    banScreen(b);
    fetch(FN, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'ban_check', username: b.u }), cache: 'no-store' })
      .then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.banned === false) lift();
        else if (d && d.banned) { b.reason = d.reason || ''; b.until = d.until || null; try { localStorage.setItem('jg_ban', JSON.stringify(b)); } catch (e) {} banScreen(b); }
      }).catch(function () { if (loud) alert('Could not reach the server. Try again soon.'); });
  }
  window.JGBanned = banned;
  // tell the rest of the site (e.g. the 12 Days of Johnny) when we learn when this account was made
  function joined() { try { doc.dispatchEvent(new CustomEvent('jg-account')); } catch (e) {} }
  function toast(i, t, s) { if (window.JGL && JGL.toast) JGL.toast(i, t, s); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + s.length; }

  // ---------- browser-database (IndexedDB) saves: Unity, Construct, Spore and others ----------
  function b64(u8) { var s = ''; for (var i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }
  function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  async function enc(v) {
    if (v === null || typeof v !== 'object') return v;
    if (v instanceof Date) return { $d: v.getTime() };
    if (v instanceof ArrayBuffer) return { $ab: b64(new Uint8Array(v)) };
    if (ArrayBuffer.isView(v)) return { $ta: v.constructor.name, b: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (typeof Blob !== 'undefined' && v instanceof Blob) return { $blob: v.type, b: b64(new Uint8Array(await v.arrayBuffer())) };
    if (Array.isArray(v)) { var a = []; for (var i = 0; i < v.length; i++) a.push(await enc(v[i])); return a; }
    var o = {}; for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = await enc(v[k]);
    if (o.$d !== undefined || o.$ab !== undefined || o.$ta !== undefined || o.$blob !== undefined) o = { $o: o };
    return o;
  }
  function dec(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(dec);
    if (v.$o) { var r = {}; for (var k0 in v.$o) r[k0] = dec(v.$o[k0]); return r; }
    if (v.$d !== undefined) return new Date(v.$d);
    if (v.$ab !== undefined) return unb64(v.$ab).buffer;
    if (v.$ta !== undefined) { var u = unb64(v.b), C = window[v.$ta] || Uint8Array; return new C(u.buffer, 0, u.byteLength / (C.BYTES_PER_ELEMENT || 1)); }
    if (v.$blob !== undefined) return new Blob([unb64(v.b)], { type: v.$blob });
    var o = {}; for (var k in v) o[k] = dec(v[k]); return o;
  }
  function req(r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  async function exportDB(name) {
    var db = await req(indexedDB.open(name)), out = { v: db.version, s: [] };
    try {
      for (var i = 0; i < db.objectStoreNames.length; i++) {
        var sn = db.objectStoreNames[i], st = db.transaction(sn, 'readonly').objectStore(sn);
        var vr = st.getAll(), kr = st.getAllKeys(), vals = await req(vr), keys = await req(kr), idx = [];
        for (var j = 0; j < st.indexNames.length; j++) { var ix = st.index(st.indexNames[j]); idx.push([ix.name, ix.keyPath, ix.unique, ix.multiEntry]); }
        var rows = []; for (var n = 0; n < vals.length; n++) rows.push([await enc(keys[n]), await enc(vals[n])]);
        out.s.push({ n: sn, kp: st.keyPath, ai: st.autoIncrement, i: idx, r: rows });
      }
    } finally { db.close(); }
    return out;
  }
  async function importDB(name, data) {
    await new Promise(function (res) { var d = indexedDB.deleteDatabase(name); d.onsuccess = d.onerror = res; d.onblocked = function () { setTimeout(res, 2500); }; });
    var r = indexedDB.open(name, Math.max(1, data.v || 1));
    r.onupgradeneeded = function () {
      var db = r.result;
      data.s.forEach(function (s) {
        if (db.objectStoreNames.contains(s.n)) return;
        var o = {}; if (s.kp !== null && s.kp !== undefined) o.keyPath = s.kp; if (s.ai) o.autoIncrement = true;
        var st = db.createObjectStore(s.n, o);
        (s.i || []).forEach(function (x) { try { st.createIndex(x[0], x[1], { unique: x[2], multiEntry: x[3] }); } catch (e) {} });
      });
    };
    var db = await req(r);
    try {
      for (var i = 0; i < data.s.length; i++) {
        var s = data.s[i], tx = db.transaction(s.n, 'readwrite'), st = tx.objectStore(s.n), inline = s.kp !== null && s.kp !== undefined;
        s.r.forEach(function (row) { inline ? st.put(dec(row[1])) : st.put(dec(row[1]), dec(row[0])); });
        await new Promise(function (res, rej) { tx.oncomplete = res; tx.onerror = function () { rej(tx.error); }; tx.onabort = function () { rej(tx.error); }; });
      }
    } finally { db.close(); }
  }

  // ---------- gather / restore everything ----------
  var tooBig = false;
  async function collect() {
    var s = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!SKIP_LS.test(k)) s[k] = localStorage.getItem(k); }
    if (indexedDB && indexedDB.databases) {
      var list = []; try { list = await indexedDB.databases(); } catch (e) {}
      for (var j = 0; j < list.length; j++) {
        var n = list[j].name; if (!n || SKIP_DB.test(n)) continue;
        try { s['__idb:' + n] = JSON.stringify(await exportDB(n)); } catch (e) {}
      }
    }
    var size = JSON.stringify(s).length; tooBig = false;
    if (size > MAX) {
      // Leave out the biggest game databases until it fits.
      Object.keys(s).filter(function (k) { return k.indexOf('__idb:') === 0; }).sort(function (a, b) { return s[b].length - s[a].length; })
        .forEach(function (k) { if (size > MAX) { size -= s[k].length; delete s[k]; tooBig = true; } });
    }
    return s;
  }
  async function apply(save) {
    var keys = Object.keys(save || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = save[k];
      if (k.indexOf('__idb:') === 0) { try { await importDB(k.slice(6), JSON.parse(v)); } catch (e) { console.warn('[JG account] could not restore', k, e); } }
      else if (!SKIP_LS.test(k)) { try { localStorage.setItem(k, v); } catch (e) {} }
    }
  }

  // ---------- syncing ----------
  var busy = false;
  // The server drops a banned account's session, so ask about a ban before treating that as a sign-out.
  async function signedOut() {
    var a = acct(); if (!a || isBanned()) return;
    var d = await api({ action: 'ban_check', username: a.u }).catch(function () { return null; });
    if (!d || isBanned() || !acct() || acct().token !== a.token) return; // banned (now on screen), offline, or changed meanwhile
    setAcct(null); joined(); render(); toast('👤', 'You were signed out', 'Log in again to keep playing'); gate();
  }
  // no account, no playing: the sign-up window stays up until you're signed in
  function gate() { var a = acct(); if (isBanned()) return; if (!a) open('signup'); else if (a.mc) open('force'); }
  async function pull(a, d) {
    await apply(d.save); a.at = d.updated_at; a.h = null; setAcct(a);
    if (!isPlay) { toast('☁️', 'Loaded your latest save', 'From your account'); setTimeout(function () { location.reload(); }, 1200); }
  }
  async function push(opts) {
    opts = opts || {}; var a = acct(); if (!a || a.mc || busy || isBanned()) return;
    busy = true; setStatus('Syncing…');
    try {
      if (opts.check && !isPlay) {
        var p = await api({ action: 'peek' }, a.token);
        if (p._status === 401) return signedOut();
        if (p.created_at) { var c = Date.parse(p.created_at); if (c && a.c !== c) { a.c = c; setAcct(a); joined(); } }
        if (p.updated_at && a.at && new Date(p.updated_at).getTime() !== new Date(a.at).getTime()) {
          var full = await api({ action: 'load' }, a.token); if (full.save) return pull(a, full);
        }
      }
      var s = await collect(), h = hash(JSON.stringify(s));
      if (!opts.force && h === a.h) return setStatus();
      var d = await api({ action: 'save', save: s, base: a.at }, a.token);
      if (d._status === 401) return signedOut();
      if (d.conflict) { if (!isPlay) return pull(a, d); return setStatus(); }
      if (d.ok) { a.at = d.updated_at; a.h = h; a.t = Date.now(); setAcct(a); if (opts.loud) toast('☁️', 'Saved to your account', tooBig ? 'Some very big game saves were too large to back up' : 'Everything is backed up'); }
      else if (opts.loud) toast('⚠️', 'Could not save', d.error || 'Try again soon');
    } catch (e) { if (opts.loud) toast('⚠️', 'Could not reach the save server', 'Your progress is still saved on this device'); }
    finally { busy = false; setStatus(); }
  }

  // ---------- UI ----------
  var css = '#jga-btn{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 12px;border:1px solid #ffffff27;border-radius:10px;background:#ffffff0d;color:#fff;font:750 13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap;flex:0 0 auto;margin-left:8px}' +
    '.jga-head{width:24px;height:24px;margin-left:-4px;border-radius:7px;background:#ffffff22}#jga-btn.in{border-color:#43e97b66}#jga-btn:hover{background:#ffffff1c}' +
    '#jga-m{position:fixed;inset:0;z-index:99985;display:none;place-items:center;padding:16px;background:#05050bd9;backdrop-filter:blur(8px)}#jga-m.open{display:grid}' +
    '#jga-m .box{width:min(400px,100%);padding:22px;border-radius:18px;background:#111322;border:1px solid #ffffff22;color:#f2f0fb;font:14px/1.45 Inter,system-ui,sans-serif;box-shadow:0 30px 80px #000c}' +
    '#jga-m h2{margin:0 0 4px;font-size:21px}#jga-m p{margin:0 0 14px;color:#aaa6bd}#jga-m .x{float:right;background:none;border:0;color:#fff;font-size:22px;cursor:pointer}' +
    '#jga-m .tabs{display:flex;gap:6px;margin:0 0 12px}#jga-m .tabs button{flex:1;height:36px;border-radius:10px;border:1px solid #ffffff22;background:#ffffff08;color:#cfcbe0;font:700 13px Inter,system-ui,sans-serif;cursor:pointer}#jga-m .tabs button.on{background:#ffffff1c;color:#fff;border-color:#ffd25a88}' +
    '#jga-m input{display:block;width:100%;box-sizing:border-box;height:42px;margin:0 0 9px;padding:0 12px;border-radius:10px;border:1px solid #ffffff30;background:#0008;color:#fff;font:600 15px Inter,system-ui,sans-serif}' +
    '#jga-m .go{width:100%;height:42px;border-radius:10px;border:1px solid #ffd25a;background:linear-gradient(135deg,#ffd25a,#ff9f1a);color:#2a1a00;font:800 14px Inter,system-ui,sans-serif;cursor:pointer}#jga-m .go:disabled{opacity:.6}' +
    '#jga-m .sec{width:100%;height:38px;margin-top:8px;border-radius:10px;border:1px solid #ffffff30;background:#ffffff10;color:#fff;font:700 13px Inter,system-ui,sans-serif;cursor:pointer}' +
    '#jga-m .err{min-height:18px;margin:8px 0 0;color:#ff8a80;font-size:13px}#jga-m .ok{color:#9ff5bd}#jga-m small{display:block;color:#8d89a3;margin-top:10px;font-size:12px}' +
    '@media(max-width:600px){#jga-btn{height:32px;padding:0 9px;font-size:12px}#jga-btn .l{display:none}}';
  var btn, modal, mode = 'signup', statusText = '';
  function setStatus(t) { statusText = t || ''; if (modal && modal.classList.contains('open')) { var s = doc.getElementById('jga-sync'); if (s) s.textContent = syncLine(); } }
  function syncLine() { var a = acct(); if (statusText) return statusText; if (!a || !a.t) return 'Not backed up yet'; var m = Math.round((Date.now() - a.t) / 60000); return 'Last backed up ' + (m < 1 ? 'just now' : m < 60 ? m + ' min ago' : new Date(a.t).toLocaleString()); }
  function render() {
    if (!btn) return; var a = acct();
    var face = window.JGAvatar ? JGAvatar.draw({ head: true, cls: 'jga-head' }) : '👤';
    btn.className = a ? 'in' : ''; btn.innerHTML = a ? face + ' <span class="l">' + esc(a.u) + '</span> ☁️' : face + ' <span class="l">Sign up</span>';
    btn.title = a ? 'Your account (' + a.u + ')' : 'Make an account so your progress is never lost';
    if (window.JGAvatar && JGAvatar.headshot) JGAvatar.headshot().then(function (url) { var h = url && btn.querySelector('.jga-head'); if (h) h.outerHTML = '<img class="jga-head" src="' + url + '" alt="">'; });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function open(m) {
    if (m) mode = m;
    if (!modal) {
      modal = doc.createElement('div'); modal.id = 'jga-m'; doc.body.appendChild(modal);
      modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target.className === 'x') { if (acct() && !acct().mc) modal.classList.remove('open'); return; }
        var b = e.target.closest('[data-a]'); if (b) act(b.dataset.a);
      });
      modal.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') act(mode === 'pw' || mode === 'force' ? mode : 'go'); });
    }
    var a = acct(); if (a && a.mc) mode = 'force'; // an admin reset this password: nothing else until a new one is chosen
    var h = '<div class="box">' + (a && !a.mc ? '<button class="x" aria-label="Close">×</button>' : '');
    modal.style.zIndex = a && !a.mc ? '' : '2147482500'; // above everything else while you still have to sign in
    if (a && mode === 'force') {
      h += '<h2>🔑 Choose a new password</h2><p>An admin reset the password for <b>' + esc(a.u) + '</b>. Pick a new password to keep playing. Other devices will be signed out.</p>' +
        '<input id="jga-p" type="password" placeholder="New password (6+ characters)" autocomplete="new-password">' +
        '<input id="jga-p2" type="password" placeholder="Type it again" autocomplete="new-password">' +
        '<button class="go" data-a="force">Save new password</button><button class="sec" data-a="logout">Log out</button><div class="err" id="jga-err"></div>' +
        '<small>Don\'t reuse a password from another site.</small>';
    } else if (a && mode !== 'pw') {
      h += '<h2>👤 ' + esc(a.u) + '</h2><p>Your coins, themes, achievements, favorites and game saves are backed up to your account. Log in on any device or website address to get them back.</p>' +
        '<p id="jga-sync" class="ok">' + syncLine() + '</p>' +
        '<button class="go" data-a="sync">☁️ Back up now</button><button class="sec" data-a="topw">Change password</button><button class="sec" data-a="logout">Log out</button>' +
        '<div class="err" id="jga-err"></div>';
    } else if (a) {
      h += '<h2>Change password</h2><p>Signed in as ' + esc(a.u) + '. Other devices will be signed out.</p><input id="jga-p" type="password" placeholder="New password (6+ characters)" autocomplete="new-password">' +
        '<button class="go" data-a="pw">Save new password</button><button class="sec" data-a="back">Back</button><div class="err" id="jga-err"></div>';
    } else {
      h += '<h2>' + (mode === 'signup' ? 'Make your account' : 'Welcome back') + '</h2>' +
        '<p>' + (mode === 'signup' ? 'You need an account to play. It\'s free. ' : 'You need to be logged in to play. ') + (mode === 'signup' ? 'Save your coins, themes, achievements and game progress forever, even if the site moves to a new address.' : 'Log in to load your saved progress on this device.') + '</p>' +
        '<div class="tabs"><button data-a="tosignup" class="' + (mode === 'signup' ? 'on' : '') + '">Sign up</button><button data-a="tologin" class="' + (mode === 'login' ? 'on' : '') + '">Log in</button></div>' +
        '<input id="jga-u" placeholder="Username" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false">' +
        '<input id="jga-p" type="password" placeholder="Password (6+ characters)" autocomplete="' + (mode === 'signup' ? 'new-password' : 'current-password') + '">' +
        '<button class="go" data-a="go">' + (mode === 'signup' ? 'Create account' : 'Log in') + '</button><div class="err" id="jga-err"></div>' +
        (mode === 'signup' ? '<small>Pick a password you\'ll remember. There\'s no email, so if you forget it, ask an admin to reset it for you. Don\'t reuse a password from another site.</small>' :
          '<small>Logging in loads the progress saved in your account onto this device. Forgot your password? Ask an admin to reset it, then log in with the temporary password they give you.</small>');
    }
    modal.innerHTML = h + '</div>'; modal.classList.add('open');
    var f = doc.getElementById('jga-u') || doc.getElementById('jga-p'); if (f) setTimeout(function () { f.focus(); }, 50);
  }
  function err(t, ok) { var e = doc.getElementById('jga-err'); if (e) { e.textContent = t || ''; e.className = 'err' + (ok ? ' ok' : ''); } }
  async function act(x) {
    if (x === 'tosignup' || x === 'tologin') return open(x.slice(2));
    if (x === 'topw') return open('pw');
    if (x === 'back') return open('signup');
    var a = acct(), go = modal.querySelector('.go');
    if (x === 'sync') { await push({ force: true, loud: true, check: true }); return open(); }
    if (x === 'logout') {
      if (isBanned()) return;
      if (a) await api({ action: 'logout' }, a.token).catch(function () {});
      if (isBanned()) return;
      setAcct(null); render();
      if (isPlay) return location.reload(); // stops the game; the sign-in window opens on load
      return gate();
    }
    if (x === 'pw') {
      var np = doc.getElementById('jga-p').value; if (np.length < 6) return err('Passwords need at least 6 characters.');
      go.disabled = true; var r = await api({ action: 'password', password: np }, a.token).catch(function () { return { error: 'Could not reach the server.' }; });
      go.disabled = false; if (r.ok) { err('Password changed.', true); setTimeout(function () { open('signup'); }, 900); } else err(r.error || 'Something went wrong.');
      return;
    }
    if (x === 'force') {
      if (!a) return;
      var n1 = doc.getElementById('jga-p').value, n2 = doc.getElementById('jga-p2').value;
      if (n1.length < 6) return err('Passwords need at least 6 characters.');
      if (n1 !== n2) return err('The two passwords don\'t match.');
      go.disabled = true; err('Saving…', true);
      var fr = await api({ action: 'password', password: n1 }, a.token).catch(function () { return { error: 'Could not reach the server.' }; });
      if (!fr.ok) { go.disabled = false; return err(fr.error || 'Something went wrong.'); }
      delete a.mc; setAcct(a);
      // carry on like a normal login: bring this account's saves onto the device
      var lr = pendingLogin; pendingLogin = null;
      if (!lr) lr = await api({ action: 'load' }, a.token).catch(function () { return {}; });
      return afterLogin(a, lr);
    }
    if (x === 'go') {
      var u = doc.getElementById('jga-u').value.trim().toLowerCase(), p = doc.getElementById('jga-p').value;
      if (!/^[a-z0-9_]{3,20}$/.test(u)) return err('Usernames are 3–20 letters, numbers or _.');
      if (p.length < 6) return err('Passwords need at least 6 characters.');
      go.disabled = true; err(mode === 'signup' ? 'Creating your account and backing up your progress…' : 'Logging in…', true);
      try {
        if (mode === 'signup') {
          var s = await collect(), d = await api({ action: 'signup', username: u, password: p, save: s });
          if (!d.token) { go.disabled = false; return err(d.error || 'Something went wrong.'); }
          setAcct({ u: d.username, token: d.token, at: d.updated_at, h: hash(JSON.stringify(s)), t: Date.now(), c: Date.parse(d.created_at || '') || Date.now() }); joined();
          if (isPlay) return location.reload();
          render(); modal.classList.remove('open');
          if (window.JGL && JGL.confetti) JGL.confetti();
          toast('🎉', 'Account created!', 'Your progress is now backed up as ' + d.username);
        } else {
          var l = await api({ action: 'login', username: u, password: p });
          if (!l.token) { go.disabled = false; return err(l.error || 'Something went wrong.'); }
          var acc = { u: l.username, token: l.token, at: l.updated_at, h: null, c: Date.parse(l.created_at || '') || undefined };
          // an admin reset this password: ask for a new one before loading anything
          if (l.must_change) { acc.mc = true; pendingLogin = l; setAcct(acc); render(); return open('force'); }
          setAcct(acc);
          await afterLogin(acc, l);
        }
      } catch (e) { go.disabled = false; err('Could not reach the server. Check your connection.'); }
    }
  }
  // what happens once someone is properly logged in: load their saves, or just carry on
  async function afterLogin(acc, l) {
    joined();
    if (l.save && Object.keys(l.save).length) { err('Loading your saves…', true); await pull(acc, l); if (isPlay) location.reload(); }
    else if (isPlay) location.reload();
    else { render(); modal.classList.remove('open'); push({ force: true }); toast('👤', 'Logged in as ' + (l.username || acc.u), ''); }
  }

  // ---------- announcements from the admins: shown once per account (the server remembers who has seen what) ----------
  var annQ = [], annBusy = false, annT = 0;
  function annDone() { try { return JSON.parse(localStorage.getItem('jg_ann_seen') || '{}') || {}; } catch (e) { return {}; } }
  function annMark(id) {
    var a = acct(); if (!a || !a.token) return;
    var d = annDone(), k = a.u + ':' + id; d[k] = 1; try { localStorage.setItem('jg_ann_seen', JSON.stringify(d)); } catch (e) {}
    api({ action: 'announcement_seen', id: id }, a.token).catch(function () {});
  }
  function annShow() {
    if (!annQ.length || doc.getElementById('jg-ann') || doc.getElementById('jg-ban')) return;
    var n = annQ.shift(), el = doc.createElement('div'); el.id = 'jg-ann';
    el.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-labelledby="jg-ann-t"><div class="ic">📢</div>' +
      '<small>Announcement from Johnny Games</small><h2 id="jg-ann-t">' + esc(n.title || 'Announcement') + '</h2>' +
      '<p>' + esc(n.message) + '</p><button type="button">Got it</button></div>';
    var shut = function () { annMark(n.id); el.remove(); setTimeout(annShow, 250); };
    el.querySelector('button').onclick = shut;
    doc.body.appendChild(el); el.querySelector('button').focus();
  }
  function annCheck() {
    var a = acct(); if (!a || !a.token || a.mc || annBusy || Date.now() - annT < 20000) return;
    annBusy = true; annT = Date.now();
    api({ action: 'announcements' }, a.token).then(function (d) {
      annBusy = false; var done = annDone();
      (d.announcements || []).forEach(function (n) {
        if (done[a.u + ':' + n.id]) { api({ action: 'announcement_seen', id: n.id }, a.token).catch(function () {}); return; }
        if (!annQ.some(function (x) { return x.id === n.id; })) annQ.push(n);
      });
      annShow();
    }).catch(function () { annBusy = false; });
  }
  var annCss = '#jg-ann{position:fixed;inset:0;z-index:2147482000;background:rgba(5,7,14,.78);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:20px;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#eef;animation:jgannf .25s}' +
    '#jg-ann .box{background:#161b2c;border:1px solid #33406a;border-radius:18px;padding:24px 22px 20px;width:min(440px,100%);max-height:90vh;overflow:auto;text-align:center;box-shadow:0 24px 70px #000b;animation:jganns .3s}' +
    '#jg-ann .ic{font-size:46px;line-height:1}#jg-ann small{display:block;margin-top:8px;opacity:.6;font-size:12px;letter-spacing:.04em;text-transform:uppercase}' +
    '#jg-ann h2{margin:4px 0 10px;font-size:23px}#jg-ann p{margin:0 0 18px;white-space:pre-wrap;word-break:break-word;text-align:left;background:#0e1220;border-radius:12px;padding:12px 14px}' +
    '#jg-ann button{background:#4f6bff;color:#fff;border:0;border-radius:12px;padding:12px 28px;font:700 16px system-ui,-apple-system,sans-serif;cursor:pointer;min-width:140px}' +
    '@keyframes jgannf{from{opacity:0}}@keyframes jganns{from{transform:translateY(14px) scale(.97);opacity:0}}';

  function init() {
    var ast = doc.createElement('style'); ast.textContent = annCss; doc.head.appendChild(ast);
    if (acct()) setTimeout(annCheck, isPlay ? 4000 : 1500);
    doc.addEventListener('jg-account', function () { annT = 0; setTimeout(annCheck, 800); });
    setInterval(annCheck, 5 * 60000);
    var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
    if (!isPlay) {
      var rail = doc.querySelector('.console-rail');
      if (rail) {
        btn = doc.createElement('button'); btn.id = 'jga-btn'; btn.type = 'button';
        var after = doc.getElementById('jgl-pill') || rail.querySelector('.rail-link');
        (after ? after.parentNode : rail).insertBefore(btn, after ? after.nextSibling : null);
        btn.onclick = function () { open(); }; render();
        if (window.JGAvatar) JGAvatar.onChange(render);
      }
      if (acct()) setTimeout(function () { push({ check: true }); }, 2500);
    } else if (acct()) setTimeout(function () { push(); }, 20000);
    gate();
    setInterval(function () { push(); }, isPlay ? 60000 : 45000);
    setInterval(function () { checkBan(); }, 60000);
    doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'hidden') push(); });
    window.JGAccount = { open: open, sync: function () { return push({ force: true, loud: true }); },
      // this account's server-recorded playtime: { total, games: [{ game, seconds, last_played }] }
      playtime: function () { var a = acct(); if (!a || !a.token) return Promise.resolve(null); return api({ action: 'my_playtime' }, a.token); } };
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
  setTimeout(adminCheck, 0);
  if (document.body) checkBan(); else document.addEventListener('DOMContentLoaded', function () { checkBan(); });
})();
