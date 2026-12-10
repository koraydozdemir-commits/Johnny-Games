/* Johnny Games admin Players panel: every account, its playtime, Johnny Bucks and more, with ban/unban.
   Only works after signing in with the Admin button (window.JG_ADMIN_PASSWORD); the server checks the password again. */
(function () {
  'use strict';
  var FN = 'https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/jg-accounts';
  var KEY = 'sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV';
  var doc = document, root = null, users = [], q = '', sort = 'play', filter = 'all', busy = false, sel = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(body) {
    body.admin = window.JG_ADMIN_PASSWORD || '';
    return fetch(FN, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._status = r.status; return d; }); })
      .catch(function () { return { error: 'Could not reach the server.', _status: 0 }; });
  }
  function dur(s) {
    s = +s || 0; if (s < 60) return s ? s + 's' : '0m';
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h ? h + 'h ' + m + 'm' : m + 'm';
  }
  function ago(t) {
    if (!t) return 'never'; var d = (Date.now() - Date.parse(t)) / 1000;
    if (d < 90) return 'just now'; if (d < 3600) return Math.round(d / 60) + 'm ago';
    if (d < 86400) return Math.round(d / 3600) + 'h ago'; if (d < 86400 * 30) return Math.round(d / 86400) + 'd ago';
    return new Date(t).toLocaleDateString();
  }
  function day(t) { return t ? new Date(t).toLocaleDateString() : '–'; }
  function gname(g) { return String(g || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function num(n) { return n == null ? '–' : (+n).toLocaleString(); }

  var css = '#jgap{position:fixed;inset:0;z-index:100000;background:rgba(6,8,16,.82);backdrop-filter:blur(6px);display:none;align-items:center;justify-content:center;font:14px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#eef}' +
    '#jgap.open{display:flex}#jgap .box{background:#141826;border:1px solid #2c3350;border-radius:16px;width:min(1180px,96vw);height:min(860px,94vh);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px #000a}' +
    '#jgap header{display:flex;gap:10px;align-items:center;padding:14px 16px;border-bottom:1px solid #2c3350;flex-wrap:wrap}#jgap h2{margin:0;font-size:19px;flex:1;min-width:150px}' +
    '#jgap .x{background:#2a3150;border:0;color:#fff;border-radius:10px;width:36px;height:36px;font-size:18px;cursor:pointer}' +
    '#jgap .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;padding:12px 16px}#jgap .stat{background:#1c2236;border-radius:12px;padding:10px 12px}#jgap .stat b{display:block;font-size:20px}#jgap .stat small{opacity:.7}' +
    '#jgap .tools{display:flex;gap:8px;padding:0 16px 12px;flex-wrap:wrap}#jgap input,#jgap select{background:#0e1220;border:1px solid #2c3350;color:#eef;border-radius:10px;padding:9px 11px;font:inherit}#jgap .tools input{flex:1;min-width:160px}' +
    '#jgap .list{flex:1;overflow:auto;padding:0 16px 16px}#jgap table{width:100%;border-collapse:collapse}#jgap th{position:sticky;top:0;background:#141826;text-align:left;font-size:12px;opacity:.75;padding:8px 6px;cursor:pointer;white-space:nowrap;user-select:none}' +
    '#jgap td{padding:9px 6px;border-top:1px solid #222a42;vertical-align:middle;white-space:nowrap}#jgap tr.u{cursor:pointer}#jgap tr.u:hover td{background:#1a2033}#jgap tr.ban td{background:#2a1418}' +
    '#jgap .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#555;margin-right:6px}#jgap .dot.on{background:#3ddc84}#jgap .tag{display:inline-block;font-size:11px;padding:2px 7px;border-radius:99px;background:#3a2030;color:#ff9aa8;margin-left:6px}' +
    '#jgap button.b{background:#e5484d;border:0;color:#fff;border-radius:9px;padding:7px 12px;font:inherit;font-weight:600;cursor:pointer}#jgap button.b.ok{background:#2f9e5b}#jgap button.b.gray{background:#2a3150}#jgap button.b:disabled{opacity:.5}' +
    '#jgap .msg{padding:30px;text-align:center;opacity:.8}#jgap .det{padding:16px;overflow:auto;flex:1}#jgap .det h3{margin:0 0 4px;font-size:22px}#jgap .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:14px 0}' +
    '#jgap .games li{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #222a42}#jgap .games{list-style:none;padding:0;margin:0 0 14px}#jgap .banf{background:#1c2236;border-radius:12px;padding:12px;display:grid;gap:8px}#jgap .banf .r{display:flex;gap:8px;flex-wrap:wrap}#jgap .banf input{flex:1;min-width:140px}' +
    '@media (max-width:720px){#jgap .box{width:100vw;height:100dvh;border-radius:0}#jgap .hide-s{display:none}#jgap td,#jgap th{padding:8px 4px;font-size:13px}}';

  function stats() {
    var on = 0, banned = 0, secs = 0, coins = 0, today = 0, now = Date.now();
    users.forEach(function (u) { if (u.online) on++; if (u.ban) banned++; secs += +u.play_seconds || 0; coins += +u.coins || 0; if (u.last_seen && now - Date.parse(u.last_seen) < 864e5) today++; });
    return '<div class="stat"><b>' + num(users.length) + '</b><small>Accounts</small></div><div class="stat"><b>' + on + '</b><small>Online now</small></div>' +
      '<div class="stat"><b>' + today + '</b><small>Active today</small></div><div class="stat"><b>' + dur(secs) + '</b><small>Total playtime</small></div>' +
      '<div class="stat"><b>' + num(coins) + '</b><small>Johnny Bucks held</small></div><div class="stat"><b>' + banned + '</b><small>Banned</small></div>';
  }
  var COLS = [['name', 'Player'], ['play', 'Playtime'], ['coins', 'Johnny Bucks'], ['seen', 'Last seen'], ['joined', 'Joined', 'hide-s'], ['friends', 'Friends', 'hide-s'], ['reports', 'Reports', 'hide-s']];
  function key(u, k) {
    return k === 'name' ? String(u.username).toLowerCase() : k === 'play' ? -(+u.play_seconds || 0) : k === 'coins' ? -(+u.coins || 0) :
      k === 'seen' ? -(Date.parse(u.last_seen || 0) || 0) : k === 'joined' ? -(Date.parse(u.created_at || 0) || 0) : k === 'friends' ? -(u.friends || 0) : -(u.reports || 0);
  }
  function rows() {
    var list = users.filter(function (u) {
      if (q && String(u.username).toLowerCase().indexOf(q) < 0) return false;
      return filter === 'all' || (filter === 'online' ? u.online : filter === 'banned' ? !!u.ban : (u.reports || 0) > 0);
    }).sort(function (a, b) { var x = key(a, sort), y = key(b, sort); return x < y ? -1 : x > y ? 1 : 0; });
    if (!list.length) return '<div class="msg">No players match.</div>';
    return '<table><thead><tr>' + COLS.map(function (c) { return '<th data-sort="' + c[0] + '" class="' + (c[2] || '') + '">' + c[1] + (sort === c[0] ? ' ▾' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      list.map(function (u) {
        return '<tr class="u' + (u.ban ? ' ban' : '') + '" data-u="' + esc(u.username) + '"><td><span class="dot' + (u.online ? ' on' : '') + '"></span><b>' + esc(u.username) + '</b>' + (u.ban ? '<span class="tag">BANNED</span>' : '') +
          (u.online && u.playing ? '<br><small style="opacity:.7">🎮 ' + esc(gname(u.playing)) + '</small>' : '') + '</td><td>' + dur(u.play_seconds) + '</td><td>' + num(u.coins) + '</td><td>' + (u.online ? 'Online' : ago(u.last_seen)) + '</td>' +
          '<td class="hide-s">' + day(u.created_at) + '</td><td class="hide-s">' + (u.friends || 0) + '</td><td class="hide-s">' + (u.reports ? '⚠️ ' + u.reports : 0) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function detail(u) {
    var games = (u.top_games || []).map(function (g) { return '<li><span>' + esc(gname(g.game)) + '</span><span>' + dur(g.seconds) + ' · ' + ago(g.last_played) + '</span></li>'; }).join('') || '<li><span style="opacity:.7">No recorded playtime yet</span></li>';
    var b = u.ban;
    return '<div class="det"><button class="b gray" data-back>← All players</button>' +
      '<h3 style="margin-top:14px"><span class="dot' + (u.online ? ' on' : '') + '"></span>' + esc(u.username) + (b ? '<span class="tag">BANNED</span>' : '') + '</h3>' +
      '<small style="opacity:.75">' + (u.online ? (u.playing ? 'Playing ' + esc(gname(u.playing)) + ' now' : 'Online now') : 'Last seen ' + ago(u.last_seen)) + ' · joined ' + day(u.created_at) + '</small>' +
      '<div class="grid"><div class="stat"><b>' + dur(u.play_seconds) + '</b><small>Total playtime</small></div><div class="stat"><b>' + num(u.coins) + '</b><small>Johnny Bucks</small></div>' +
      '<div class="stat"><b>' + num(u.streak) + '</b><small>Day streak</small></div><div class="stat"><b>' + num(u.launches) + '</b><small>Game launches</small></div>' +
      '<div class="stat"><b>' + num(u.themes) + '</b><small>Themes owned</small></div><div class="stat"><b>' + num(u.achievements) + '</b><small>Achievements</small></div>' +
      '<div class="stat"><b>' + (u.friends || 0) + '</b><small>Friends</small></div><div class="stat"><b>' + (u.reports || 0) + '</b><small>Times reported</small></div></div>' +
      '<small style="opacity:.6">Johnny Bucks and stats are from their last cloud save (' + ago(u.last_save) + ').</small>' +
      themeForm(u) +
      '<h4>Most played</h4><ul class="games">' + games + '</ul>' +
      (b ? '<div class="banf"><b>Banned ' + (b.until ? 'until ' + new Date(b.until).toLocaleString() : 'permanently') + '</b><span>Reason: ' + esc(b.reason || 'none given') + '</span><small style="opacity:.7">Banned ' + ago(b.at) + '</small><div class="r"><button class="b ok" data-unban>Unban ' + esc(u.username) + '</button></div></div>'
        : '<div class="banf"><b>Ban this player</b><div class="r"><input id="jgap-reason" maxlength="300" placeholder="Reason (they will see this)"></div>' +
          '<div class="r"><select id="jgap-days"><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>7 days</option><option value="30">30 days</option><option value="0">Permanent</option></select>' +
          '<button class="b" data-ban>Ban ' + esc(u.username) + '</button></div><small style="opacity:.7">They are signed out everywhere straight away and can\'t log in until the ban ends.</small></div>') +
      '<div id="jgap-msg" style="margin-top:10px"></div></div>';
  }
  function themeForm(u) {
    var L = window.JGL, list = L && L.themes ? L.themes().filter(function (t) { return t.id !== 'classic' && t.id !== 'xmas'; }) : [];
    if (!list.length || !L.adminGrant) return '';
    return '<div class="banf" style="margin:6px 0 14px;background:#18233a"><b>🎨 Give a theme</b><div class="r"><select id="jgap-theme">' +
      list.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>'; }).join('') + '</select>' +
      '<input id="jgap-tnote" maxlength="60" placeholder="Message (optional)"><button class="b ok" data-theme>Give to ' + esc(u.username) + '</button></div>' +
      '<small style="opacity:.7">Added to their account the next time they have Johnny Games open while logged in (within a minute if they\'re on now). Waits up to 90 days.</small><div id="jgap-tmsg"></div></div>';
  }
  function render(note) {
    if (!root) return;
    var u = sel && users.filter(function (x) { return x.username === sel; })[0];
    var body = root.querySelector('.body');
    if (u) { body.innerHTML = detail(u); return; }
    body.innerHTML = '<div class="stats">' + stats() + '</div><div class="tools"><input id="jgap-q" placeholder="Search players…" value="' + esc(q) + '">' +
      '<select id="jgap-f"><option value="all">Everyone</option><option value="online">Online now</option><option value="banned">Banned</option><option value="reported">Reported</option></select>' +
      '<button class="b gray" data-reload>↻ Refresh</button></div><div class="list">' + (note ? '<div class="msg">' + note + '</div>' : rows()) + '</div>';
    body.querySelector('#jgap-f').value = filter;
  }
  function load() {
    if (busy) return; busy = true; render('Loading players…');
    call({ action: 'admin_users' }).then(function (d) {
      busy = false;
      if (d.users) { users = d.users; render(); }
      else render(esc(d._status === 401 ? 'The server did not accept the admin password. Sign in with the Admin button again.' : d.error || 'Could not load players.'));
    });
  }
  function setMsg(t, bad) { var m = doc.getElementById('jgap-msg'); if (m) { m.textContent = t; m.style.color = bad ? '#ff8a80' : '#9ff5bd'; } }
  function onClick(e) {
    var t = e.target;
    if (t === root || t.closest('[data-close]')) return close();
    var th = t.closest('th[data-sort]'); if (th) { sort = th.getAttribute('data-sort'); return render(); }
    if (t.closest('[data-reload]')) return load();
    if (t.closest('[data-back]')) { sel = null; return render(); }
    var tr = t.closest('tr[data-u]'); if (tr) { sel = tr.getAttribute('data-u'); render(); root.querySelector('.det').scrollTop = 0; return; }
    var name = sel; if (!name) return;
    var gb = t.closest('[data-theme]');
    if (gb) {
      var sl = doc.getElementById('jgap-theme'), th = sl.value, tn = sl.options[sl.selectedIndex].text, note = (doc.getElementById('jgap-tnote').value || '').trim().slice(0, 60);
      var tm = function (x, bad) { var m = doc.getElementById('jgap-tmsg'); if (m) { m.textContent = x; m.style.color = bad ? '#ff8a80' : '#9ff5bd'; } };
      gb.disabled = true; tm('Sending…');
      window.JGL.adminGrant({ user: name, theme: th, note: note }).then(function () { gb.disabled = false; tm('🎁 ' + tn + ' is on its way to ' + name + '.'); })
        .catch(function (er) { gb.disabled = false; tm(er.message || 'Could not send.', true); });
      return;
    }
    var btn = t.closest('[data-ban],[data-unban]'); if (!btn) return;
    if (btn.hasAttribute('data-ban')) {
      var reason = (doc.getElementById('jgap-reason').value || '').trim(), days = +doc.getElementById('jgap-days').value;
      if (!confirm('Ban ' + name + (days ? ' for ' + days + ' day' + (days > 1 ? 's' : '') : ' permanently') + '?')) return;
      btn.disabled = true; setMsg('Banning…');
      call({ action: 'admin_ban', username: name, reason: reason, days: days }).then(function (d) {
        if (d.ok) { users.forEach(function (u) { if (u.username === name) { u.ban = d.ban; u.online = false; u.playing = null; } }); render(); setMsg(name + ' is banned.'); }
        else { btn.disabled = false; setMsg(d.error || 'Could not ban.', true); }
      });
    } else {
      btn.disabled = true; setMsg('Unbanning…');
      call({ action: 'admin_unban', username: name }).then(function (d) {
        if (d.ok) { users.forEach(function (u) { if (u.username === name) u.ban = null; }); render(); setMsg(name + ' can play again.'); }
        else { btn.disabled = false; setMsg(d.error || 'Could not unban.', true); }
      });
    }
  }
  function close() { if (root) root.classList.remove('open'); doc.removeEventListener('keydown', esc_); }
  function esc_(e) { if (e.key === 'Escape') close(); }
  function open() {
    if (!window.JG_ADMIN_PASSWORD) { alert('Sign in with the Admin button first.'); return; }
    if (!root) {
      var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
      root = doc.createElement('div'); root.id = 'jgap';
      root.innerHTML = '<div class="box" role="dialog" aria-label="Players"><header><h2>👥 Players</h2><button class="x" data-close aria-label="Close">✕</button></header><div class="body" style="flex:1;display:flex;flex-direction:column;min-height:0"></div></div>';
      doc.body.appendChild(root);
      root.addEventListener('click', onClick);
      root.addEventListener('input', function (e) { if (e.target.id === 'jgap-q') { q = e.target.value.trim().toLowerCase(); var l = root.querySelector('.list'); if (l) l.innerHTML = rows(); } });
      root.addEventListener('change', function (e) { if (e.target.id === 'jgap-f') { filter = e.target.value; var l = root.querySelector('.list'); if (l) l.innerHTML = rows(); } });
    }
    sel = null; root.classList.add('open'); doc.addEventListener('keydown', esc_); load();
  }
  window.JGAdminPanel = { open: open, _set: function (u) { users = u; render(); } };
})();
