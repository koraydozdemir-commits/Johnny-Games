/* Console shells: each theme gets its own home screen and pages, modelled on the real thing.
   PS4 function screen, Xbox 360 Metro dashboard, Roblox Xbox One app, the 2016 Roblox website,
   a Windows Vista-style glass taskbar for Frutiger Aero, and a GTA VI-style pause menu for Vice City. live.js tells us when the theme
   changes (JGShell.refresh); the normal game library stays underneath as the "Games" page. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var SHELLS = { rbxx: 1, ps4: 1, x360: 1, rbx16: 1, aero: 1, vice: 1 };
  var host = null, cur = null, page = 'home', t0 = 0, clockT = null, sel = 0;

  // ---------- helpers ----------
  function e(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function L() { return window.JGL; }
  function acct() { try { return JSON.parse(localStorage.getItem('jg_account') || 'null'); } catch (x) { return null; } }
  function uname() { var a = acct(); return a ? a.u : 'Guest'; }
  function JB() { return L() ? L().JB : '🪙'; }
  function coins() { return L() ? L().state.coins || 0 : 0; }
  function info() {
    var map = {};
    doc.querySelectorAll('#grid .card:not(.jg-cycle-clone)').forEach(function (c) {
      var p = c.querySelector('p'), a = c.querySelector('a'), im = c.querySelector('img');
      if (p && a && !map[p.textContent]) map[p.textContent] = { name: p.textContent, href: a.getAttribute('href'), target: a.target, img: im ? im.currentSrc || im.src : '' };
    });
    return map;
  }
  function lists() {
    var I = info(), names = Object.keys(I), recent = [], favs = [];
    try { recent = JSON.parse(localStorage.getItem('jg_recent') || '[]'); } catch (x) {}
    try { favs = JSON.parse(localStorage.getItem('jg_favs') || '[]'); } catch (x) {}
    recent = recent.filter(function (n) { return I[n]; });
    favs = favs.filter(function (n) { return I[n]; });
    var counts = L() && L().counts ? L().counts() : {};
    var top = names.slice().sort(function (a, b) { return (counts[b] || 0) - (counts[a] || 0); });
    return { I: I, names: names, recent: recent.length ? recent : names.slice(0, 4), favs: favs, top: top, counts: counts };
  }
  function href(g) { return g ? ' href="' + e(g.href) + '"' + (g.target ? ' target="_blank" rel="noopener"' : '') : ''; }
  function img(g) { return g && g.img ? '<img src="' + e(g.img) + '" alt="" loading="lazy">' : ''; }
  var ICON = {
    bag: '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    mail: '<rect x="3" y="6" width="18" height="12.5" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    smile: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="9.5" cy="10" r=".9"/><circle cx="14.5" cy="10" r=".9"/><path d="M8.8 13.8q3.2 2.8 6.4 0"/>',
    person: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5c1-4.2 4-6.3 7-6.3s6 2.1 7 6.3"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 3.2 4.2M16 6h2.8a3 3 0 0 1-3.2 4.2M12 13v4M8.5 20h7"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1"/>',
    power: '<path d="M12 3v8.5"/><path d="M7 6.6a7.3 7.3 0 1 0 10 0"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/><circle cx="12" cy="12" r="1"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    chart: '<path d="M4 20h16"/><path d="M7 17v-5M12 17V7M17 17v-8"/>',
    pin: '<path d="M14.5 3.5l6 6-3 1.2-3.8 3.8-.6 4-2.4-2.4L5 21l5.9-5.7-2.4-2.4 4-.6 3.8-3.8z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.5 2.2"/>',
    disc: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    brush: '<path d="M14 4l6 6-7.5 7.5-6-6z"/><path d="M6.5 11.5c-2 1-2.5 4-4 6 3 .5 6-.5 7-3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>'
  };
  function ic(n, cls) { return '<svg class="jgs-ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>'; }
  function jb(n) { return '<span class="jgs-jb">' + JB() + ' ' + Number(n).toLocaleString() + '</span>'; }
  // a little pile of golden tickets for the Johnny Bucks tiles (bigger reward, bigger pile)
  function pile(n) {
    var s = '', k = 0;
    for (var col = 0; col < n; col++) for (var r = 0; r < 2 + col; r++) {
      var x = 18 + col * 34 + (r % 2) * 4, y = 96 - r * 9 - col * 2;
      s += '<use href="#jg-bucks" x="' + x + '" y="' + y + '" width="46" height="32" transform="rotate(' + ((k++ % 3) - 1) * 4 + ' ' + (x + 23) + ' ' + (y + 16) + ')"/>';
    }
    return '<svg class="jgs-pile" viewBox="0 0 ' + (60 + n * 34) + ' 140" aria-hidden="true">' + s + '</svg>';
  }
  var EARN = [
    [10, 'Play any game', 'Every game you play', 1, 'random'],
    [25, 'New game', 'First time you play a game', 2, 'games'],
    [50, 'Daily bonus', 'Your first game each day', 3, 'random'],
    [150, 'Hot streak', 'Up to +150 a day with a 10-day streak', 4, 'random'],
    [100, 'Achievements', '+100 for every one you unlock', 5, 'ach'],
    [100, 'Welcome gift', 'Every new player gets 100', 6, 'shop']
  ];

  // ---------- shared pages ----------
  function avatarPage(o) {
    o = o || {};
    return '<div class="jgs-avpage"><div class="jgs-avleft"><h3 class="jgs-uname">' + e(uname()) + '</h3><div class="jgs-avstage"><div class="jgs-av3" data-edstage></div></div>' +
      '<p class="jgs-tip">Drag to spin. Every theme you own comes with a free item.</p></div>' +
      '<div class="jgs-coll"><h3>' + (o.title || 'Avatar Editor') + '</h3><div class="jgs-ed" data-edpanel></div></div></div>';
  }
  function friendsPage() {
    if (!window.JGFriends || !JGFriends.signedIn()) return '<div class="jgs-fpage"><div class="jgs-empty">' + ic('smile') + '<b>Make an account to add friends</b><span>See who\'s online, what they\'re playing, and chat.</span><button class="jgs-cta" data-go="account">Sign up</button></div></div>';
    var fr = JGFriends.all(), c = JGFriends.counts() || {};
    var h = '<div class="jgs-fpage"><div class="jgs-fbar"><button class="jgs-cta" data-go="friendsadd">' + ic('plus') + ' Add friends</button><button class="jgs-cta ghost" data-go="messages">' + ic('mail') + ' Messages' + (c.unread ? ' <b class="jgs-badge">' + c.unread + '</b>' : '') + '</button><button class="jgs-cta ghost" data-go="groups">' + ic('smile') + ' Group chats</button>' +
      (c.requests ? '<button class="jgs-cta ghost" data-go="requests">Requests <b class="jgs-badge">' + c.requests + '</b></button>' : '') + '</div><div class="jgs-fgrid">';
    if (!fr.length) h += '<div class="jgs-empty wide">' + ic('smile') + '<b>No friends yet</b><span>Add a friend by their Johnny Games username. Yours is <b>' + e(uname()) + '</b>.</span></div>';
    h += fr.map(function (f) {
      return '<button class="jgs-friend' + (f.online ? ' on' : '') + '" data-friend="' + e(f.username) + '"><span class="jgs-fsnap" data-fsnap="' + e(f.username) + '"></span><b>' + e(f.username) + '</b><small>' + (f.online ? (f.playing ? 'Playing ' + e(f.playing) : 'Online') : 'Offline') + '</small>' + (f.unread ? '<b class="jgs-badge">' + f.unread + '</b>' : '') + '</button>';
    }).join('');
    return h + '</div></div>';
  }
  function bucksPage(o) {
    o = o || {};
    var h = '<div class="jgs-bpage"><p class="jgs-blead">' + (o.lead || 'Earn Johnny Bucks by playing games, then spend them on new looks for your avatar and new themes for the site.') + '</p>' +
      '<div class="jgs-bbal">Your balance ' + jb(coins()) + '</div><div class="jgs-bgrid">';
    h += EARN.map(function (x) {
      return '<button class="jgs-buck" data-go="' + x[4] + '"><span class="jgs-bbadge">' + JB() + '</span><b class="jgs-bamt">+' + x[0].toLocaleString() + '</b>' + pile(x[3]) +
        '<span class="jgs-bname">' + x[1] + '</span><small>' + x[2] + '</small></button>';
    }).join('');
    h += '</div><div class="jgs-bspend"><button class="jgs-cta" data-go="shop">' + ic('brush') + ' Theme shop</button><button class="jgs-cta" data-go="editor">' + ic('person') + ' Avatar shop</button></div></div>';
    return h;
  }

  // ---------- Roblox Xbox ----------
  var RBXX_NAV = [['home', 'Home'], ['avatar', 'Avatar'], ['games', 'Games'], ['friends', 'Friends'], ['bucks', 'Johnny Bucks']];
  function rbxx() {
    var h = '<nav class="jgx-nav">' + RBXX_NAV.map(function (n) { return '<button data-go="' + n[0] + '" class="' + (page === n[0] ? 'on' : '') + '">' + n[1] + '</button>'; }).join('') + '</nav>';
    if (page === 'avatar') return h + avatarPage();
    if (page === 'games') return h + '<h2 class="jgs-gtitle">Games</h2>';
    if (page === 'friends') return h + friendsPage();
    if (page === 'bucks') return h + bucksPage({ lead: 'Get Johnny Bucks to buy great new looks for your Avatar, plus new themes for Johnny Games.' });
    var d = lists(), r = d.recent, feat = d.top.filter(function (n) { return r.slice(0, 3).indexOf(n) < 0; }).slice(0, 6);
    var t = function (n, cls) { var g = d.I[n]; return g ? '<a class="jgx-tile ' + (cls || '') + '"' + href(g) + ' title="' + e(g.name) + '">' + img(g) + '<span>' + e(g.name) + '</span></a>' : '<span class="jgx-tile jgx-empty ' + (cls || '') + '"></span>'; };
    return h + '<div class="jgx-cols">' +
      '<div class="jgx-col jgx-me"><h3>' + e(uname()).toUpperCase() + '</h3><button class="jgx-avbox" data-go="avatar"><span class="jgx-avslot"></span><span class="jgx-cta">Edit avatar</span></button>' +
      '<h3>Friend activity</h3>' + friendActivity() + '</div>' +
      '<div class="jgx-col jgx-recent"><h3>Recently played</h3><div class="jgx-rgrid">' + t(r[0], 'big') + t(r[1]) + t(r[2]) + '</div><button class="jgx-more" data-go="games" aria-label="See all games">• • •</button></div>' +
      '<div class="jgx-col jgx-feat"><h3>Featured</h3><div class="jgx-fgrid">' + feat.map(function (n) { return t(n); }).join('') + '</div><button class="jgx-more" data-go="games" aria-label="See all games">• • •</button></div></div>';
  }
  function friendActivity() {
    var F = window.JGFriends;
    if (!F || !F.signedIn()) return '<p class="jgx-none">Sign up to add friends</p>';
    var on = F.online().slice(0, 4);
    if (!on.length) return '<p class="jgx-none">Your friends are not online</p>';
    return on.map(function (f) {
      return '<button class="jgx-friend" data-friend="' + e(f.username) + '"><span class="jgs-fsnap" data-fsnap="' + e(f.username) + '"></span><span><b>' + e(f.username) + '</b><small class="on">' + (f.playing ? 'Playing ' + e(f.playing) : 'Online') + '</small></span></button>';
    }).join('');
  }

  // ---------- PS4 function screen ----------
  var PS_BAR = [['bucks', 'bag', 'Johnny Store'], ['messages', 'mail', 'Messages'], ['friends', 'smile', 'Friends'], ['avatar', 'person', 'Avatar'], ['ach', 'trophy', 'Trophies'], ['settings', 'gear', 'Settings'], ['shop', 'power', 'Themes']];
  function ps4() {
    var c = window.JGFriends && JGFriends.counts ? JGFriends.counts() : {};
    var h = '<div class="ps-top"><button class="ps-prof" data-go="account"><span class="ps-pic" data-mehead></span><span>' + e(uname()) + '</span></button>' +
      '<nav class="ps-bar">' + PS_BAR.map(function (b) {
        var n = b[0] === 'messages' ? c.unread : b[0] === 'friends' ? c.requests : 0;
        return '<button data-go="' + b[0] + '" class="' + (page === b[0] ? 'on' : '') + '" data-label="' + b[2] + '" aria-label="' + b[2] + '">' + ic(b[1]) + (n ? '<b class="ps-n">' + n + '</b>' : '') + '<span>' + b[2] + '</span></button>';
      }).join('') + '</nav><span class="ps-clock"></span></div>';
    if (page === 'games') return h + '<div class="ps-page"><h2>Game Library</h2></div>' + psHints(true);
    if (page === 'avatar') return h + '<div class="ps-page"><h2>Avatar</h2>' + avatarPage({ title: 'Customise' }) + '</div>' + psHints(true);
    if (page === 'friends') return h + '<div class="ps-page"><h2>Friends</h2>' + friendsPage() + '</div>' + psHints(true);
    if (page === 'bucks') return h + '<div class="ps-page"><h2>Johnny Store</h2>' + bucksPage() + '</div>' + psHints(true);
    var d = lists(), r = d.recent, I = d.I;
    var row = [{ go: 'bucks', icon: 'bag', name: 'Johnny Store', cls: 'ps-app' }];
    r.slice(0, 3).forEach(function (n) { row.push({ g: I[n], name: n }); });
    var four = (d.favs.length >= 4 ? d.favs : d.top).slice(0, 4);
    row.push({ go: 'games', collage: four.map(function (n) { return I[n]; }), name: 'Library' });
    row.push({ go: 'fav', icon: 'heart', name: 'Favorites', cls: 'ps-app' });
    row.push({ go: 'random', icon: 'dice', name: 'Surprise Me', cls: 'ps-app' });
    row.push({ go: 'popular', icon: 'chart', name: 'Popular Now', cls: 'ps-app' });
    if (sel >= row.length) sel = 0;
    h += '<div class="ps-row" role="list">' + row.map(function (x, i) {
      var inner = x.g ? img(x.g) : x.collage ? '<span class="ps-col4">' + x.collage.map(function (g) { return '<span>' + img(g) + '</span>'; }).join('') + '</span>' : ic(x.icon, 'ps-big');
      var tag = x.g ? 'a' : 'button', at = x.g ? href(x.g) : ' data-go="' + x.go + '"';
      return '<' + tag + ' role="listitem" class="ps-tile ' + (x.cls || '') + (i === sel ? ' sel' : '') + '" data-i="' + i + '"' + at + '><span class="ps-art">' + inner + '</span><span class="ps-name">' + e(x.name) + '</span></' + tag + '>';
    }).join('') + '</div>';
    var g = r[0] && I[r[0]];
    h += '<div class="ps-info"><span class="ps-cap">' + (g ? 'Continue playing' : '') + '</span>' + (g ? '<a class="ps-start"' + href(g) + '>▶&nbsp; Start ' + e(g.name) + '</a>' : '') + '</div>';
    return h + psHints(false);
  }
  function psHints(back) {
    return '<div class="ps-hints"><span><i class="ps-b x">✕</i> ' + (back ? 'Select' : 'Play') + '</span>' + (back ? '<span><i class="ps-b o" data-go="home">○</i> Back</span>' : '<span><i class="ps-b s">□</i> Favorites</span>') +
      '<span><i class="ps-b t">△</i> Avatar</span><span><i class="ps-o">OPTIONS</i> Themes</span></div>';
  }

  // ---------- Xbox 360 Metro dashboard ----------
  var XB_PIV = [['search', 'search'], ['home', 'home'], ['social', 'friends'], ['avatar', 'avatar'], ['games', 'games'], ['bucks', 'johnny bucks'], ['settings', 'settings']];
  function x360() {
    var h = '<div class="xb-top"><nav class="xb-piv">' + XB_PIV.map(function (p) { return '<button data-go="' + (p[0] === 'social' ? 'friends' : p[0]) + '" class="' + ((page === p[0] || (p[0] === 'social' && page === 'friends')) ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</nav>' +
      '<button class="xb-gt" data-go="account"><span><b>' + e(uname()) + '</b><small>' + (acct() ? 'Online' : 'Sign in') + '</small></span><span class="xb-pic" data-mehead></span></button></div>';
    var body;
    if (page === 'games') body = '<div class="xb-page"><h2 class="jgs-gtitle">all games</h2></div>';
    else if (page === 'avatar') body = '<div class="xb-page">' + avatarPage({ title: 'customize' }) + '</div>';
    else if (page === 'friends') body = '<div class="xb-page">' + friendsPage() + '</div>';
    else if (page === 'bucks') body = '<div class="xb-page">' + bucksPage() + '</div>';
    else if (page === 'settings') body = '<div class="xb-page"><div class="xb-set">' +
      [['shop', 'brush', 'Themes', 'Change how Johnny Games looks'], ['settings', 'gear', 'System', 'Site settings'], ['account', 'person', 'Account', acct() ? 'Signed in as ' + e(uname()) : 'Sign in or sign up'], ['ach', 'trophy', 'Achievements', 'Your unlocked achievements']]
        .map(function (x) { return '<button class="xb-tile g" data-go="' + x[0] + '">' + ic(x[1]) + '<b>' + x[2] + '</b><small>' + x[3] + '</small></button>'; }).join('') + '</div></div>';
    else {
      var d = lists(), I = d.I, r = d.recent, pool = [];
      [d.top[0]].concat(r.slice(1, 3), d.top, r).forEach(function (n) { if (n && I[n] && pool.indexOf(n) < 0 && (n !== r[0] || pool.length > 5)) pool.push(n); });
      var P = function (i) { return I[pool[i]]; };
      var t = function (g, cls) { return g ? '<a class="xb-tile p ' + (cls || '') + '"' + href(g) + '>' + img(g) + '<b>' + e(g.name) + '</b></a>' : '<span class="xb-tile p ' + (cls || '') + '"></span>'; };
      body = '<div class="xb-home"><div class="xb-grid">' +
        '<button class="xb-tile g c1" data-go="random">' + ic('disc') + '<b>Surprise Me</b></button>' +
        '<button class="xb-tile g c1" data-go="fav">' + ic('pin') + '<b>My Pins</b></button>' +
        '<button class="xb-tile g c1" data-go="recent">' + ic('clock') + '<b>Recent</b></button>' +
        t(P(0), 'feat') + t(P(1), 'b1') + t(P(2), 'b2') + t(P(3), 's1') + t(P(4), 's2') + t(P(5), 's3') +
        '</div><div class="xb-peek"><button class="xb-tile g" data-go="friends">' + ic('smile') + '<b>Friends</b></button><button class="xb-tile g" data-go="shop">' + ic('brush') + '<b>Themes</b></button><button class="xb-tile g" data-go="account">' + ic('person') + '<b>' + (acct() ? 'Account' : 'Sign in or Out') + '</b></button></div></div>';
    }
    return h + body + '<div class="xb-hints"><span><i class="xb-b a">A</i> Select</span><span><i class="xb-b y">Y</i> Surprise Me</span>' + (page !== 'home' ? '<span><i class="xb-b b">B</i> Back</span>' : '') + '</div>';
  }

  // ---------- Roblox 2016 website ----------
  var R16_SIDE = [['home', 'home', 'Home'], ['avatar', 'person', 'Avatar'], ['friends', 'smile', 'Friends'], ['messages', 'mail', 'Messages'], ['bucks', 'bag', 'Johnny Bucks'], ['shop', 'brush', 'Themes'], ['ach', 'trophy', 'Achievements'], ['popular', 'chart', 'Popular']];
  function rbx16() {
    var c = window.JGFriends && JGFriends.counts ? JGFriends.counts() : {};
    var h = '<header class="r16-top"><button class="r16-menu" data-go="r16side" aria-label="Menu">' + ic('menu') + '</button><button class="r16-logo" data-go="home">JOHNNY GAMES</button>' +
      '<nav class="r16-nav"><button data-go="games">Games</button><button data-go="editor">Catalog</button><button data-go="shop">Themes</button><button data-go="bucks">Johnny Bucks</button></nav>' +
      '<label class="r16-search">' + ic('search') + '<input type="search" placeholder="Search" data-search></label>' +
      '<div class="r16-right"><button data-go="bucks" class="r16-bal">' + JB() + ' ' + coins().toLocaleString() + '</button><button data-go="settings" aria-label="Settings">' + ic('gear') + '</button></div></header>' +
      '<aside class="r16-side"><button class="r16-me" data-go="account"><span class="r16-pic" data-mehead></span><b>' + e(uname()) + '</b></button>' +
      R16_SIDE.map(function (s) { var n = s[0] === 'messages' ? c.unread : s[0] === 'friends' ? c.requests : 0; return '<button data-go="' + s[0] + '" class="' + (page === s[0] ? 'on' : '') + '">' + ic(s[1]) + s[2] + (n ? '<b class="jgs-badge">' + n + '</b>' : '') + '</button>'; }).join('') +
      '<button class="r16-upg" data-go="bucks">Get Johnny Bucks</button></aside>';
    var body;
    if (page === 'games') body = '<h1 class="r16-h1">Games</h1>';
    else if (page === 'avatar') body = '<h1 class="r16-h1">Avatar</h1>' + avatarPage({ title: 'Customize' });
    else if (page === 'friends') body = '<h1 class="r16-h1">My Friends</h1>' + friendsPage();
    else if (page === 'bucks') body = '<h1 class="r16-h1">Johnny Bucks</h1>' + bucksPage();
    else {
      var d = lists(), I = d.I, fr = window.JGFriends && JGFriends.signedIn() ? JGFriends.all() : [];
      var row = function (title, names, go) {
        return '<section class="r16-sec"><div class="r16-sh"><h2>' + title + '</h2><button data-go="' + go + '">See All</button></div><div class="r16-row">' +
          names.slice(0, 6).map(function (n) { var g = I[n], k = d.counts[n] || 0; return g ? '<a class="r16-card"' + href(g) + '>' + img(g) + '<b>' + e(g.name) + '</b><small>' + k.toLocaleString() + ' Playing</small></a>' : ''; }).join('') + '</div></section>';
      };
      body = '<h1 class="r16-hello"><span class="r16-hpic" data-mehead></span>Hello, ' + e(uname()) + '!</h1>' +
        '<section class="r16-sec"><div class="r16-sh"><h2>Friends (' + fr.length + ')</h2><button data-go="friends">See All</button></div><div class="r16-frow">' +
        (fr.length ? fr.slice(0, 9).map(function (f) { return '<button class="r16-fr' + (f.online ? ' on' : '') + '" data-friend="' + e(f.username) + '"><span class="jgs-fsnap" data-fsnap="' + e(f.username) + '"></span><small>' + e(f.username) + '</small></button>'; }).join('') :
          '<p class="r16-none">' + (acct() ? 'You don\'t have any friends yet. <button data-go="friendsadd">Add one</button>' : '<button data-go="account">Sign up</button> to add friends.') + '</p>') + '</div></section>' +
        row('Recently Played', d.recent, 'recent') + (d.favs.length ? row('Favorites', d.favs, 'fav') : '') + row('Popular', d.top, 'popular');
    }
    return h + '<div class="r16-main">' + body + '</div>';
  }

  // ---------- Frutiger Aero: glass taskbar, start orb and floating bubbles ----------
  function aero() {
    var c = window.JGFriends && JGFriends.counts ? JGFriends.counts() : {};
    var bub = '';
    for (var i = 0; i < 9; i++) bub += '<i class="ae-bub" style="--x:' + ((i * 37) % 100) + '%;--s:' + (40 + (i * 23) % 90) + 'px;--d:' + (16 + (i * 7) % 14) + 's;--w:' + (i * 3.1 % 9) + 's"></i>';
    return '<div class="ae-bubs" aria-hidden="true">' + bub + '</div>' +
      '<div class="ae-start' + (page === 'start' ? ' open' : '') + '"><div class="ae-sl"><div class="ae-me"><span class="ae-pic" data-mehead></span><b>' + e(uname()) + '</b></div>' +
      [['games', 'grid', 'All games'], ['fav', 'heart', 'Favorites'], ['random', 'dice', 'Surprise me'], ['popular', 'chart', 'Popular now']].map(function (x) { return '<button data-go="' + x[0] + '">' + ic(x[1]) + x[2] + '</button>'; }).join('') +
      '</div><div class="ae-sr">' + [['editor', 'Avatar'], ['friendsopen', 'Friends'], ['shop', 'Themes'], ['bucks', 'Johnny Bucks'], ['ach', 'Achievements'], ['settings', 'Settings'], ['account', acct() ? 'Account' : 'Sign up']].map(function (x) { return '<button data-go="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="ae-bar"><button class="ae-orb" data-go="start" aria-label="Start"><span>JG</span></button>' +
      '<button class="ae-task" data-go="games">' + ic('grid') + '<span>Games</span></button><button class="ae-task" data-go="editor">' + ic('person') + '<span>Avatar</span></button><button class="ae-task" data-go="friendsopen">' + ic('smile') + '<span>Friends</span>' + ((c.unread || 0) + (c.requests || 0) ? '<b class="jgs-badge">' + ((c.unread || 0) + (c.requests || 0)) + '</b>' : '') + '</button>' +
      '<div class="ae-tray"><button data-go="bucks">' + JB() + ' ' + coins().toLocaleString() + '</button><span class="ps-clock ae-clock"></span></div></div>';
  }


  // ---------- Vice City: GTA VI-style pause menu ----------
  var VC_TABS = [['home', 'Home'], ['games', 'Games'], ['friends', 'Snapmatic'], ['avatar', 'Character'], ['bucks', 'Store'], ['settings', 'Settings']];
  function vcItems() {
    var d = lists(), r = d.recent, I = d.I, c = window.JGFriends && JGFriends.counts ? JGFriends.counts() : {};
    var fr = window.JGFriends ? JGFriends.online() : [];
    var col = function (names) { return '<span class="vc-col4">' + names.slice(0, 4).map(function (n) { return '<span>' + img(I[n]) + '</span>'; }).join('') + '</span>'; };
    var it = [];
    if (r[0] && I[r[0]]) it.push({ name: 'Continue', tag: I[r[0]].name, g: I[r[0]], art: img(I[r[0]]), title: I[r[0]].name, desc: 'Pick up right where you left off.', act: 'Play' });
    it.push({ name: 'Surprise Me', go: 'random', art: col(d.top.slice(4)), title: 'Surprise Me', desc: 'Load a random game from the library. No take-backs.', act: 'Roll' });
    it.push({ name: 'All Games', tag: d.names.length + '', go: 'games', art: col(d.top), title: 'All Games', desc: d.names.length + ' games in the library. Search, sort and pick one.', act: 'Browse' });
    it.push({ name: 'Favorites', tag: d.favs.length ? d.favs.length + '' : '', go: 'fav', art: d.favs.length ? col(d.favs) : ic('heart', 'vc-big'), title: 'Favorites', desc: d.favs.length ? 'The games you starred.' : 'Tap the heart on any game to add it here.', act: 'Open' });
    it.push({ name: 'Snapmatic', tag: c.unread ? c.unread + ' new' : (fr.length ? fr.length + ' online' : ''), go: 'messages', art: ic('mail', 'vc-big'), title: 'Snapmatic', desc: c.unread ? 'You have ' + c.unread + ' unread message' + (c.unread > 1 ? 's' : '') + '.' : 'Message your friends and crews.', act: 'Open' });
    it.push({ name: 'Popular Now', go: 'popular', art: ic('chart', 'vc-big'), title: 'Popular Now', desc: 'What everyone on Johnny Games is playing right now.', act: 'Open' });
    it.push({ name: 'Theme Shop', go: 'shop', art: ic('brush', 'vc-big'), title: 'Theme Shop', desc: 'Spend Johnny Bucks on new looks for the site.', act: 'Shop' });
    it.push({ name: 'Achievements', go: 'ach', art: ic('trophy', 'vc-big'), title: 'Achievements', desc: '+100 Johnny Bucks for every one you unlock.', act: 'View' });
    return { it: it, d: d };
  }
  function vice() {
    var c = window.JGFriends && JGFriends.counts ? JGFriends.counts() : {};
    var h = '<header class="vc-top"><div class="vc-brand"><b>Johnny Games</b><span>Vice City</span></div>' +
      '<div class="vc-stats"><span class="ps-clock vc-clock"></span><span class="vc-cash">' + JB() + ' ' + coins().toLocaleString() + '</span>' +
      '<button class="vc-me" data-go="account"><span class="vc-pic" data-mehead></span><b>' + e(uname()) + '</b></button></div></header>' +
      '<nav class="vc-tabs"><kbd class="vc-k" data-go="vcprev">Q</kbd>' + VC_TABS.map(function (t) {
        var n = t[0] === 'friends' ? (c.unread || 0) + (c.requests || 0) : 0;
        return '<button data-go="' + t[0] + '" class="' + (page === t[0] ? 'on' : '') + '">' + t[1] + (n ? '<b class="vc-n">' + n + '</b>' : '') + '</button>';
      }).join('') + '<kbd class="vc-k" data-go="vcnext">E</kbd></nav>';
    var body;
    if (page === 'games') body = '<div class="vc-page"><h2 class="vc-h">Games</h2></div>';
    else if (page === 'avatar') body = '<div class="vc-page">' + avatarPage({ title: 'Character' }) + '</div>';
    else if (page === 'friends') body = '<div class="vc-page"><h2 class="vc-h">Snapmatic</h2>' + friendsPage() + '</div>';
    else if (page === 'bucks') body = '<div class="vc-page"><h2 class="vc-h">Store</h2>' + bucksPage() + '</div>';
    else {
      var v = vcItems(), it = v.it, d = v.d;
      if (sel >= it.length) sel = 0;
      body = '<div class="vc-home"><div class="vc-list" role="menu">' + it.map(function (x, i) {
        var tag = x.g ? 'a' : 'button', at = x.g ? href(x.g) : ' data-go="' + x.go + '"';
        return '<' + tag + ' role="menuitem" class="vc-item' + (i === sel ? ' sel' : '') + '" data-i="' + i + '"' + at + '><span>' + e(x.name) + '</span>' + (x.tag ? '<small>' + e(x.tag) + '</small>' : '') + '</' + tag + '>';
      }).join('') + '</div><div class="vc-prev">' + it.map(function (x, i) {
        return '<div class="vc-pane' + (i === sel ? ' sel' : '') + '" data-p="' + i + '"><div class="vc-art">' + x.art + '</div><div class="vc-cap"><h3>' + e(x.title) + '</h3><p>' + e(x.desc) + '</p></div></div>';
      }).join('') + '</div></div>';
      var rec = d.recent.slice(0, 5);
      if (rec.length) body += '<section class="vc-rec"><h4>Recently played</h4><div class="vc-row">' + rec.map(function (n) { var g = d.I[n]; return g ? '<a class="vc-card"' + href(g) + '>' + img(g) + '<b>' + e(g.name) + '</b></a>' : ''; }).join('') + '</div></section>';
    }
    return h + body + '<footer class="vc-hints"><span><kbd>Enter</kbd> Select</span>' + (page !== 'home' ? '<span data-go="home"><kbd>Esc</kbd> Back</span>' : '') + '<span><kbd>Q</kbd><kbd>E</kbd> Tabs</span><span data-go="shop"><kbd>T</kbd> Themes</span></footer>';
  }

  // ---------- render ----------
  var BUILD = { rbxx: rbxx, ps4: ps4, x360: x360, rbx16: rbx16, aero: aero, vice: vice };
  function render() {
    var t = cur; if (!t || !host) return;
    if (t !== 'aero' && !Object.keys(info()).length) { clearTimeout(t0); t0 = setTimeout(render, 500); return; }
    host.className = 'jgs jgs-' + t + ' jgs-p-' + page;
    host.innerHTML = BUILD[t]();
    root.classList.toggle('jgs-sub', page !== 'games');
    root.classList.toggle('jgs-games', page === 'games');
    after();
  }
  function after() {
    if (!window.JGAvatar) { tick(); return; }
    var pn = host.querySelector('[data-edpanel]');
    if (pn && JGAvatar.embed) JGAvatar.embed(pn, host.querySelector('[data-edstage]'));
    else { var av = host.querySelector('.jgx-avslot,.jgs-av3'); if (av) JGAvatar.mount(av); }
    host.querySelectorAll('[data-mehead]').forEach(function (el) {
      el.innerHTML = JGAvatar.draw({ head: true, cls: 'jgs-head' });
      if (JGAvatar.headshot) JGAvatar.headshot().then(function (u) { if (u && el.isConnected) el.innerHTML = '<img src="' + u + '" alt="">'; });
    });
    var outfits = JGAvatar.outfits ? JGAvatar.outfits() : [];
    host.querySelectorAll('[data-osnap]').forEach(function (el) {
      var o = outfits[+el.dataset.osnap]; if (!o) return;
      el.innerHTML = JGAvatar.drawOf(o.wear);
      JGAvatar.snapOf(o.wear, { size: 220 }).then(function (u) { if (u && el.isConnected) el.innerHTML = '<img src="' + u + '" alt="">'; });
    });
    var fr = window.JGFriends ? JGFriends.all() : [];
    host.querySelectorAll('[data-fsnap]').forEach(function (el) {
      var f = fr.filter(function (x) { return x.username === el.dataset.fsnap; })[0]; if (!f) return;
      el.innerHTML = JGAvatar.drawOf(f.avatar, { head: true });
      JGAvatar.headshotOf(f.avatar).then(function (u) { if (u && el.isConnected) el.innerHTML = '<img src="' + u + '" alt="">'; });
    });
    var pv = host.querySelector('.xb-piv'), on = pv && pv.querySelector('.on');
    if (on) pv.scrollLeft = Math.max(0, on.offsetLeft - pv.offsetLeft - (pv.firstChild.offsetWidth + 40));
    tick();
  }
  function tick() {
    host && host.querySelectorAll('.ps-clock').forEach(function (c) { c.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); });
  }
  function scrollGames() { var g = doc.getElementById('allTitle'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function clickTab(t) { var b = doc.querySelector('.tab[data-t="' + t + '"]'); if (b) b.click(); }
  function go(x, el) {
    if (cur === 'aero') x = { avatar: 'editor', friends: 'friendsopen', bucks: 'shop' }[x] || x;
    var pages = { home: 1, avatar: 1, friends: 1, bucks: 1, settings: cur === 'x360' };
    if (x === 'vcprev' || x === 'vcnext') {
      var ord = VC_TABS.map(function (t) { return t[0]; }).filter(function (t) { return t !== 'settings'; });
      var ci = Math.max(0, ord.indexOf(page)); x = ord[(ci + (x === 'vcnext' ? 1 : ord.length - 1)) % ord.length];
    }
    if (x === 'start') { page = page === 'start' ? 'home' : 'start'; return render(); }
    if (cur === 'aero' && page === 'start') { page = 'home'; render(); }
    if (pages[x]) { page = x; render(); if (window.JGFriends && x === 'friends') JGFriends.refresh(); return scrollTo({ top: 0, behavior: 'smooth' }); }
    if (x === 'games' && cur === 'aero' && page === 'games') { page = 'home'; return render(); }
    if (x === 'games' || x === 'recent' || x === 'fav' || x === 'popular-grid') {
      if (page !== 'games') { page = 'games'; render(); }
      clickTab(x === 'fav' ? 'fav' : 'all');
      if (x === 'recent') { var s = doc.getElementById('jg-sort'); if (s) { s.value = 'new'; s.dispatchEvent(new Event('change', { bubbles: true })); } }
      return scrollTo({ top: 0 });
    }
    if (x === 'search') { if (page !== 'games') { page = 'games'; render(); } var q = doc.getElementById('q'); if (q) { q.scrollIntoView({ block: 'center' }); setTimeout(function () { q.focus(); }, 300); } return; }
    if (x === 'random') { var r = doc.getElementById('rnd'); if (r) r.click(); return; }
    if (x === 'popular') { location.href = 'analytics.html'; return; }
    if (x === 'editor') { if (window.JGAvatar) JGAvatar.open(); return; }
    if (x === 'saveoutfit') { if (window.JGAvatar && JGAvatar.saveOutfit()) { L().toast('👕', 'Outfit saved', 'Tap it any time to wear it again'); render(); } return; }
    if (x === 'messages' || x === 'friendsopen' || x === 'requests' || x === 'friendsadd' || x === 'groups') {
      if (!window.JGFriends) return; JGFriends.open();
      var tb = x === 'requests' ? 'requests' : x === 'friendsadd' ? 'add' : x === 'groups' ? 'groups' : null;
      if (tb) setTimeout(function () { var b = doc.querySelector('#jgf-m [data-t="' + tb + '"]'); if (b) b.click(); }, 50);
      return;
    }
    if (x === 'shop' || x === 'ach') { if (L()) L().openShop(x); return; }
    if (x === 'settings') { var st = doc.getElementById('jg-settings'); if (st) st.click(); return; }
    if (x === 'account') { if (window.JGAccount) JGAccount.open(); return; }
    if (x === 'r16side') { root.classList.toggle('r16-open'); return; }
  }
  function vcSel(i) {
    sel = i;
    host.querySelectorAll('.vc-item').forEach(function (x) { x.classList.toggle('sel', +x.dataset.i === i); });
    host.querySelectorAll('.vc-pane').forEach(function (x) { x.classList.toggle('sel', +x.dataset.p === i); });
  }
  function onClick(ev) {
    var del = ev.target.closest('[data-odel]');
    if (del) { ev.preventDefault(); ev.stopPropagation(); JGAvatar.deleteOutfit(+del.dataset.odel); return render(); }
    var o = ev.target.closest('[data-outfit]');
    if (o) { JGAvatar.wearOutfit(+o.dataset.outfit); L().toast('👕', 'Outfit on!', JGAvatar.outfits()[+o.dataset.outfit].name); return; }
    var f = ev.target.closest('[data-friend]');
    if (f) { if (window.JGFriends) JGFriends.open(f.dataset.friend); return; }
    var b = ev.target.closest('[data-go]');
    if (b) { ev.preventDefault(); go(b.dataset.go, b); return; }
    if (cur === 'aero' && page === 'start' && !ev.target.closest('.ae-start')) { page = 'home'; render(); }
  }
  function onKey(ev) {
    if (!cur || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = (ev.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (doc.querySelector('#jgf-m.open,#jgav-m.open,#jga-m.open,.jgl-modal.open,#jgl-modal.open')) return;
    var k = ev.key;
    if (cur === 'ps4' && page === 'home' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      var tiles = host.querySelectorAll('.ps-tile'); if (!tiles.length) return;
      sel = Math.max(0, Math.min(tiles.length - 1, sel + (k === 'ArrowRight' ? 1 : -1)));
      tiles.forEach(function (x, i) { x.classList.toggle('sel', i === sel); });
      tiles[sel].focus({ preventScroll: true }); tiles[sel].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); ev.preventDefault(); return;
    }
    if (cur === 'vice') {
      var lk = k.length === 1 ? k.toLowerCase() : k;
      if (lk === 'q' || lk === 'e') { go(lk === 'e' ? 'vcnext' : 'vcprev'); ev.preventDefault(); return; }
      if (lk === 't') { go('shop'); ev.preventDefault(); return; }
      if (page === 'home' && (k === 'ArrowUp' || k === 'ArrowDown')) {
        var its = host.querySelectorAll('.vc-item'); if (!its.length) return;
        vcSel(Math.max(0, Math.min(its.length - 1, sel + (k === 'ArrowDown' ? 1 : -1)))); its[sel].focus({ preventScroll: true }); ev.preventDefault(); return;
      }
      if (page === 'home' && k === 'Enter' && !(ev.target.closest && ev.target.closest('.vc-item'))) { var cs = host.querySelector('.vc-item.sel'); if (cs) { cs.click(); ev.preventDefault(); } return; }
    }
    if ((k === 'Escape' || k === 'Backspace') && page !== 'home') { page = 'home'; render(); ev.preventDefault(); return; }
    if (cur === 'x360' && (k === 'ArrowLeft' || k === 'ArrowRight') && ev.shiftKey) {
      var order = XB_PIV.map(function (p) { return p[0] === 'social' ? 'friends' : p[0]; }).filter(function (p) { return p !== 'search'; });
      var i = order.indexOf(page); go(order[(i + (k === 'ArrowRight' ? 1 : order.length - 1)) % order.length]); ev.preventDefault();
    }
  }
  function refresh() {
    var t = L() ? L().theme() : 'classic';
    if (!SHELLS[t]) {
      if (host) { host.remove(); host = null; }
      cur = null; page = 'home'; root.classList.remove('jgs-on', 'jgs-sub', 'jgs-games', 'r16-open');
      return;
    }
    if (!host || !host.isConnected) {
      var anchor = doc.querySelector('.console-main'); if (!anchor) return;
      host = doc.createElement('section'); host.id = 'jgs'; host.setAttribute('aria-label', 'Home screen');
      anchor.insertBefore(host, anchor.firstChild);
      host.addEventListener('click', onClick);
      host.addEventListener('mouseover', function (ev) {
        var vi = ev.target.closest('.vc-item'); if (vi) { if (+vi.dataset.i !== sel) vcSel(+vi.dataset.i); return; }
        var tl = ev.target.closest('.ps-tile'); if (!tl) return;
        sel = +tl.dataset.i; host.querySelectorAll('.ps-tile').forEach(function (x) { x.classList.toggle('sel', x === tl); });
      });
      host.addEventListener('input', function (ev) {
        if (!ev.target.matches('[data-search]')) return;
        var q = doc.getElementById('q'); if (q) { q.value = ev.target.value; q.dispatchEvent(new Event('input', { bubbles: true })); }
      });
      host.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.matches('[data-search]')) { ev.preventDefault(); if (page !== 'games') { page = 'games'; render(); } } });
    }
    if (cur !== t) { page = 'home'; sel = 0; }
    cur = t; root.classList.add('jgs-on'); render();
  }
  var rT = 0;
  function soon() { clearTimeout(rT); rT = setTimeout(function () { if (cur && page === 'home' || cur === 'aero') render(); else if (cur) after(); }, 250); }
  function init() {
    doc.addEventListener('keydown', onKey);
    setInterval(tick, 20000);
    var hook = function () {
      if (window.JGAvatar && !hook.a) { hook.a = 1; JGAvatar.onChange(function () { if (cur) soon(); }); }
      if (window.JGFriends && !hook.f) { hook.f = 1; JGFriends.onChange(function () { if (cur && (page === 'home' || page === 'friends' || cur === 'aero')) { clearTimeout(rT); rT = setTimeout(render, 250); } }); }
      if (!hook.a || !hook.f) setTimeout(hook, 500);
    };
    hook(); refresh();
  }
  window.JGShell = {
    refresh: function () { clearTimeout(t0); t0 = setTimeout(refresh, 30); }, go: go,
    // themes with their own Avatar page open the editor there instead of in a pop-up
    avatar: function () { if (!cur || cur === 'aero' || !host || !host.isConnected) return false; go('avatar'); return true; }
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
})();
