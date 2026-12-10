/* Johnny Games: in-game milestone rewards.
   Games with a money system pay out Johnny Bucks when you hit milestones
   (e.g. baking 1 million cookies). It can't be farmed:
   - every milestone pays once, ever (saved with your coins, so it syncs to your account)
   - each game has a fixed total it can ever pay
   - game rewards are capped per day; anything over the cap waits until tomorrow
   - at most one milestone pays every 20 seconds, and only after a minute of play
   - Cookie Clicker stops paying if the game marks you as a cheater
   To add a game: add an entry to GAMES with a read(win) that returns a number. */
(function () {
  'use strict';
  var DAILY_CAP = 300;          // max Johnny Bucks per day from game milestones
  var WARMUP_MS = 60000;        // play this long before the first payout
  var GAP_MS = 20000;           // min time between two payouts
  var POLL_MS = 5000;

  function fmt(n) {
    var u = [[1e21, ' sextillion'], [1e18, ' quintillion'], [1e15, ' quadrillion'], [1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million'], [1e3, 'K']];
    for (var i = 0; i < u.length; i++) if (n >= u[i][0]) return (n / u[i][0]).toLocaleString(undefined, { maximumFractionDigits: 1 }) + u[i][1];
    return n.toLocaleString();
  }
  function num(v) { // plain numbers and break_infinity Decimals
    if (v == null) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v.toNumber === 'function') { var n = v.toNumber(); return isFinite(n) ? n : Number.MAX_VALUE; }
    return null;
  }
  function evalIn(win, expr) { try { return win.eval(expr); } catch (e) { return null; } }

  // track: [id, label shown in the list, read(win) -> number|null, [[threshold, reward], ...], unit(n) -> text]
  var GAMES = {
    'Cookie Clicker': {
      icon: '🍪',
      blocked: function (w) { // the game's own "you used cheats" achievement
        var a = w.Game && w.Game.Achievements && w.Game.Achievements['Cheated cookies taste awful'];
        return !!(a && a.won);
      },
      tracks: [
        ['baked', 'Cookies baked (all time)', function (w) {
          var G = w.Game; if (!G || !G.ready) return null;
          return num(G.cookiesEarned) + num(G.cookiesReset || 0);
        }, [[1e3, 10], [1e5, 15], [1e6, 25], [1e8, 35], [1e9, 50], [1e11, 60], [1e12, 75], [1e15, 100], [1e18, 125], [1e21, 150]],
        function (n) { return fmt(n) + ' cookies'; }],
        ['ascend', 'Ascensions', function (w) {
          var G = w.Game; if (!G || !G.ready) return null;
          return num(G.resets);
        }, [[1, 50], [5, 75], [10, 100]],
        function (n) { return n === 1 ? 'Ascend once' : 'Ascend ' + n + ' times'; }]
      ]
    },
    'Football Manager': {
      icon: '⚽',
      tracks: [
        ['money', 'Money in the bank', function (w) {
          return num(evalIn(w, 'typeof game!=="undefined"&&game.init&&game.money'));
        }, [[1e5, 10], [1e6, 20], [1e7, 30], [1e9, 50], [1e12, 75], [1e15, 100]],
        function (n) { return 'Have $' + fmt(n); }],
        ['div', 'Promotions', function (w) {
          return num(evalIn(w, 'typeof game!=="undefined"&&game.init&&game.team&&game.team.divisionRank'));
        }, [[1, 25], [3, 40], [5, 60], [7, 80], [9, 120]],
        function (n) { return n === 9 ? 'Reach the top division' : 'Get promoted ' + n + ' time' + (n > 1 ? 's' : ''); }]
      ]
    }
  };

  function maxFor(g) { return GAMES[g].tracks.reduce(function (s, t) { return s + t[3].reduce(function (a, m) { return a + m[1]; }, 0); }, 0); }
  function mid(g, t, m) { return g + '|' + t[0] + '|' + m[0]; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function R() {
    var S = window.JGL && JGL.state; if (!S) return null;
    S.gr = S.gr || {}; S.gr.got = S.gr.got || {};
    if (S.gr.day !== today()) { S.gr.day = today(); S.gr.dayPaid = 0; }
    return S.gr;
  }
  function paidToday() { var r = R(); return r ? r.dayPaid : 0; }

  // ---------- the watcher (only on the play page) ----------
  var game = new URLSearchParams(location.search).get('g') || '';
  var start = Date.now(), lastPay = 0, warned = {};
  function frameWin() { var f = document.querySelector('#wrap iframe'); try { return f && f.contentWindow && f.contentWindow.document && f.contentWindow; } catch (e) { return null; } }

  function tick() {
    var def = GAMES[game], r = R(), w = frameWin();
    if (!def || !r || !w || !window.JGL.earn) return;
    if (def.blocked && def.blocked(w)) {
      if (!warned.cheat) { warned.cheat = 1; JGL.toast('🚫', 'No Johnny Bucks from this save', 'Cheated saves can\'t earn game rewards'); }
      return;
    }
    var now = Date.now();
    if (now - start < WARMUP_MS || now - lastPay < GAP_MS) return;
    for (var i = 0; i < def.tracks.length; i++) {
      var t = def.tracks[i], v = t[2](w);
      if (v == null || isNaN(v)) continue;
      for (var j = 0; j < t[3].length; j++) {
        var m = t[3][j], id = mid(game, t, m);
        if (r.got[id] || v < m[0]) continue;
        if (r.dayPaid + m[1] > DAILY_CAP) {
          if (!warned.cap) { warned.cap = 1; JGL.toast('⏳', 'Daily game rewards maxed', 'You hit a milestone! Come back tomorrow to claim it'); }
          return;
        }
        r.got[id] = Date.now(); r.dayPaid += m[1]; lastPay = now;
        JGL.earn(m[1], def.icon + ' ' + game + ': ' + t[4](m[0]));
        return; // one per gap
      }
    }
  }
  if (/play\.html/i.test(location.pathname) && GAMES[game]) {
    setInterval(tick, POLL_MS);
    // reloading the game restarts the warm-up so a quick save import can't pay instantly
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#reload')) start = Date.now(); }, true);
  }

  // ---------- list for the Johnny Bucks menu ----------
  function html() {
    var r = R() || { got: {} }, out = '<p class="sub">Hit milestones in these games to earn Johnny Bucks. Each one pays once. Game rewards are capped at ' +
      DAILY_CAP + ' a day (' + Math.max(0, DAILY_CAP - paidToday()) + ' left today).</p>';
    Object.keys(GAMES).forEach(function (g) {
      var def = GAMES[g], earned = 0;
      var rows = def.tracks.map(function (t) {
        return t[3].map(function (m) {
          var on = r.got[mid(g, t, m)]; if (on) earned += m[1];
          return '<li class="' + (on ? '' : 'locked') + '"><span class="i">' + (on ? '✅' : def.icon) + '</span><div><b>' + t[4](m[0]) + '</b><small>' + t[1] + ' · +' + m[1] + ' ' + JGL.JB + '</small></div></li>';
        }).join('');
      }).join('');
      out += '<h3 style="margin:14px 0 8px;font-size:15px">' + def.icon + ' ' + g + ' <small style="color:#aaa6bd;font-weight:600">' + earned + ' / ' + maxFor(g) + '</small></h3><ul>' + rows + '</ul>';
    });
    return out;
  }
  window.JGRewards = { html: html, games: GAMES, dailyCap: DAILY_CAP };
})();
