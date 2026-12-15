/* Johnny Games admin panel.
   Players: every account, its playtime, Johnny Bucks and more, with ban/unban.
   Reports: everything players have reported, with the reported message; mark each as dealt with.
   Works for admin accounts (e.g. koray, signed in) or after Admin login in Settings (window.JG_ADMIN_PASSWORD);
   the server checks again on every request. */
(function () {
  'use strict';
  var FN = 'https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/jg-accounts';
  var KEY = 'sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV';
  var doc = document, root = null, users = [], q = '', sort = 'play', filter = 'all', busy = false, sel = null;
  var view = 'players', reports = null, rq = '', rfilter = 'open', rbusy = false, anns = null, abusy = false;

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
    '#jgap .vt{display:flex;gap:6px}#jgap .vt button{background:#1c2236;border:1px solid #2c3350;color:#cfd5f5;border-radius:10px;padding:8px 13px;font:inherit;font-weight:700;cursor:pointer}#jgap .vt button.on{background:#3b4a8a;border-color:#5568b8;color:#fff}' +
    '#jgap .vt .n{display:inline-block;min-width:18px;margin-left:6px;padding:0 5px;border-radius:99px;background:#e5484d;color:#fff;font-size:11px;line-height:18px;text-align:center}' +
    '#jgap .rep{background:#1c2236;border:1px solid #2c3350;border-radius:12px;padding:12px 14px;margin:0 0 10px}#jgap .rep.done{opacity:.6}#jgap .rep .h{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}' +
    '#jgap .rep .h small{opacity:.7}#jgap .rep .who{cursor:pointer;color:#9fb4ff;text-decoration:underline;text-underline-offset:2px}#jgap .rep q{display:block;margin:8px 0 0;padding:8px 10px;border-left:3px solid #e5484d;background:#0e1220;border-radius:6px;white-space:pre-wrap;word-break:break-word;quotes:none}' +
    '#jgap .rep .why{margin-top:6px;opacity:.9}#jgap .rep .acts{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}#jgap .tag.ok{background:#173a26;color:#8ff0b4}#jgap .tag.adm{background:#22305e;color:#b9c8ff}' +
    '@media (max-width:720px){#jgap .box{width:100vw;height:100dvh;border-radius:0}#jgap .hide-s{display:none}#jgap td,#jgap th{padding:8px 4px;font-size:13px}}';

  function stats() {
    var on = 0, banned = 0, secs = 0, coins = 0, today = 0, now = Date.now();
    users.forEach(function (u) { if (u.online) on++; if (u.ban) banned++; secs += +u.play_seconds || 0; coins += +u.coins || 0; if (u.last_seen && now - Date.parse(u.last_seen) < 864e5) today++; });
    return '<div class="stat"><b>' + num(users.length) + '</b><small>Accounts</small></div><div class="stat"><b>' + on + '</b><small>Online now</small></div>' +
      '<div class="stat"><b>' + today + '</b><small>Active today</small></div><div class="stat"><b>' + dur(secs) + '</b><small>Total playtime</small></div>' +
      '<div class="stat"><b>' + num(coins) + '</b><small>Johnny Bucks held</small></div><div class="stat"><b>' + banned + '</b><small>Banned</small></div>';
  }
  var COLS = [['name', 'Player'], ['play', 'Playtime'], ['coins', 'Johnny Bucks'], ['seen', 'Last seen'], ['joined', 'Joined', 'hide-s'], ['friends', 'Friends', 'hide-s'], ['reports', 'Open reports', 'hide-s']];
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
        return '<tr class="u' + (u.ban ? ' ban' : '') + '" data-u="' + esc(u.username) + '"><td><span class="dot' + (u.online ? ' on' : '') + '"></span><b>' + esc(u.username) + '</b>' + (u.admin ? '<span class="tag adm">ADMIN</span>' : '') + (u.ban ? '<span class="tag">BANNED</span>' : '') + (u.must_change ? '<span class="tag">PASSWORD RESET</span>' : '') +
          (u.online && u.playing ? '<br><small style="opacity:.7">🎮 ' + esc(gname(u.playing)) + '</small>' : '') + '</td><td>' + dur(u.play_seconds) + '</td><td>' + num(u.coins) + '</td><td>' + (u.online ? 'Online' : ago(u.last_seen)) + '</td>' +
          '<td class="hide-s">' + day(u.created_at) + '</td><td class="hide-s">' + (u.friends || 0) + '</td><td class="hide-s">' + (u.reports ? '⚠️ ' + u.reports : 0) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function detail(u) {
    var games = (u.top_games || []).map(function (g) { return '<li><span>' + esc(gname(g.game)) + '</span><span>' + dur(g.seconds) + ' · ' + ago(g.last_played) + '</span></li>'; }).join('') || '<li><span style="opacity:.7">No recorded playtime yet</span></li>';
    var b = u.ban;
    return '<div class="det"><button class="b gray" data-back>← All players</button>' +
      '<h3 style="margin-top:14px"><span class="dot' + (u.online ? ' on' : '') + '"></span>' + esc(u.username) + (u.admin ? '<span class="tag adm">PERMANENT ADMIN</span>' : '') + (b ? '<span class="tag">BANNED</span>' : '') + '</h3>' +
      '<small style="opacity:.75">' + (u.online ? (u.playing ? 'Playing ' + esc(gname(u.playing)) + ' now' : 'Online now') : 'Last seen ' + ago(u.last_seen)) + ' · joined ' + day(u.created_at) + '</small>' +
      '<div class="grid"><div class="stat"><b>' + dur(u.play_seconds) + '</b><small>Total playtime</small></div><div class="stat"><b>' + num(u.coins) + '</b><small>Johnny Bucks</small></div>' +
      '<div class="stat"><b>' + num(u.streak) + '</b><small>Day streak</small></div><div class="stat"><b>' + num(u.launches) + '</b><small>Game launches</small></div>' +
      '<div class="stat"><b>' + num(u.themes) + '</b><small>Themes owned</small></div><div class="stat"><b>' + num(u.achievements) + '</b><small>Achievements</small></div>' +
      '<div class="stat"><b>' + (u.friends || 0) + '</b><small>Friends</small></div><div class="stat"><b>' + (u.reports || 0) + '</b><small>Open reports</small></div></div>' +
      (u.reports ? '<div style="margin:-4px 0 12px"><button class="b gray" data-reports-of="' + esc(u.username) + '">🚩 See reports about ' + esc(u.username) + '</button></div>' : '') +
      '<small style="opacity:.6">Johnny Bucks and stats are from their last cloud save (' + ago(u.last_save) + ').</small>' +
      themeForm(u) + resetForm(u) +
      '<h4>Most played</h4><ul class="games">' + games + '</ul>' +
      (u.admin ? '<div class="banf"><b>🛡️ Permanent admin</b><small style="opacity:.75">This account is always an admin and can\'t be banned.</small></div>' : b ? '<div class="banf"><b>Banned ' + (b.until ? 'until ' + new Date(b.until).toLocaleString() : 'permanently') + '</b><span>Reason: ' + esc(b.reason || 'none given') + '</span><small style="opacity:.7">Banned ' + ago(b.at) + '</small><div class="r"><button class="b ok" data-unban>Unban ' + esc(u.username) + '</button></div></div>'
        : '<div class="banf"><b>Ban this player</b><div class="r"><input id="jgap-reason" maxlength="300" placeholder="Reason (they will see this)"></div>' +
          '<div class="r"><select id="jgap-days"><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>7 days</option><option value="30">30 days</option><option value="0">Permanent</option></select>' +
          '<button class="b" data-ban>Ban ' + esc(u.username) + '</button></div><small style="opacity:.7">They are signed out everywhere straight away and can\'t log in until the ban ends.</small></div>') +
      '<div id="jgap-msg" style="margin-top:10px"></div></div>';
  }
  // ---------- Password resets: a temporary password, then the player chooses their own at their next login ----------
  var resets = {}; // username -> temporary password, kept only while this panel is open so it can be read out again
  function resetForm(u) {
    if (u.admin) return '';
    var pw = resets[u.username];
    return '<div class="banf" style="margin:6px 0 14px;background:#2a2318"><b>🔑 Reset password</b>' +
      (u.must_change && !pw ? '<span class="tag" style="margin:0;align-self:start">Reset pending: they haven\'t chosen a new password yet</span>' : '') +
      (pw ? '<div class="r" style="align-items:center"><span>Temporary password:</span><code id="jgap-temp" style="font-size:20px;letter-spacing:.06em;background:#0e1220;padding:6px 12px;border-radius:8px;user-select:all">' + esc(pw) + '</code>' +
        '<button class="b gray" data-copy>Copy</button></div><small style="opacity:.85">Give this to ' + esc(u.username) + '. It is only shown here. When they log in with it, they\'ll be asked to choose a new password before they can play.</small>'
        : '<div class="r"><button class="b" data-pwreset>Reset ' + esc(u.username) + '\'s password</button></div>' +
          '<small style="opacity:.7">Signs them out everywhere and makes a temporary password for you to give them. At their next login they choose a new one.</small>') +
      '<div id="jgap-rmsg"></div></div>';
  }
  function themeForm(u) {
    var L = window.JGL, list = L && L.themes ? L.themes().filter(function (t) { return t.id !== 'classic' && t.id !== 'xmas'; }) : [];
    if (!list.length || !L.adminGrant) return '';
    return '<div class="banf" style="margin:6px 0 14px;background:#18233a"><b>🎨 Give a theme</b><div class="r"><select id="jgap-theme">' +
      list.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>'; }).join('') + '</select>' +
      '<input id="jgap-tnote" maxlength="60" placeholder="Message (optional)"><button class="b ok" data-theme>Give to ' + esc(u.username) + '</button></div>' +
      '<small style="opacity:.7">Added to their account the next time they have Johnny Games open while logged in (within a minute if they\'re on now). Waits up to 90 days.</small><div id="jgap-tmsg"></div></div>';
  }
  // ---------- Reports ----------
  function openCount() { return reports ? reports.filter(function (r) { return !r.resolved_at; }).length : 0; }
  function tabs() {
    var n = openCount();
    root.querySelector('.vt').innerHTML = '<button data-view="players" class="' + (view === 'players' ? 'on' : '') + '">👥 Players</button>' +
      '<button data-view="reports" class="' + (view === 'reports' ? 'on' : '') + '">🚩 Reports' + (n ? '<span class="n">' + n + '</span>' : '') + '</button>' +
      '<button data-view="announce" class="' + (view === 'announce' ? 'on' : '') + '">📢 Announcements</button>' +
      '<button data-view="games" class="' + (view === 'games' ? 'on' : '') + '">🎮 Games</button>';
  }
  function repList() {
    if (!reports) return '<div class="msg">Loading reports…</div>';
    var list = reports.filter(function (r) {
      if (rfilter === 'open' && r.resolved_at) return false;
      if (rfilter === 'done' && !r.resolved_at) return false;
      return !rq || r.target.toLowerCase().indexOf(rq) > -1 || r.reporter.toLowerCase().indexOf(rq) > -1;
    });
    if (!list.length) return '<div class="msg">' + (rfilter === 'open' && !rq ? '✅ No open reports. Nice.' : 'No reports match.') + '</div>';
    return list.map(function (r) {
      return '<div class="rep' + (r.resolved_at ? ' done' : '') + '"><div class="h"><b>⚠️ <span class="who" data-who="' + esc(r.target) + '">' + esc(r.target) + '</span></b>' +
        '<small>reported by <span class="who" data-who="' + esc(r.reporter) + '">' + esc(r.reporter) + '</span> · ' + esc(r.where) + ' · ' + ago(r.at) + '</small>' +
        (r.resolved_at ? '<span class="tag ok">Dealt with' + (r.resolved_by ? ' by ' + esc(r.resolved_by) : '') + ' · ' + ago(r.resolved_at) + '</span>' : '') + '</div>' +
        (r.message ? '<q>' + esc(r.message) + '</q>' : '<div class="why" style="opacity:.6">No message attached.</div>') +
        (r.reason && r.reason !== 'chat' ? '<div class="why">Reason: ' + esc(r.reason) + '</div>' : '') +
        '<div class="acts"><button class="b gray" data-who="' + esc(r.target) + '">View ' + esc(r.target) + '</button>' +
        (r.resolved_at ? '<button class="b gray" data-reopen="' + r.id + '">Reopen</button>' : '<button class="b ok" data-resolve="' + r.id + '">✓ Mark as dealt with</button>') + '</div></div>';
    }).join('');
  }
  function renderReports(note) {
    var body = root.querySelector('.body');
    body.innerHTML = '<div class="tools" style="padding-top:12px"><input id="jgap-rq" placeholder="Search by player…" value="' + esc(rq) + '">' +
      '<select id="jgap-rf"><option value="open">Open</option><option value="done">Dealt with</option><option value="all">All reports</option></select>' +
      '<button class="b gray" data-rreload>↻ Refresh</button></div><div class="list">' + (note ? '<div class="msg">' + note + '</div>' : repList()) + '</div>';
    body.querySelector('#jgap-rf').value = rfilter;
  }
  function loadReports() {
    if (rbusy) return; rbusy = true; if (view === 'reports') renderReports('Loading reports…');
    call({ action: 'admin_reports' }).then(function (d) {
      rbusy = false;
      if (d.reports) { reports = d.reports; tabs(); if (view === 'reports') renderReports(); }
      else if (view === 'reports') renderReports(esc(d._status === 401 ? 'The server did not accept your admin sign-in. Sign in again.' : d.error || 'Could not load reports.'));
    });
  }
  // ---------- Games: settings for online games. Dole Simulator's server checks the admin sign-in on every request ----------
  var DOLE = 'https://dole-simulator.johnnygames.workers.dev';
  var estates = null, est = null, folk = null, gamt = 1000;
  function dole(body) {
    body.cred = window.JG_ADMIN_PASSWORD || '';
    return fetch(DOLE + '/admin', { method: 'POST', body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok && !d.error) d.error = 'The game server said no.'; return d; }); })
      .catch(function () { return { error: 'Could not reach the game server.' }; });
  }
  function gmsg(t, bad) { var m = doc.getElementById('jgap-gmsg'); if (m) { m.textContent = t; m.style.color = bad ? '#ff8a80' : '#9ff5bd'; } }
  function estList() {
    if (!estates) return '<div class="msg">Loading estates…</div>';
    return estates.map(function (s) {
      var n = s.w.slice(1), shut = s.open === false;
      return '<div class="rep"><div class="h"><b style="flex:1">Estate ' + esc(n) + '</b><small>' + (shut ? '🔒 Shut down' : num(s.n) + ' / ' + num(s.max) + ' playing') + '</small></div>' +
        '<div class="acts"><button class="b gray" data-gplayers="' + esc(s.w) + '">👥 Players</button><button class="b' + (shut ? ' ok' : '') + '" data-gset="' + esc(s.w) + '" data-open="' + (shut ? 1 : 0) + '">' + (shut ? 'Reopen' : 'Shut down') + '</button></div></div>';
    }).join('');
  }
  function folkList() {
    if (!est) return '';
    var head = '<div style="display:flex;align-items:center;gap:8px;margin:18px 0 10px;flex-wrap:wrap"><h4 style="margin:0;flex:1">Players on estate ' + esc(est.slice(1)) + '</h4>' +
      '<input id="jgap-gamt" type="number" min="1" max="100000" value="' + gamt + '" aria-label="Amount to add" style="width:110px"><button class="b gray" data-gforgive="0">Forgive all debt</button></div>';
    if (!folk) return head + '<div class="msg">Loading players…</div>';
    if (!folk.length) return head + '<div class="msg">Nobody is on this estate right now.</div>';
    return head + folk.map(function (p) {
      return '<div class="rep"><div class="h"><b style="flex:1">' + esc(p[1]) + '</b><small>€' + num(p[2]) + ' pocket · €' + num(p[3]) + ' stash · ' + (p[4] ? 'owes €' + num(p[4]) : 'no debt') + '</small></div>' +
        '<div class="acts"><button class="b ok" data-ggive="' + p[0] + '">💶 Add money</button><button class="b gray" data-gforgive="' + p[0] + '"' + (p[4] ? '' : ' disabled') + '>Forgive debt</button></div></div>';
    }).join('');
  }
  function renderGames() {
    root.querySelector('.body').innerHTML = '<div class="det"><div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><h3 style="flex:1">Dole Simulator</h3><button class="b gray" data-greload>↻ Refresh</button></div>' +
      '<div id="jgap-gmsg" style="margin-bottom:8px"></div><div id="jgap-gest">' + estList() + '</div><div id="jgap-gfolk">' + folkList() + '</div></div>';
  }
  function paint() {
    if (view !== 'games') return;
    var a = doc.getElementById('jgap-gest'), b = doc.getElementById('jgap-gfolk');
    if (a) a.innerHTML = estList(); if (b) b.innerHTML = folkList();
  }
  function loadEstates() {
    fetch(DOLE + '/servers', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) { estates = d.servers || []; paint(); })
      .catch(function () { gmsg('Could not reach the game server.', true); });
  }
  function act(a, id) {
    var w = est;
    dole({ w: w, act: a, id: id, n: gamt }).then(function (d) {
      if (w !== est) return;
      if (!d.players) return gmsg(d.error || 'That did not work.', true);
      folk = d.players; gmsg(''); paint();
    });
  }
  function gameClick(t) {
    if (t.closest('[data-greload]')) { loadEstates(); if (est) act('list'); return true; }
    var s = t.closest('[data-gset]');
    if (s) {
      var open = s.getAttribute('data-open') === '1', w = s.getAttribute('data-gset');
      if (!open && !confirm('Shut down estate ' + w.slice(1) + '? Everyone on it is kicked off until you reopen it.')) return true;
      s.disabled = true;
      dole({ w: w, open: open }).then(function (d) { if (d.error) gmsg(d.error, true); else gmsg(''); loadEstates(); if (est === w) act('list'); });
      return true;
    }
    var p = t.closest('[data-gplayers]'); if (p) { est = p.getAttribute('data-gplayers'); folk = null; paint(); act('list'); return true; }
    var g = t.closest('[data-ggive]'); if (g) { act('give', +g.getAttribute('data-ggive')); return true; }
    var f = t.closest('[data-gforgive]'); if (f) { act('forgive', +f.getAttribute('data-gforgive')); return true; }
    return false;
  }
  // ---------- Announcements: a pop-up every signed-in player sees once, next time they open Johnny Games ----------
  function live(a) { return !a.ended_at && Date.parse(a.expires_at) > Date.now(); }
  function left(t) {
    var s = (Date.parse(t) - Date.now()) / 1000; if (s <= 0) return 'ended';
    if (s < 3600) return Math.ceil(s / 60) + 'm left'; if (s < 86400) return Math.round(s / 3600) + 'h left'; return Math.round(s / 86400) + 'd left';
  }
  function annList() {
    if (!anns) return '<div class="msg">Loading announcements…</div>';
    if (!anns.length) return '<div class="msg">No announcements yet.</div>';
    return anns.map(function (a) {
      var on = live(a);
      return '<div class="rep' + (on ? '' : ' done') + '"><div class="h"><b>' + esc(a.title || 'Announcement') + '</b>' +
        '<small>by ' + esc(a.created_by || 'admin') + ' · ' + ago(a.created_at) + ' · seen by ' + num(a.seen) + ' player' + (a.seen === 1 ? '' : 's') + '</small>' +
        (on ? '<span class="tag ok">Live · ' + left(a.expires_at) + '</span>' : '<span class="tag">' + (a.ended_at ? 'Ended early' : 'Finished') + '</span>') + '</div>' +
        '<q style="border-left-color:#4f6bff">' + esc(a.message) + '</q>' +
        (on ? '<div class="acts"><button class="b" data-aend="' + a.id + '">End it now</button></div>' : '') + '</div>';
    }).join('');
  }
  function renderAnn(note) {
    var body = root.querySelector('.body');
    body.innerHTML = '<div class="det"><div class="banf" style="background:#18233a"><b>📢 New announcement</b>' +
      '<small style="opacity:.75">Every signed-in player gets it as a pop-up the next time they open Johnny Games (straight away if they\'re on now, within 5 minutes). Once they close it, it never shows again for them, on any device.</small>' +
      '<div class="r"><input id="jgap-at" maxlength="80" placeholder="Title (optional)"></div>' +
      '<textarea id="jgap-am" maxlength="1000" rows="4" placeholder="Your message" style="background:#0e1220;border:1px solid #2c3350;color:#eef;border-radius:10px;padding:9px 11px;font:inherit;resize:vertical"></textarea>' +
      '<div class="r"><select id="jgap-ah"><option value="6">Lasts 6 hours</option><option value="24">Lasts 1 day</option><option value="72" selected>Lasts 3 days</option><option value="168">Lasts 7 days</option><option value="720">Lasts 30 days</option></select>' +
      '<button class="b ok" data-asend>Send to everyone</button></div><small style="opacity:.7">Players who don\'t log on before it runs out won\'t see it.</small><div id="jgap-amsg"></div></div>' +
      '<div style="display:flex;align-items:center;gap:8px;margin:18px 0 10px"><h4 style="margin:0;flex:1">Sent announcements</h4><button class="b gray" data-areload>↻ Refresh</button></div>' +
      '<div id="jgap-alist">' + (note ? '<div class="msg">' + note + '</div>' : annList()) + '</div></div>';
  }
  function loadAnn() {
    if (abusy) return; abusy = true;
    call({ action: 'admin_announcements' }).then(function (d) {
      abusy = false;
      if (d.announcements) anns = d.announcements;
      var l = root && root.querySelector('#jgap-alist');
      if (l && view === 'announce') l.innerHTML = d.announcements ? annList() : '<div class="msg">' + esc(d._status === 401 ? 'The server did not accept your admin sign-in. Sign in again.' : d.error || 'Could not load announcements.') + '</div>';
    });
  }
  function annMsg(t, bad) { var m = doc.getElementById('jgap-amsg'); if (m) { m.textContent = t; m.style.color = bad ? '#ff8a80' : '#9ff5bd'; } }
  function showPlayer(name) {
    view = 'players'; sel = name; tabs();
    if (!users.length) { load(); return; }
    render(); var det = root.querySelector('.det'); if (det) det.scrollTop = 0;
  }

  function render(note) {
    if (!root) return;
    if (view === 'reports') return renderReports(note);
    if (view === 'announce') return renderAnn(note);
    if (view === 'games') return renderGames();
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
      else render(esc(d._status === 401 ? 'The server did not accept your admin sign-in. Sign in again.' : d.error || 'Could not load players.'));
    });
  }
  function setMsg(t, bad) { var m = doc.getElementById('jgap-msg'); if (m) { m.textContent = t; m.style.color = bad ? '#ff8a80' : '#9ff5bd'; } }
  function onClick(e) {
    var t = e.target;
    if (t === root || t.closest('[data-close]')) return close();
    var vb = t.closest('[data-view]'); if (vb) { view = vb.getAttribute('data-view'); if (view === 'players') sel = null; tabs(); render(); if (view === 'reports' && !reports) loadReports(); if (view === 'announce') loadAnn(); if (view === 'games') { loadEstates(); if (est) act('list'); } return; }
    if (view === 'games' && gameClick(t)) return;
    if (t.closest('[data-rreload]')) return loadReports();
    if (t.closest('[data-areload]')) return loadAnn();
    var as = t.closest('[data-asend]');
    if (as) {
      var at = doc.getElementById('jgap-at').value.trim(), am = doc.getElementById('jgap-am').value.trim(), ah = +doc.getElementById('jgap-ah').value;
      if (!am) return annMsg('Write a message first.', true);
      if (!confirm('Send this announcement to every player?')) return;
      as.disabled = true; annMsg('Sending…');
      call({ action: 'admin_announce', title: at, message: am, hours: ah }).then(function (d) {
        as.disabled = false;
        if (!d.ok) return annMsg(d.error || 'Could not send.', true);
        anns = [d.announcement].concat(anns || []);
        doc.getElementById('jgap-at').value = ''; doc.getElementById('jgap-am').value = '';
        annMsg('📢 Sent. Players will see it next time they open Johnny Games.');
        var l = doc.getElementById('jgap-alist'); if (l) l.innerHTML = annList();
      });
      return;
    }
    var ae = t.closest('[data-aend]');
    if (ae) {
      if (!confirm('End this announcement? Players who haven\'t seen it yet won\'t get it.')) return;
      var aid = +ae.getAttribute('data-aend'); ae.disabled = true;
      call({ action: 'admin_announce_end', id: aid }).then(function (d) {
        if (!d.ok) { ae.disabled = false; alert(d.error || 'Could not end it.'); return; }
        (anns || []).forEach(function (a) { if (a.id === aid) a.ended_at = new Date().toISOString(); });
        var l = doc.getElementById('jgap-alist'); if (l) l.innerHTML = annList();
      });
      return;
    }
    var ro = t.closest('[data-reports-of]'); if (ro) { view = 'reports'; rq = ro.getAttribute('data-reports-of').toLowerCase(); rfilter = 'all'; tabs(); render(); if (!reports) loadReports(); return; }
    var who = t.closest('[data-who]'); if (who) return showPlayer(who.getAttribute('data-who'));
    var rs = t.closest('[data-resolve],[data-reopen]');
    if (rs) {
      var reopen = rs.hasAttribute('data-reopen'), id = +(rs.getAttribute(reopen ? 'data-reopen' : 'data-resolve'));
      rs.disabled = true;
      call({ action: 'admin_report_resolve', id: id, reopen: reopen }).then(function (d) {
        if (!d.ok) { rs.disabled = false; alert(d.error || 'Could not update that report.'); return; }
        (reports || []).forEach(function (r) { if (r.id === id) { r.resolved_at = reopen ? null : new Date().toISOString(); r.resolved_by = reopen ? null : (window.JG_ADMIN_ACCOUNT || 'admin'); } });
        // keep the Players list's open-report counts in step
        users.forEach(function (u) { u.reports = (reports || []).filter(function (r) { return r.target === u.username && !r.resolved_at; }).length; });
        tabs(); render();
      });
      return;
    }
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
    var cp = t.closest('[data-copy]');
    if (cp) {
      var tp = resets[name]; if (!tp) return;
      var done = function () { cp.textContent = 'Copied ✓'; setTimeout(function () { cp.textContent = 'Copy'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tp).then(done, function () { var c = doc.getElementById('jgap-temp'); if (c) { var rg = doc.createRange(); rg.selectNodeContents(c); var s = getSelection(); s.removeAllRanges(); s.addRange(rg); } });
      else { var c2 = doc.getElementById('jgap-temp'); if (c2) { var rg2 = doc.createRange(); rg2.selectNodeContents(c2); var s2 = getSelection(); s2.removeAllRanges(); s2.addRange(rg2); } }
      return;
    }
    var pr = t.closest('[data-pwreset]');
    if (pr) {
      if (!confirm('Reset ' + name + '\'s password? They will be signed out everywhere, their old password stops working, and they will get a temporary one to change at their next login.')) return;
      var rm = function (x, bad) { var m = doc.getElementById('jgap-rmsg'); if (m) { m.textContent = x; m.style.color = bad ? '#ff8a80' : '#9ff5bd'; } };
      pr.disabled = true; rm('Resetting…');
      call({ action: 'admin_reset_password', username: name }).then(function (d) {
        if (!d.ok) { pr.disabled = false; return rm(d.error || 'Could not reset the password.', true); }
        resets[name] = d.password;
        users.forEach(function (u) { if (u.username === name) { u.must_change = true; u.online = false; u.playing = null; } });
        render();
      });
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
  function open(which) {
    if (!window.JG_ADMIN_PASSWORD) { alert('Use Admin login in Settings first.'); return; }
    if (!root) {
      var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
      root = doc.createElement('div'); root.id = 'jgap';
      root.innerHTML = '<div class="box" role="dialog" aria-label="Admin"><header><h2>🛡️ Admin</h2><div class="vt"></div><button class="x" data-close aria-label="Close">✕</button></header><div class="body" style="flex:1;display:flex;flex-direction:column;min-height:0"></div></div>';
      doc.body.appendChild(root);
      root.addEventListener('click', onClick);
      root.addEventListener('input', function (e) { if (e.target.id === 'jgap-gamt') { gamt = Math.floor(+e.target.value) || 0; return; } if (e.target.id === 'jgap-rq') { rq = e.target.value.trim().toLowerCase(); var rl = root.querySelector('.list'); if (rl) rl.innerHTML = repList(); return; } if (e.target.id === 'jgap-q') { q = e.target.value.trim().toLowerCase(); var l = root.querySelector('.list'); if (l) l.innerHTML = rows(); } });
      root.addEventListener('change', function (e) { if (e.target.id === 'jgap-rf') { rfilter = e.target.value; var rl = root.querySelector('.list'); if (rl) rl.innerHTML = repList(); return; } if (e.target.id === 'jgap-f') { filter = e.target.value; var l = root.querySelector('.list'); if (l) l.innerHTML = rows(); } });
    }
    view = which === 'reports' || which === 'announce' ? which : 'players'; sel = null; rq = ''; rfilter = 'open';
    root.classList.add('open'); doc.addEventListener('keydown', esc_); tabs();
    load(); loadReports(); if (view === 'announce') loadAnn();
  }
  window.JGAdminPanel = { open: open, _set: function (u) { users = u; render(); } };
})();
