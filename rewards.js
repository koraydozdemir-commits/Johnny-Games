/* Johnny Games: in-game milestone rewards.
   Games pay out Johnny Bucks when you hit milestones (e.g. baking 1 million cookies).
   It can't be farmed:
   - every milestone pays once, ever (saved with your coins, so it syncs to your account)
   - each game has a fixed total it can ever pay
   - game rewards are capped per day; anything over the cap waits until tomorrow
   - at most one milestone pays every 20 seconds, and only after a minute of play
   - Cookie Clicker stops paying if the game marks you as a cheater
   - play-time rewards only count minutes where you are actually touching the game

   Each game has snap(win) that returns its stats (or a Promise of them), read from
   the game itself or from its save (localStorage / IndexedDB, same site as us).
   Each track then reads one number out of that snapshot. */
(function () {
  'use strict';
  var DAILY_CAP = 300;          // max Johnny Bucks per day from game milestones
  var WARMUP_MS = 60000;        // play this long before the first payout
  var GAP_MS = 20000;           // min time between two payouts
  var POLL_MS = 5000;
  var IDLE_MS = 60000;          // play-time stops counting after a minute without input

  // ---------- helpers ----------
  function fmt(n) {
    var u = [[1e21, ' sextillion'], [1e18, ' quintillion'], [1e15, ' quadrillion'], [1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million'], [1e3, 'K']];
    for (var i = 0; i < u.length; i++) if (n >= u[i][0]) return (n / u[i][0]).toLocaleString(undefined, { maximumFractionDigits: 1 }) + u[i][1];
    return n.toLocaleString();
  }
  function num(v) { // plain numbers, numeric strings and break_infinity Decimals
    if (v == null || v === false) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v === 'string') { var f = parseFloat(v); return isFinite(f) ? f : null; }
    if (typeof v.toNumber === 'function') { var n = v.toNumber(); return isFinite(n) ? n : Number.MAX_VALUE; }
    return null;
  }
  function evalIn(win, expr) { try { return win.eval(expr); } catch (e) { return null; } }
  function sum(o, keys) { return keys.reduce(function (s, k) { return s + (num(o[k]) || 0); }, 0); }
  function deepMax(v) { // biggest number anywhere inside v
    if (typeof v === 'number') return v < 1e6 ? v : 0;
    if (typeof v === 'string') { try { return deepMax(JSON.parse(v)); } catch (e) { return num(v) || 0; } }
    if (v && typeof v === 'object') { var m = 0; for (var k in v) if (!/id$/i.test(k)) m = Math.max(m, deepMax(v[k])); return m < 1e6 ? m : 0; }
    return 0;
  }
  function idbOpen(name) {
    return new Promise(function (res) {
      try {
        var q = indexedDB.open(name);
        q.onupgradeneeded = function () { q.transaction.abort(); res(null); }; // doesn't exist: don't create it
        q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  function idbAll(db, store) {
    return new Promise(function (res) {
      try {
        var st = db.transaction(store).objectStore(store), ks, vs, done = function () { if (ks && vs) res(ks.map(function (k, i) { return [k, vs[i]]; })); };
        var a = st.getAllKeys(); a.onsuccess = function () { ks = a.result; done(); }; a.onerror = function () { res([]); };
        var b = st.getAll(); b.onsuccess = function () { vs = b.result; done(); };
      } catch (e) { res([]); }
    });
  }
  // a file saved by a Unity WebGL game, by path pattern (all Unity games share /idbfs)
  function unityFile(re) {
    return idbOpen('/idbfs').then(function (db) {
      if (!db) return null;
      return idbAll(db, 'FILE_DATA').then(function (rows) {
        db.close(); var best = null;
        rows.forEach(function (r) { if (re.test(r[0]) && r[1] && r[1].contents && (!best || r[1].timestamp > best.timestamp)) best = r[1]; });
        return best && best.contents;
      });
    });
  }
  // a value saved with Construct 3's "Local Storage" plugin
  function c3Value(key) {
    return (indexedDB.databases ? indexedDB.databases() : Promise.resolve([])).then(function (dbs) {
      var d = dbs.filter(function (x) { return /^c3-localstorage-/.test(x.name); })[0]; if (!d) return null;
      return idbOpen(d.name).then(function (db) {
        if (!db) return null;
        return idbAll(db, 'keyvaluepairs').then(function (rows) {
          db.close(); var row = rows.filter(function (r) { return r[0] === key; })[0]; if (!row) return null;
          var v = row[1]; try { v = JSON.parse(v); } catch (e) {}
          return v && v.data ? v.data : v;
        });
      });
    });
  }
  // tiny BSON reader (Subway Surfers saves are BSON)
  function bson(b, o) {
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = {}, end = o + dv.getInt32(o, true); o += 4;
    function cstr() { var s = o; while (b[o]) o++; var r = new TextDecoder().decode(b.subarray(s, o)); o++; return r; }
    while (o < end - 1) {
      var t = b[o++], k = cstr(), v;
      if (t === 0x10) { v = dv.getInt32(o, true); o += 4; }
      else if (t === 0x12 || t === 0x09 || t === 0x11) { v = Number(dv.getBigInt64(o, true)); o += 8; }
      else if (t === 0x01) { v = dv.getFloat64(o, true); o += 8; }
      else if (t === 0x02) { var l = dv.getInt32(o, true); v = new TextDecoder().decode(b.subarray(o + 4, o + 3 + l)); o += 4 + l; }
      else if (t === 0x03 || t === 0x04) { var len = dv.getInt32(o, true); v = bson(b, o); if (t === 0x04) v = Object.keys(v).map(function (x) { return v[x]; }); o += len; }
      else if (t === 0x08) { v = !!b[o]; o += 1; }
      else if (t === 0x0A) v = null;
      else break; // unknown type: stop rather than misread
      out[k] = v;
    }
    return out;
  }
  function ini(text) { // GameMaker ini files
    var o = {}; String(text || '').split(/\r?\n/).forEach(function (l) { var m = l.match(/^\s*([^=\[\]]+?)\s*=\s*["']?(.*?)["']?\s*$/); if (m) o[m[1]] = m[2]; });
    return o;
  }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // ---------- the games ----------
  // track: [id, label, read(snapshot) -> number|null, [[threshold, reward], ...], name(threshold) -> text]
  var GAMES = {
    'Cookie Clicker': {
      icon: '🍪',
      blocked: function (w) { // the game's own "you used cheats" achievement
        var a = w.Game && w.Game.Achievements && w.Game.Achievements['Cheated cookies taste awful'];
        return !!(a && a.won);
      },
      snap: function (w) { var G = w.Game; return G && G.ready ? { baked: num(G.cookiesEarned) + (num(G.cookiesReset) || 0), resets: num(G.resets) } : null; },
      tracks: [
        ['baked', 'Cookies baked (all time)', function (s) { return s.baked; },
          [[1e3, 10], [1e5, 15], [1e6, 25], [1e8, 35], [1e9, 50], [1e11, 60], [1e12, 75], [1e15, 100], [1e18, 125], [1e21, 150]],
          function (n) { return fmt(n) + ' cookies'; }],
        ['ascend', 'Ascensions', function (s) { return s.resets; }, [[1, 50], [5, 75], [10, 100]],
          function (n) { return n === 1 ? 'Ascend once' : 'Ascend ' + n + ' times'; }]
      ]
    },
    'Johnny Shooter': {
      icon: '🔫',
      snap: function () {
        var d = null; try { d = JSON.parse(ls('jg_shooter_v1') || 'null'); } catch (e) {}
        return d && typeof d === 'object' ? { kills: num(d.kills) || 0, wins: num(d.wins) || 0, heads: num(d.heads) || 0, streak: num(d.streak) || 0 } : null;
      },
      tracks: [
        ['kills', 'Eliminations', function (s) { return s.kills; }, [[10, 10], [50, 20], [150, 30], [400, 50]],
          function (n) { return 'Get ' + n + ' eliminations'; }],
        ['wins', 'Matches won', function (s) { return s.wins; }, [[1, 20], [5, 30], [20, 50]],
          function (n) { return n === 1 ? 'Win a match' : 'Win ' + n + ' matches'; }],
        ['heads', 'Headshot eliminations', function (s) { return s.heads; }, [[25, 15], [100, 30]],
          function (n) { return n + ' headshot eliminations'; }],
        ['streak', 'Best killstreak', function (s) { return s.streak; }, [[3, 10], [5, 20], [7, 30]],
          function (n) { return 'Get ' + n + ' eliminations in a row'; }]
      ]
    },
    'Johnny Lockdown': {
      icon: '🚨',
      snap: function () {
        var d = null; try { d = JSON.parse(ls('jg_lockdown_v1') || 'null'); } catch (e) {}
        return d && typeof d === 'object' ? { esc: num(d.escapes) || 0, arr: num(d.arrests) || 0 } : null;
      },
      tracks: [
        ['esc', 'Prison escapes', function (s) { return s.esc; }, [[1, 10], [5, 20], [25, 40]],
          function (n) { return n === 1 ? 'Escape the prison' : 'Escape ' + n + ' times'; }],
        ['arr', 'Arrests as a guard', function (s) { return s.arr; }, [[1, 10], [10, 20], [50, 40]],
          function (n) { return n === 1 ? 'Arrest someone' : 'Make ' + n + ' arrests'; }]
      ]
    },
    'Johnny Powers': {
      icon: '⚡',
      snap: function () {
        var d = null; try { d = JSON.parse(ls('jg_powers_v1') || 'null'); } catch (e) {}
        return d && typeof d === 'object' ? { q: num(d.quest) || 0, a: num(d.awaken) || 0 } : null;
      },
      tracks: [
        ['q', 'Training goals', function (s) { return s.q; }, [[3, 10], [8, 20], [12, 40]],
          function (n) { return 'Finish ' + n + ' goals'; }],
        ['a', 'Awakenings', function (s) { return s.a; }, [[1, 30]],
          function () { return 'Awaken once'; }]
      ]
    },
    'Dole Simulator': {
      icon: '📮',
      snap: function () {
        var d = null; try { d = JSON.parse(ls('jg_dole_v1') || 'null'); } catch (e) {}
        if (!d || typeof d !== 'object') return null;
        var st = d.stats || {};
        return { dole: num(st.dole) || 0, kg: num(st.kg) || 0, esc: num(st.esc) || 0, bikes: num(st.bikes) || 0, suk: (num(d.own) || 0) & 4 ? 1 : 0, wh: num(st.wh) || 0, jobs: num(st.jobs) || 0, deals: num(st.deals) || 0, won: num(st.won) || 0, robs: num(st.robs) || 0 };
      },
      tracks: [
        ['dole', 'Dole days collected', function (s) { return s.dole; }, [[1, 10], [10, 25], [30, 40]],
          function (n) { return n === 1 ? 'Collect your dole' : 'Collect your dole ' + n + ' times'; }],
        ['kg', 'Copper sold', function (s) { return s.kg; }, [[50, 10], [500, 25], [2000, 40]],
          function (n) { return 'Sell ' + n + ' kg of copper'; }],
        ['suk', 'Suk-Kon owned', function (s) { return s.suk; }, [[1, 30]],
          function () { return 'Buy a Suk-Kon'; }],
        ['bikes', 'Bikes nicked', function (s) { return s.bikes; }, [[1, 10], [10, 25]],
          function (n) { return n === 1 ? 'Cut a lock and nick a bike' : 'Nick ' + n + ' bikes'; }],
        ['esc', 'Got away from the Gardaí', function (s) { return s.esc; }, [[1, 15]],
          function () { return 'Lose the Gardaí'; }],
        ['jobs', 'Community odd jobs', function (s) { return s.jobs; }, [[1, 10], [10, 20]],
          function (n) { return n === 1 ? 'Do an odd job for the scheme' : 'Do ' + n + ' odd jobs'; }],
        ['deals', 'Packages shifted', function (s) { return s.deals; }, [[5, 10], [30, 25]],
          function (n) { return 'Shift ' + n + ' packages'; }],
        ['won', 'Won on the horses (€)', function (s) { return s.won; }, [[100, 10], [2000, 25]],
          function (n) { return 'Win €' + n + ' on the bookies or Sulky Sunday'; }],
        ['robs', 'Tills robbed', function (s) { return s.robs; }, [[3, 10]],
          function (n) { return 'Rob ' + n + ' tills'; }],
        ['wh', 'Best wheelie (seconds)', function (s) { return s.wh; }, [[5, 10], [15, 20]],
          function (n) { return 'Hold a ' + n + ' second wheelie'; }]
      ]
    },
    'Johnny Disaster': {
      icon: '🌪️',
      snap: function () {
        var d = null; try { d = JSON.parse(ls('jg_disaster_v1') || 'null'); } catch (e) {}
        return d && typeof d === 'object' ? { surv: num(d.surv) || 0, best: num(d.best) || 0, dbl: num(d.double) || 0 } : null;
      },
      tracks: [
        ['surv', 'Disasters survived', function (s) { return s.surv; }, [[1, 10], [10, 20], [50, 30], [150, 50]],
          function (n) { return n === 1 ? 'Survive a disaster' : 'Survive ' + n + ' disasters'; }],
        ['best', 'Best survival streak', function (s) { return s.best; }, [[3, 15], [7, 30]],
          function (n) { return 'Survive ' + n + ' rounds in a row'; }],
        ['dbl', 'Double disasters survived', function (s) { return s.dbl; }, [[1, 20]],
          function () { return 'Survive a double disaster'; }]
      ]
    },
    'Football Manager': {
      icon: '⚽',
      snap: function (w) {
        return { money: num(evalIn(w, 'typeof game!=="undefined"&&game.init&&game.money')),
          div: num(evalIn(w, 'typeof game!=="undefined"&&game.init&&game.team&&game.team.divisionRank')) };
      },
      tracks: [
        ['money', 'Money in the bank', function (s) { return s.money; }, [[1e5, 10], [1e6, 20], [1e7, 30], [1e9, 50], [1e12, 75], [1e15, 100]],
          function (n) { return 'Have $' + fmt(n); }],
        ['div', 'Promotions', function (s) { return s.div; }, [[1, 25], [3, 40], [5, 60], [7, 80], [9, 120]],
          function (n) { return n === 9 ? 'Reach the top division' : 'Get promoted ' + n + ' time' + (n > 1 ? 's' : ''); }]
      ]
    },
    'Hill Climb Racing': {
      icon: '🚙',
      snap: function () {
        var raw = ls('HCR_LITE_SAVE'); if (!raw) return null;
        var d; try { d = JSON.parse(atob(raw)); } catch (e) { try { d = JSON.parse(raw); } catch (_) { return null; } }
        var ups = 0;
        (d.vehicles || []).forEach(function (v) {
          try { v = typeof v === 'string' ? JSON.parse(v) : v; (v.upgrades || []).forEach(function (u) { u = typeof u === 'string' ? JSON.parse(u) : u; ups += Math.max(0, (num(u.level) || 1) - 1); }); } catch (e) {}
        });
        return { coins: num(d.coins), stages: (d.stages || []).length, cars: (d.vehicles || []).length, ups: ups, best: deepMax(d.stageHiscores || []) };
      },
      tracks: [
        ['best', 'Best distance', function (s) { return s.best; }, [[500, 15], [1000, 25], [2500, 40], [5000, 60], [10000, 80]],
          function (n) { return 'Drive ' + fmt(n) + ' m'; }],
        ['coins', 'Coins in the bank', function (s) { return s.coins; }, [[1e4, 15], [1e5, 30], [1e6, 50]],
          function (n) { return 'Have ' + fmt(n) + ' coins'; }],
        ['ups', 'Upgrades bought', function (s) { return s.ups; }, [[5, 15], [15, 30], [30, 50]],
          function (n) { return 'Buy ' + n + ' upgrades'; }],
        ['stages', 'Stages unlocked', function (s) { return s.stages; }, [[2, 20], [4, 40]],
          function (n) { return 'Unlock ' + n + ' stages'; }],
        ['cars', 'Vehicles unlocked', function (s) { return s.cars; }, [[2, 20], [4, 40]],
          function (n) { return 'Own ' + n + ' vehicles'; }]
      ]
    },
    'Zombie Rush': {
      icon: '🧟',
      snap: function () {
        return c3Value('ZombieRush').then(function (d) {
          if (!d || typeof d !== 'object') return null;
          var skills = ['Critical', 'Headshot', 'Multishot', 'Piercing', 'Bounce', 'Rage', 'Electric', 'Exploding', 'Endurance', 'Regen', 'Vampire', 'Barrier', 'Barrel', 'Tesla', 'Beartrap', 'Mine', 'Saw', 'Grenade', 'Molotov', 'Missile', 'Drone', 'Turret', 'Campfire', 'Magnet'];
          return { skills: sum(d, skills), worlds: sum(d, ['World_Reaper', 'World_Angel', 'World_Chef']),
            hard: sum(d, ['World_Reaper_Hard', 'World_Angel_Hard', 'World_Chef_Hard']), chests: num(d.Chest_Collected), defense: num(d.Defense_Score) };
        });
      },
      tracks: [
        ['worlds', 'New worlds unlocked', function (s) { return s.worlds; }, [[1, 40], [2, 60], [3, 80]],
          function (n) { return 'Unlock ' + n + ' new world' + (n > 1 ? 's' : ''); }],
        ['hard', 'Hard worlds unlocked', function (s) { return s.hard; }, [[1, 50], [3, 100]],
          function (n) { return 'Unlock ' + n + ' hard world' + (n > 1 ? 's' : ''); }],
        ['skills', 'Skill upgrades', function (s) { return s.skills; }, [[5, 15], [20, 30], [50, 50]],
          function (n) { return n + ' skill upgrades'; }],
        ['chests', 'Chests collected', function (s) { return s.chests; }, [[5, 15], [25, 30]],
          function (n) { return 'Collect ' + n + ' chests'; }]
      ]
    },
    'Subway Surfers': {
      icon: '🛹',
      snap: function () {
        return unityFile(/\/Save\/cloud$/).then(function (b) {
          if (!b || b.length < 40) return null;
          var dv = new DataView(b.buffer, b.byteOffset, b.byteLength), o = 4 + dv.getInt32(0, true) + 4; // header, hash, then the BSON document
          var d; try { d = bson(b, o); } catch (e) { return null; }
          return { high: num(d.highScore), missions: num(d.missionSetCompletedCount), chars: (d.unlockedCharacters || []).length, boards: (d.unlockedBoards || []).length };
        });
      },
      tracks: [
        ['high', 'High score', function (s) { return s.high; }, [[1e4, 10], [5e4, 20], [1e5, 30], [5e5, 50], [1e6, 75], [5e6, 100]],
          function (n) { return 'Score ' + fmt(n); }],
        ['missions', 'Mission sets completed', function (s) { return s.missions; }, [[1, 15], [5, 30], [10, 50], [25, 75]],
          function (n) { return 'Complete ' + n + ' mission set' + (n > 1 ? 's' : ''); }],
        ['chars', 'Characters unlocked', function (s) { return s.chars; }, [[2, 20], [5, 40]],
          function (n) { return 'Unlock ' + n + ' characters'; }],
        ['boards', 'Hoverboards unlocked', function (s) { return s.boards; }, [[2, 20], [5, 40]],
          function (n) { return 'Own ' + n + ' hoverboards'; }]
      ]
    },
    'Retro Bowl': {
      icon: '🏈',
      snap: function () { // up to 5 career slots: take the best one
        var best = null;
        ['savedata.ini', 'savedata2.ini', 'savedata3.ini', 'savedata4.ini', 'savedata5.ini'].forEach(function (f) {
          var d = ini(ls('RetroBowl.0.' + f)); if (!d.year) return;
          var s = { seasons: Math.max(0, (num(d.year) || 0) - (num(d.start_year) || num(d.year))), fans: num(d.fans) || 0,
            fac: Math.max(0, sum(d, ['facility_stadium', 'facility_training', 'facility_rehab']) - 3) };
          if (!best) best = s; else for (var k in s) best[k] = Math.max(best[k], s[k]);
        });
        return best;
      },
      tracks: [
        ['seasons', 'Seasons played', function (s) { return s.seasons; }, [[1, 25], [3, 40], [5, 60], [10, 100]],
          function (n) { return 'Finish ' + n + ' season' + (n > 1 ? 's' : ''); }],
        ['fans', 'Fan rating', function (s) { return s.fans; }, [[50, 20], [75, 40], [100, 60]],
          function (n) { return 'Reach ' + n + ' fans'; }],
        ['fac', 'Facility upgrades', function (s) { return s.fac; }, [[3, 25], [8, 50]],
          function (n) { return 'Upgrade facilities ' + n + ' times'; }]
      ]
    }
  };
  // These games keep their money inside compiled Unity code the site can't read,
  // so they reward real play time instead (only minutes where you touched the game).
  [['Burrito Bison', '🌯'], ['Sort the Court', '👑'], ['Grow A Garden', '🌱']].forEach(function (g) {
    GAMES[g[0]] = {
      icon: g[1], playtime: true,
      snap: function () { var r = R(); return { min: r && r.time ? (r.time[g[0]] || 0) / 60000 : 0 }; },
      tracks: [['time', 'Active play time', function (s) { return s.min; }, [[10, 10], [30, 20], [60, 30], [120, 40], [300, 60]],
        function (n) { return n < 60 ? 'Play for ' + n + ' minutes' : 'Play for ' + n / 60 + ' hour' + (n > 60 ? 's' : ''); }]]
    };
  });

  function maxFor(g) { return GAMES[g].tracks.reduce(function (s, t) { return s + t[3].reduce(function (a, m) { return a + m[1]; }, 0); }, 0); }
  function mid(g, t, m) { return g + '|' + t[0] + '|' + m[0]; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function R() {
    var S = window.JGL && JGL.state; if (!S) return null;
    S.gr = S.gr || {}; S.gr.got = S.gr.got || {}; S.gr.time = S.gr.time || {};
    if (S.gr.day !== today()) { S.gr.day = today(); S.gr.dayPaid = 0; }
    return S.gr;
  }
  function paidToday() { var r = R(); return r ? r.dayPaid : 0; }

  // ---------- the watcher (only on the play page) ----------
  var game = new URLSearchParams(location.search).get('g') || '';
  var start = Date.now(), lastPay = 0, lastInput = 0, lastTick = Date.now(), busy = false, warned = {};
  function frameWin() { var f = document.querySelector('#wrap iframe'); try { return f && f.contentWindow && f.contentWindow.document && f.contentWindow; } catch (e) { return null; } }
  function watchInput(w) { // count touches/clicks/keys inside the game for play time
    try {
      if (!w || w.__jgInput) return; w.__jgInput = 1;
      ['pointerdown', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { w.addEventListener(ev, function () { lastInput = Date.now(); }, true); });
    } catch (e) {}
  }

  function pay(def, r, snap) {
    var now = Date.now();
    if (now - start < WARMUP_MS || now - lastPay < GAP_MS) return;
    for (var i = 0; i < def.tracks.length; i++) {
      var t = def.tracks[i], v = num(t[2](snap));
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
  function tick() {
    var def = GAMES[game], r = R(), w = frameWin(), now = Date.now(), dt = now - lastTick;
    lastTick = now;
    if (!def || !r || !w || !window.JGL.earn || busy) return;
    if (def.playtime) {
      watchInput(w);
      if (!document.hidden && now - lastInput < IDLE_MS && dt < POLL_MS * 3) { r.time[game] = (r.time[game] || 0) + dt; try { localStorage.setItem('jg_live_v1', JSON.stringify(JGL.state)); } catch (e) {} }
    }
    if (def.blocked && def.blocked(w)) {
      if (!warned.cheat) { warned.cheat = 1; JGL.toast('🚫', 'No Johnny Bucks from this save', 'Cheated saves can\'t earn game rewards'); }
      return;
    }
    if (now - start < WARMUP_MS || now - lastPay < GAP_MS) return;
    var s; try { s = def.snap(w); } catch (e) { return; }
    if (s && typeof s.then === 'function') {
      busy = true;
      s.then(function (v) { busy = false; if (v) pay(def, R(), v); }, function () { busy = false; });
    } else if (s) pay(def, r, s);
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
      out += '<details style="margin:10px 0"><summary style="cursor:pointer;font-weight:800;font-size:15px;padding:8px 0">' + def.icon + ' ' + g +
        ' <small style="color:#aaa6bd;font-weight:600">' + earned + ' / ' + maxFor(g) + (def.playtime ? ' · play time' : '') + '</small></summary><ul>' + rows + '</ul></details>';
    });
    return out;
  }
  window.JGRewards = { html: html, games: GAMES, dailyCap: DAILY_CAP };
})();
