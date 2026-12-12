/* Johnny Games friends, DMs + group chats. Uses your Johnny Games account (account.js).
   Add friends by username, see who's online and what they're playing, and chat.
   Only friends can message each other (and only friends can be added to a group);
   the server hides swear words, links and numbers. */
(function () {
  'use strict';
  var FN = 'https://wnxauvllhjklhpjksvuz.supabase.co/functions/v1/jg-accounts';
  var KEY = 'sb_publishable_kTrhj6QAHhLLrdva03Neuw_21MKNymV';
  var doc = document, isChess = /chess\.html/i.test(location.pathname), isPlay = isChess || /play\.html/i.test(location.pathname);
  var data = { friends: [], incoming: [], outgoing: [], groups: [] }, counts = { requests: 0, unread: 0 };
  var btn, m, view = 'list', tab = 'friends', chatWith = null, msgs = [], chatTimer = null, menuOpen = false, listeners = [];
  // group chat state: groupId is the open group, gInfo its name/members, panel = 'members' when the members sheet is open
  var groupId = null, gInfo = null, panel = null, pick = {};

  function acct() { try { return JSON.parse(localStorage.getItem('jg_account') || 'null'); } catch (e) { return null; } }
  function api(body) {
    var a = acct(); if (!a || !a.token) return Promise.resolve({ error: 'Sign in first', _status: 401 });
    return fetch(FN, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json', authorization: 'Bearer ' + a.token }, body: JSON.stringify(body), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._status = r.status; if (d.banned && window.JGBanned) window.JGBanned(d); return d; }); })
      .catch(function () { return { error: 'Could not reach the server.', _status: 0 }; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Vice City theme renames messages to "Snapmatic"
  function snap() { return document.documentElement.classList.contains('jgt-vice'); }
  function toast(i, t, s) { if (window.JGL && JGL.toast) JGL.toast(i, t, s); }
  function changed() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function ago(t) {
    if (!t) return 'Offline'; var s = (Date.now() - new Date(t).getTime()) / 1000;
    if (s < 3600) return 'Online ' + Math.max(1, Math.round(s / 60)) + ' min ago';
    if (s < 86400) return 'Online ' + Math.round(s / 3600) + ' h ago';
    return 'Online ' + Math.round(s / 86400) + ' d ago';
  }
  function head(f, cls) {
    var id = 'h' + Math.random().toString(36).slice(2, 8);
    var flat = window.JGAvatar && JGAvatar.drawOf ? JGAvatar.drawOf(f.avatar, { head: true, cls: 'jgf-face' }) : '<span class="jgf-face">👤</span>';
    if (window.JGAvatar && JGAvatar.headshotOf) JGAvatar.headshotOf(f.avatar).then(function (url) { var el = url && doc.getElementById(id); if (el) el.innerHTML = '<img src="' + url + '" alt="">'; });
    return '<span class="jgf-head ' + (cls || '') + '" id="' + id + '">' + flat + '</span>';
  }

  // ---------- presence + polling ----------
  var lastUnread = -1, lastReq = -1;
  function presence() {
    if (!acct() || doc.visibilityState === 'hidden') return;
    var body = { action: 'presence', playing: isChess ? 'Johnny Chess' : isPlay ? (new URLSearchParams(location.search).get('g') || '').slice(0, 60) : '' };
    if (window.JGAvatar && JGAvatar.wear) body.avatar = JGAvatar.wear();
    api(body).then(function (r) {
      if (r._status === 401 || r.error) return;
      var oldU = lastUnread, oldR = lastReq; counts = r; lastUnread = r.unread; lastReq = r.requests; badge();
      if (oldU >= 0 && r.unread > oldU && !((chatWith || groupId) && m && m.classList.contains('open'))) (snap() ? toast('📸', 'New Snapmatic', 'Open Snapmatic to read it') : toast('💬', 'New message', 'Open Friends to read it'));
      if (oldR >= 0 && r.requests > oldR) toast('👥', 'New friend request', 'Open Friends to accept it');
      if (!isPlay && (oldU !== r.unread || oldR !== r.requests || !load.done)) load();
    });
  }
  function load() {
    if (!acct()) return Promise.resolve();
    return api({ action: 'friends' }).then(function (r) {
      if (r.friends) { data = r; if (!data.groups) data.groups = []; load.done = 1; changed(); if (m && m.classList.contains('open') && view === 'list') render(); }
    });
  }
  function badge() {
    if (!btn) return; var n = (counts.requests || 0) + (counts.unread || 0);
    btn.innerHTML = (snap() ? '📸 <span class="l">Snapmatic</span>' : '👥 <span class="l">Friends</span>') + (n ? '<b class="jgf-dot">' + (n > 99 ? '99+' : n) + '</b>' : '');
  }

  // ---------- panel ----------
  function open(who) {
    if (!acct()) { toast('👥', 'Make an account to add friends', 'It only takes a username and password'); if (window.JGAccount) JGAccount.open('signup'); return; }
    if (!m) {
      m = doc.createElement('div'); m.id = 'jgf-m'; doc.body.appendChild(m);
      m.addEventListener('click', onClick);
      m.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.id === 'jgf-add') act('add');
        if (e.key === 'Enter' && e.target.id === 'jgf-gname') act('gcreate');
        if (e.key === 'Enter' && e.target.id === 'jgf-grename') act('grename');
        if (e.key === 'Enter' && e.target.id === 'jgf-in' && !e.shiftKey) { e.preventDefault(); act('send'); }
      });
      doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && m.classList.contains('open')) close(); });
    }
    m.classList.add('open'); view = 'list'; render(); load();
    if (who) openChat(who);
  }
  function close() { if (!m) return; m.classList.remove('open'); stopChat(); chatWith = null; groupId = null; gInfo = null; panel = null; }
  function onClick(e) {
    if (e.target === m) return close();
    var b = e.target.closest('[data-f]'); if (!b) return;
    var f = b.dataset.f, u = b.dataset.u;
    if (f === 'close') close();
    else if (f === 'tab') { tab = b.dataset.t; view = 'list'; pick = {}; render(); }
    else if (f === 'chat') openChat(u);
    else if (f === 'group') openGroup(+b.dataset.g);
    else if (f === 'gnew') { tab = 'newgroup'; pick = {}; render(); }
    else if (f === 'pick') { if (pick[u]) delete pick[u]; else pick[u] = 1; b.classList.toggle('on', !!pick[u]); var cnt = (b.closest('.jgf-pbody, .jgf-list') || m).querySelector('.jgf-pickn'); if (cnt) cnt.textContent = Object.keys(pick).length + ' picked'; }
    else if (f === 'back') { stopChat(); chatWith = null; groupId = null; gInfo = null; panel = null; view = 'list'; render(); load(); }
    else if (f === 'menu') { menuOpen = !menuOpen; renderChatHead(); }
    else if (f === 'members') { menuOpen = false; panel = (b.dataset.open || !panel) ? 'members' : null; pick = {}; renderChatHead(); renderPanel(); }
    else act(f, u, b);
  }
  function list() {
    var h = '';
    if (tab === 'friends') {
      if (!data.friends.length) h = '<p class="jgf-empty">No friends yet. Tap <b>Add</b> and type a friend\'s Johnny Games username.</p>';
      h += data.friends.map(function (f) {
        return '<button class="jgf-row" data-f="chat" data-u="' + esc(f.username) + '">' + head(f) +
          '<span class="jgf-who"><b>' + esc(f.username) + '</b><small class="' + (f.online ? 'on' : '') + '">' + (f.online ? (f.playing ? '🎮 Playing ' + esc(f.playing) : '● Online') : esc(ago(f.last_seen))) + '</small></span>' +
          (f.unread ? '<b class="jgf-dot">' + f.unread + '</b>' : '<span class="jgf-go">💬</span>') + '</button>';
      }).join('');
    } else if (tab === 'groups') {
      h = '<button class="jgf-row jgf-newg" data-f="gnew"><span class="jgf-head jgf-gico">＋</span><span class="jgf-who"><b>New group chat</b><small>Chat with 2 or more friends at once</small></span></button>';
      if (!data.groups.length) h += '<p class="jgf-empty">No group chats yet. Make one and pick a few friends to chat with together.</p>';
      h += data.groups.map(function (g) {
        return '<button class="jgf-row" data-f="group" data-g="' + g.id + '">' + gFaces(g.members) +
          '<span class="jgf-who"><b>' + esc(g.name) + '</b><small class="' + (g.online ? 'on' : '') + '">' + g.members.length + ' people' + (g.online ? ' · ● ' + g.online + ' online' : '') + '</small></span>' +
          (g.unread ? '<b class="jgf-dot">' + (g.unread > 99 ? '99+' : g.unread) + '</b>' : '<span class="jgf-go">💬</span>') + '</button>';
      }).join('');
    } else if (tab === 'newgroup') {
      h = '<div class="jgf-addbox"><h4 class="jgf-sub"><button class="jgf-back2" data-f="tab" data-t="groups" aria-label="Back">‹</button> New group chat</h4>' +
        '<input id="jgf-gname" class="jgf-inp" maxlength="40" placeholder="Group name" autocomplete="off">' +
        '<p>Pick at least 2 friends <small class="jgf-pickn">' + Object.keys(pick).length + ' picked</small></p></div>' + pickList(data.friends) +
        (data.friends.length >= 2 ? '<div class="jgf-addbox"><button class="jgf-wide" data-f="gcreate">Create group</button><p class="jgf-msg" id="jgf-gmsg"></p></div>' : '<p class="jgf-empty">You need at least 2 friends to make a group.</p>');
    } else if (tab === 'requests') {
      if (!data.incoming.length && !data.outgoing.length) h = '<p class="jgf-empty">No friend requests right now.</p>';
      h += data.incoming.map(function (f) {
        return '<div class="jgf-row">' + head(f) + '<span class="jgf-who"><b>' + esc(f.username) + '</b><small>Wants to be friends</small></span>' +
          '<button class="jgf-yes" data-f="accept" data-u="' + esc(f.username) + '">Accept</button><button class="jgf-no" data-f="decline" data-u="' + esc(f.username) + '" aria-label="Decline">✕</button></div>';
      }).join('');
      if (data.outgoing.length) h += '<h4>Sent</h4>' + data.outgoing.map(function (f) {
        return '<div class="jgf-row">' + head(f) + '<span class="jgf-who"><b>' + esc(f.username) + '</b><small>Waiting for them to accept</small></span>' +
          '<button class="jgf-no" data-f="cancel" data-u="' + esc(f.username) + '">Cancel</button></div>';
      }).join('');
    } else {
      h = '<div class="jgf-addbox"><p>Type your friend\'s Johnny Games username. They\'ll get a request, and once they accept you can chat.</p>' +
        '<div class="jgf-addrow"><input id="jgf-add" maxlength="20" placeholder="Username" autocapitalize="off" spellcheck="false" autocomplete="off"><button data-f="add">Send request</button></div>' +
        '<p class="jgf-msg" id="jgf-addmsg"></p><p class="jgf-me">Your username is <b>' + esc(acct().u) + '</b>. Tell your friends to add you!</p></div>';
    }
    return h;
  }
  function render() {
    if (!m) return;
    var n = data.incoming.length;
    var h = '<div class="jgf-box' + (view === 'chat' ? ' chatting' : '') + '"><div class="jgf-side"><div class="jgf-top"><h2>' + (snap() ? '<span class="jgf-snapcam">📸</span><span class="jgf-snaplogo">Snapmatic</span>' : 'Friends') + '</h2><button class="jgf-x" data-f="close" aria-label="Close">×</button></div>' +
      '<div class="jgf-tabs"><button data-f="tab" data-t="friends" class="' + (tab === 'friends' ? 'on' : '') + '">Friends <small>' + data.friends.length + '</small></button>' +
      '<button data-f="tab" data-t="groups" class="' + (tab === 'groups' || tab === 'newgroup' ? 'on' : '') + '">Groups' + (gUnread() ? ' <b class="jgf-dot">' + gUnread() + '</b>' : '') + '</button>' +
      '<button data-f="tab" data-t="requests" class="' + (tab === 'requests' ? 'on' : '') + '">Requests' + (n ? ' <b class="jgf-dot">' + n + '</b>' : '') + '</button>' +
      '<button data-f="tab" data-t="add" class="' + (tab === 'add' ? 'on' : '') + '">Add</button></div>' +
      '<div class="jgf-list">' + list() + '</div></div><div class="jgf-chat"></div></div>';
    m.innerHTML = h;
    if (view === 'chat' && (chatWith || groupId)) renderChat(true);
    else m.querySelector('.jgf-chat').innerHTML = (snap() ? '<p class="jgf-pick">📸<br>Pick a friend or crew to send a Snapmatic</p>' : '<p class="jgf-pick">💬<br>Pick a friend or group to chat</p>');
  }

  // ---------- chat ----------
  function friendOf(u) { for (var i = 0; i < data.friends.length; i++) if (data.friends[i].username === u) return data.friends[i]; return { username: u }; }
  function groupOf(id) { for (var i = 0; i < data.groups.length; i++) if (data.groups[i].id === id) return data.groups[i]; return null; }
  function gUnread() { return data.groups.reduce(function (a, g) { return a + (g.unread || 0); }, 0); }
  // little stack of up to 3 member faces for a group row
  function gFaces(members) {
    var me = (acct() || {}).u, ms = (members || []).filter(function (x) { return x.username !== me; }).slice(0, 3);
    return '<span class="jgf-gfaces n' + ms.length + '">' + ms.map(function (x) { return head(x, 'g'); }).join('') + '</span>';
  }
  function pickList(list) {
    if (!list.length) return '';
    return '<div class="jgf-picks">' + list.map(function (f) {
      return '<button class="jgf-row jgf-pk' + (pick[f.username] ? ' on' : '') + '" data-f="pick" data-u="' + esc(f.username) + '">' + head(f) +
        '<span class="jgf-who"><b>' + esc(f.username) + '</b><small class="' + (f.online ? 'on' : '') + '">' + (f.online ? '● Online' : esc(ago(f.last_seen))) + '</small></span><span class="jgf-tick">✓</span></button>';
    }).join('') + '</div>';
  }
  function openGroup(id) {
    chatWith = null; groupId = id; gInfo = groupOf(id); panel = null; view = 'chat'; msgs = []; menuOpen = false; poll.key = null; render(); poll(true);
    stopChat(); chatTimer = setInterval(function () { if (doc.visibilityState !== 'hidden') poll(); }, 3500);
  }
  function openChat(u) {
    groupId = null; gInfo = null; panel = null;
    chatWith = u; view = 'chat'; msgs = []; menuOpen = false; render(); poll(true);
    stopChat(); chatTimer = setInterval(function () { if (doc.visibilityState !== 'hidden') poll(); }, 3500);
  }
  function stopChat() { if (chatTimer) clearInterval(chatTimer); chatTimer = null; }
  function poll(first) {
    if (groupId) return pollGroup(first);
    var who = chatWith; if (!who) return;
    api({ action: 'dm_thread', username: who }).then(function (r) {
      if (who !== chatWith) return;
      if (r.error) { if (first) toast('⚠️', r.error); if (r._status === 403) { chatWith = null; view = 'list'; stopChat(); render(); load(); } return; }
      var f = friendOf(who); f.online = r.online; f.playing = r.playing;
      var key = JSON.stringify(r.messages.map(function (x) { return [x.id, x.seen]; }));
      if (key !== poll.key || first) { poll.key = key; msgs = r.messages; renderMsgs(); }
      renderChatHead();
      if (f.unread) { counts.unread = Math.max(0, (counts.unread || 0) - f.unread); f.unread = 0; badge(); changed(); var l = m.querySelector('.jgf-list'); if (l && tab === 'friends') l.innerHTML = list(); }
    });
  }
  function pollGroup(first) {
    var gid = groupId;
    api({ action: 'group_thread', id: gid }).then(function (r) {
      if (gid !== groupId) return;
      if (r.error) { if (first) toast('⚠️', r.error); if (r._status === 403) { groupId = null; gInfo = null; panel = null; view = 'list'; tab = 'groups'; stopChat(); render(); load(); } return; }
      var old = gInfo ? JSON.stringify([gInfo.name, gInfo.mine, (gInfo.members || []).map(function (x) { return [x.username, x.online, x.playing, x.owner]; })]) : '';
      gInfo = { id: r.id, name: r.name, mine: r.mine, members: r.members };
      var key = JSON.stringify(r.messages.map(function (x) { return [x.id, x.body]; }));
      if (key !== poll.key || first) { poll.key = key; msgs = r.messages; renderMsgs(); }
      if (old !== JSON.stringify([gInfo.name, gInfo.mine, gInfo.members.map(function (x) { return [x.username, x.online, x.playing, x.owner]; })])) { renderChatHead(); var ae = doc.activeElement; if (panel && !(ae && ae.id === 'jgf-grename')) renderPanel(); }
      var g = groupOf(gid);
      if (g) { g.name = r.name; if (g.unread) { counts.unread = Math.max(0, (counts.unread || 0) - g.unread); g.unread = 0; badge(); changed(); var l = m.querySelector('.jgf-list'); if (l && tab === 'groups') l.innerHTML = list(); } }
    });
  }
  function renderChat() {
    var c = m.querySelector('.jgf-chat'); if (!c) return;
    c.innerHTML = '<div class="jgf-chead"></div><div class="jgf-msgs"><p class="jgf-pick">Loading…</p></div>' +
      '<div class="jgf-send"><textarea id="jgf-in" rows="1" maxlength="500" placeholder="' + (snap() ? 'Snapmatic ' : 'Message ') + esc(groupId ? (gInfo ? gInfo.name : 'the group') : chatWith) + '"></textarea><button data-f="send" aria-label="Send">➤</button></div>' +
      '<p class="jgf-safe">🛡️ Chat is filtered. Never share your real name, address, school, phone number or passwords.</p><div class="jgf-panel"></div>';
    renderChatHead(); if (msgs.length) renderMsgs(); renderPanel();
    var i = doc.getElementById('jgf-in'); if (i && innerWidth > 700) i.focus();
  }
  function renderChatHead() {
    var c = m && m.querySelector('.jgf-chead'); if (!c) return;
    if (groupId) {
      var g = gInfo || groupOf(groupId) || { name: 'Group', members: [] }, on = (g.members || []).filter(function (x) { return x.online && !x.me; }).length;
      c.innerHTML = '<button class="jgf-back" data-f="back" aria-label="Back">‹</button>' + gFaces(g.members) +
        '<button class="jgf-who jgf-gtitle" data-f="members"><b>' + esc(g.name) + '</b><small class="' + (on ? 'on' : '') + '">' + (g.members || []).length + ' people' + (on ? ' · ● ' + on + ' online' : '') + ' · tap for members</small></button>' +
        '<button class="jgf-more" data-f="menu" aria-label="More">⋯</button>' +
        (menuOpen ? '<div class="jgf-menu"><button data-f="members" data-open="1">👥 Members</button><button data-f="members" data-open="1">➕ Add friends</button><button data-f="members" data-open="1">✏️ Rename</button><button data-f="gleave">🚪 Leave group</button></div>' : '');
      return;
    }
    var f = friendOf(chatWith);
    c.innerHTML = '<button class="jgf-back" data-f="back" aria-label="Back">‹</button>' + head(f, 'sm') +
      '<span class="jgf-who"><b>' + esc(chatWith) + '</b><small class="' + (f.online ? 'on' : '') + '">' + (f.online ? (f.playing ? '🎮 Playing ' + esc(f.playing) : '● Online') : 'Offline') + '</small></span>' +
      '<button class="jgf-more" data-f="menu" aria-label="More">⋯</button>' +
      (menuOpen ? '<div class="jgf-menu"><button data-f="report" data-u="' + esc(chatWith) + '">🚩 Report</button><button data-f="unfriend" data-u="' + esc(chatWith) + '">Unfriend</button><button data-f="block" data-u="' + esc(chatWith) + '">⛔ Block</button></div>' : '');
  }
  function renderMsgs() {
    var box = m && m.querySelector('.jgf-msgs'); if (!box) return;
    var near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    var last = null, lastMine = -1, prevFrom = null; msgs.forEach(function (x, i) { if (x.mine) lastMine = i; });
    box.innerHTML = msgs.length ? msgs.map(function (x, i) {
      var d = new Date(x.at), day = d.toDateString(), sep = day !== last ? '<p class="jgf-day">' + (day === new Date().toDateString() ? 'Today' : d.toLocaleDateString()) + '</p>' : ''; if (sep) prevFrom = null; last = day;
      if (x.system) { prevFrom = null; return sep + '<p class="jgf-sys">' + esc(x.body) + '</p>'; }
      if (groupId) {
        var showName = !x.mine && x.from !== prevFrom; prevFrom = x.mine ? '\u0000me' : x.from;
        return sep + '<div class="jgf-b ' + (x.mine ? 'me' : 'them') + (x.hidden ? ' hid' : '') + '" data-id="' + x.id + '">' + (showName ? '<em>' + esc(x.from) + '</em>' : '') + '<span>' + esc(x.body) + '</span><small>' +
          d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</small></div>';
      }
      return sep + '<div class="jgf-b ' + (x.mine ? 'me' : 'them') + '" data-id="' + x.id + '"><span>' + esc(x.body) + '</span><small>' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + (i === lastMine && x.seen ? ' · Seen' : '') + '</small></div>';
    }).join('') : '<p class="jgf-pick">Say hi to ' + esc(groupId ? 'the group' : chatWith) + '! 👋</p>';
    if (near || !renderMsgs.done) box.scrollTop = box.scrollHeight; renderMsgs.done = 1;
  }

  // ---------- group members sheet ----------
  function renderPanel() {
    var p = m && m.querySelector('.jgf-panel'); if (!p) return;
    if (!groupId || panel !== 'members') { p.classList.remove('open'); p.innerHTML = ''; return; }
    var g = gInfo || { name: '', members: [] }, inG = {};
    (g.members || []).forEach(function (x) { inG[x.username] = 1; });
    var canAdd = data.friends.filter(function (f) { return !inG[f.username]; });
    p.classList.add('open');
    p.innerHTML = '<div class="jgf-ptop"><b>Group info</b><button class="jgf-x" data-f="members" aria-label="Close">×</button></div><div class="jgf-pbody">' +
      '<h4>Name</h4><div class="jgf-addrow"><input id="jgf-grename" class="jgf-inp" maxlength="40" value="' + esc(g.name) + '"><button data-f="grename">Save</button></div>' +
      '<h4>' + (g.members || []).length + ' people</h4>' + (g.members || []).map(function (x) {
        return '<div class="jgf-row">' + head(x) + '<span class="jgf-who"><b>' + esc(x.username) + (x.me ? ' (you)' : '') + (x.owner ? ' <i class="jgf-own">Owner</i>' : '') + '</b><small class="' + (x.online ? 'on' : '') + '">' +
          (x.online ? (x.playing ? '🎮 Playing ' + esc(x.playing) : '● Online') : 'Offline') + '</small></span>' +
          (x.me ? '' : '<button class="jgf-no" data-f="greport" data-u="' + esc(x.username) + '" title="Report" aria-label="Report">🚩</button>') +
          (g.mine && !x.me ? '<button class="jgf-no" data-f="gkick" data-u="' + esc(x.username) + '">Remove</button>' : '') + '</div>';
      }).join('') +
      '<h4>Add friends <small class="jgf-pickn">' + Object.keys(pick).length + ' picked</small></h4>' +
      (canAdd.length ? pickList(canAdd) + '<button class="jgf-wide" data-f="gadd">Add to group</button>' : '<p class="jgf-note">All your friends are already here.</p>') +
      '<button class="jgf-wide jgf-danger" data-f="gleave">🚪 Leave group</button></div>';
  }

  // ---------- actions ----------
  async function act(f, u, b) {
    if (f === 'add') {
      var i = doc.getElementById('jgf-add'), out = doc.getElementById('jgf-addmsg'), name = (i.value || '').trim().toLowerCase();
      if (!name) return; out.className = 'jgf-msg'; out.textContent = 'Sending…';
      var r = await api({ action: 'friend_add', username: name });
      if (r.error) { out.className = 'jgf-msg bad'; out.textContent = r.error; return; }
      out.className = 'jgf-msg ok'; i.value = '';
      out.textContent = r.status === 'friends' ? '🎉 You and ' + (r.username || name) + ' are now friends!' : 'Request sent to ' + (r.username || name) + '!';
      if (r.status === 'friends' && window.JGL) JGL.confetti && JGL.confetti();
      return load();
    }
    if (f === 'accept' || f === 'decline' || f === 'cancel') {
      if (b) b.disabled = true;
      await api(f === 'cancel' ? { action: 'friend_remove', username: u } : { action: 'friend_respond', username: u, accept: f === 'accept' });
      if (f === 'accept') toast('🎉', 'You and ' + u + ' are friends now!', 'Say hi in a DM');
      counts.requests = Math.max(0, (counts.requests || 0) - (f === 'cancel' ? 0 : 1)); badge();
      return load();
    }
    if (f === 'send') {
      var inp = doc.getElementById('jgf-in'), text = (inp.value || '').trim(); if (!text || act.busy) return;
      act.busy = true; inp.value = '';
      msgs.push({ id: 0, body: text, at: new Date().toISOString(), mine: true }); renderMsgs();
      var s = await api(groupId ? { action: 'group_send', id: groupId, body: text } : { action: 'dm_send', username: chatWith, body: text }); act.busy = false;
      if (s.error) { msgs.pop(); renderMsgs(); inp.value = text; toast('⚠️', s.error); return; }
      msgs[msgs.length - 1] = s.message; renderMsgs(); poll();
      return;
    }
    if (f === 'gcreate') {
      var gn = doc.getElementById('jgf-gname'), gm = doc.getElementById('jgf-gmsg'), names = Object.keys(pick);
      if (!gn || act.busy) return;
      var nm = (gn.value || '').trim();
      if (!nm) { gm.className = 'jgf-msg bad'; gm.textContent = 'Give your group a name.'; return gn.focus(); }
      if (names.length < 2) { gm.className = 'jgf-msg bad'; gm.textContent = 'Pick at least 2 friends.'; return; }
      act.busy = true; gm.className = 'jgf-msg'; gm.textContent = 'Making group…';
      var cr = await api({ action: 'group_create', name: nm, usernames: names }); act.busy = false;
      if (cr.error) { gm.className = 'jgf-msg bad'; gm.textContent = cr.error; return; }
      toast('🎉', 'Group made!', 'Say hi to everyone'); pick = {}; tab = 'groups';
      await load(); return openGroup(cr.id);
    }
    if (f === 'grename') {
      var ri = doc.getElementById('jgf-grename'), nn = ri && (ri.value || '').trim(); if (!nn || (gInfo && nn === gInfo.name)) return;
      var rn = await api({ action: 'group_rename', id: groupId, name: nn });
      if (rn.error) return toast('⚠️', rn.error);
      toast('✏️', 'Group renamed'); if (gInfo) gInfo.name = rn.name; renderChatHead(); return poll();
    }
    if (f === 'gadd') {
      var an = Object.keys(pick); if (!an.length) return toast('👥', 'Pick some friends to add first');
      if (b) b.disabled = true;
      var ad = await api({ action: 'group_add', id: groupId, usernames: an }); pick = {};
      if (ad.error) { toast('⚠️', ad.error); return renderPanel(); }
      toast(ad.added && ad.added.length ? '➕' : '⚠️', ad.added && ad.added.length ? 'Added ' + ad.added.join(', ') : 'Nobody was added', ad.skipped && ad.skipped.length ? 'Couldn\'t add: ' + ad.skipped.join(', ') : '');
      return poll();
    }
    if (f === 'gkick') {
      if (b && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure?'; return; }
      var kk = await api({ action: 'group_kick', id: groupId, username: u });
      if (kk.error) return toast('⚠️', kk.error);
      toast('👋', 'Removed ' + u); return poll();
    }
    if (f === 'greport') {
      var theirs = msgs.filter(function (x) { return x.from === u && !x.mine && !x.system; }).pop();
      var gr = await api({ action: 'report', username: u, group_message_id: theirs ? theirs.id : null, reason: 'group chat' });
      return toast(gr.ok ? '🚩' : '⚠️', gr.ok ? 'Thanks, we got your report' : (gr.error || 'Could not send report'), gr.ok ? 'You can also block them from their DM' : '');
    }
    if (f === 'gleave') {
      if (b && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to leave'; return; }
      await api({ action: 'group_leave', id: groupId });
      toast('🚪', 'You left ' + (gInfo ? gInfo.name : 'the group'));
      stopChat(); groupId = null; gInfo = null; panel = null; menuOpen = false; view = 'list'; tab = 'groups'; await load(); return render();
    }
    if (f === 'report') {
      menuOpen = false;
      var lastTheirs = msgs.filter(function (x) { return !x.mine; }).pop();
      var rr = await api({ action: 'report', username: u, message_id: lastTheirs ? lastTheirs.id : null, reason: 'chat' });
      toast(rr.ok ? '🚩' : '⚠️', rr.ok ? 'Thanks, we got your report' : (rr.error || 'Could not send report'), rr.ok ? 'You can also block them so they can\'t message you' : '');
      return renderChatHead();
    }
    if (f === 'unfriend' || f === 'block') {
      if (b && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = f === 'block' ? 'Tap again to block' : 'Tap again to unfriend'; return; }
      await api({ action: f === 'block' ? 'block' : 'friend_remove', username: u });
      toast(f === 'block' ? '⛔' : '👋', f === 'block' ? u + ' is blocked' : 'Removed ' + u, f === 'block' ? 'They can\'t add or message you' : '');
      stopChat(); chatWith = null; view = 'list'; menuOpen = false; await load(); return render();
    }
  }

  var css =
    '#jgf-btn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border:1px solid #ffffff27;border-radius:10px;background:#ffffff0d;color:#fff;font:750 13px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap;flex:0 0 auto;margin-left:8px;position:relative}' +
    '#jgf-btn:hover{background:#ffffff1c}@media(max-width:700px){#jgf-btn .l{display:none}}' +
    '.console-rail.jgf-t1 #jgf-btn .l,.console-rail.jgf-t1 #jga-btn .l{display:none}.console-rail.jgf-t1 #jgf-btn,.console-rail.jgf-t1 #jga-btn{padding:0 10px}' +
    '.console-rail.jgf-t1 .tab{min-width:0;flex-shrink:0;padding:0 10px}' +
    '.console-rail.jgf-t2 .rail-link,.console-rail.jgf-t2 .brand-copy{display:none!important}' +
    '.jgf-dot{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff3b4e;color:#fff;font:800 11px Inter,system-ui,sans-serif}' +
    '#jgf-m{position:fixed;inset:0;z-index:100000;display:none;place-items:center;background:rgba(5,8,16,.72);backdrop-filter:blur(6px);font-family:Inter,system-ui,sans-serif;color:#eef2ff}#jgf-m.open{display:grid}' +
    '#jgf-m button{font:inherit;color:inherit;cursor:pointer}' +
    '.jgf-box{width:min(940px,96vw);height:min(640px,92vh);display:grid;grid-template-columns:330px 1fr;background:#121726;border:1px solid #ffffff1f;border-radius:18px;overflow:hidden;box-shadow:0 30px 80px #000a}' +
    '.jgf-side{display:flex;flex-direction:column;min-height:0;border-right:1px solid #ffffff14}' +
    '.jgf-top{display:flex;align-items:center;justify-content:space-between;padding:16px 16px 8px}.jgf-top h2{margin:0;font-size:22px}' +
    '.jgf-x{width:34px;height:34px;border:0;border-radius:50%;background:#ffffff12;font-size:22px!important}' +
    '.jgf-tabs{display:flex;gap:6px;padding:4px 12px 10px}.jgf-tabs button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:34px;border:1px solid #ffffff1f;border-radius:999px;background:transparent;font-weight:700!important;font-size:13px!important}' +
    '.jgf-tabs button.on{background:#fff;color:#111!important}.jgf-tabs small{opacity:.6}' +
    '.jgf-list{flex:1;overflow:auto;padding:0 8px 12px}.jgf-list h4{margin:14px 8px 6px;font-size:12px;opacity:.6;text-transform:uppercase;letter-spacing:.05em}' +
    '.jgf-row{display:flex;align-items:center;gap:10px;width:100%;padding:8px;border:0;border-radius:12px;background:transparent;text-align:left}button.jgf-row:hover{background:#ffffff0f}' +
    '.jgf-head{flex:0 0 auto;width:46px;height:46px;border-radius:50%;background:#2a3350;overflow:hidden;display:grid;place-items:center}.jgf-head.sm{width:38px;height:38px}' +
    '.jgf-head img,.jgf-head svg{width:100%;height:100%;object-fit:cover}' +
    '.jgf-who{flex:1;min-width:0;display:flex;flex-direction:column}.jgf-who b{font-size:15px;overflow:hidden;text-overflow:ellipsis}.jgf-who small{font-size:12px;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.jgf-who small.on{color:#4ade80;opacity:1}' +
    '.jgf-go{opacity:.35}.jgf-yes{height:32px;padding:0 12px;border:0;border-radius:8px;background:#22c55e;color:#fff!important;font-weight:800!important}.jgf-no{height:32px;padding:0 10px;border:1px solid #ffffff26;border-radius:8px;background:transparent}' +
    '.jgf-empty,.jgf-pick{margin:30px 16px;text-align:center;opacity:.6;line-height:1.5}.jgf-pick{font-size:15px}' +
    '.jgf-addbox{padding:6px 8px}.jgf-addbox p{opacity:.75;font-size:14px;line-height:1.45}.jgf-addrow{display:flex;gap:8px}' +
    '#jgf-add{flex:1;min-width:0;height:42px;padding:0 12px;border:1px solid #ffffff2a;border-radius:10px;background:#0b0f1a;color:#fff;font:600 15px Inter,system-ui,sans-serif}' +
    '.jgf-addrow button,.jgf-send button{height:42px;padding:0 14px;border:0;border-radius:10px;background:#3b82f6;color:#fff!important;font-weight:800!important}' +
    '.jgf-msg{min-height:20px;margin:10px 2px!important}.jgf-msg.ok{color:#4ade80}.jgf-msg.bad{color:#ff7b86}.jgf-me{margin-top:24px!important;padding:12px;border-radius:12px;background:#ffffff0a}' +
    '.jgf-chat{display:flex;flex-direction:column;min-height:0;position:relative}' +
    '.jgf-chead{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #ffffff14;position:relative}' +
    '.jgf-back{display:none;width:34px;height:34px;border:0;border-radius:50%;background:#ffffff12;font-size:24px!important;line-height:1}' +
    '.jgf-more{width:34px;height:34px;border:0;border-radius:50%;background:#ffffff12;font-size:18px!important}' +
    '.jgf-menu{position:absolute;right:12px;top:54px;z-index:2;display:flex;flex-direction:column;min-width:170px;padding:6px;border:1px solid #ffffff22;border-radius:12px;background:#1b2236;box-shadow:0 10px 30px #0008}' +
    '.jgf-menu button{padding:10px 12px;border:0;border-radius:8px;background:transparent;text-align:left;font-weight:650!important}.jgf-menu button:hover{background:#ffffff12}' +
    '.jgf-msgs{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:6px}' +
    '.jgf-day{align-self:center;margin:8px 0;font-size:11px;opacity:.5;text-transform:uppercase;letter-spacing:.06em}' +
    '.jgf-b{max-width:75%;display:flex;flex-direction:column}.jgf-b span{padding:9px 13px;border-radius:18px;font-size:15px;line-height:1.35;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.jgf-b small{font-size:10.5px;opacity:.45;margin:2px 8px 0}.jgf-b.me{align-self:flex-end;align-items:flex-end}.jgf-b.me span{background:#3b82f6;color:#fff;border-bottom-right-radius:6px}' +
    '.jgf-b.them span{background:#262f47;border-bottom-left-radius:6px}' +
    '.jgf-send{display:flex;gap:8px;padding:10px 12px 4px;border-top:1px solid #ffffff14}' +
    '#jgf-in{flex:1;min-width:0;resize:none;height:42px;padding:11px 14px;border:1px solid #ffffff2a;border-radius:21px;background:#0b0f1a;color:#fff;font:500 15px Inter,system-ui,sans-serif}.jgf-send button{width:46px;border-radius:50%;padding:0}' +
    '.jgf-safe{margin:4px 14px 10px;font-size:11.5px;opacity:.5;text-align:center}' +
    '@media(max-width:700px){.jgf-box{grid-template-columns:1fr;width:100vw;height:100%;border-radius:0;border:0}.jgf-chat{display:none}.jgf-box.chatting .jgf-side{display:none}.jgf-box.chatting .jgf-chat{display:flex}.jgf-back{display:block}.jgf-side{border:0}}' +
    '.jgf-tabs button{padding:0 6px}' +
    '.jgf-gfaces{flex:0 0 auto;position:relative;width:46px;height:46px}.jgf-gfaces .jgf-head{position:absolute;width:30px;height:30px;border:2px solid #121726}' +
    '.jgf-gfaces.n1 .jgf-head{width:46px;height:46px;border:0;left:0;top:0}.jgf-gfaces.n2 .jgf-head:nth-child(1){left:0;top:0}.jgf-gfaces.n2 .jgf-head:nth-child(2){right:0;bottom:0}' +
    '.jgf-gfaces.n3 .jgf-head:nth-child(1){left:8px;top:-2px}.jgf-gfaces.n3 .jgf-head:nth-child(2){left:-2px;bottom:-2px}.jgf-gfaces.n3 .jgf-head:nth-child(3){right:-2px;bottom:-2px}' +
    '.jgf-chead .jgf-gfaces{width:38px;height:38px}.jgf-chead .jgf-gfaces .jgf-head{width:25px;height:25px}.jgf-chead .jgf-gfaces.n1 .jgf-head{width:38px;height:38px}' +
    '.jgf-gico{background:#3b82f6;font-size:24px;color:#fff}.jgf-newg{margin-bottom:4px}' +
    '.jgf-gtitle{border:0;background:transparent;text-align:left;padding:0}' +
    '.jgf-sub{display:flex;align-items:center;gap:8px;margin:2px 0 10px!important;font-size:16px!important;opacity:1!important;text-transform:none!important;letter-spacing:0!important}' +
    '.jgf-back2{width:30px;height:30px;border:0;border-radius:50%;background:#ffffff12;font-size:20px!important;line-height:1}' +
    '.jgf-inp{width:100%;box-sizing:border-box;min-width:0;height:42px;padding:0 12px;border:1px solid #ffffff2a;border-radius:10px;background:#0b0f1a;color:#fff;font:600 15px Inter,system-ui,sans-serif}' +
    '.jgf-addrow .jgf-inp{flex:1;width:auto}.jgf-pickn{opacity:.6;font-weight:600;margin-left:6px;text-transform:none;letter-spacing:0}' +
    '.jgf-tick{flex:0 0 auto;width:26px;height:26px;border-radius:50%;border:2px solid #ffffff40;display:grid;place-items:center;color:transparent;font-weight:900}' +
    '.jgf-pk.on .jgf-tick{background:#3b82f6;border-color:#3b82f6;color:#fff}.jgf-pk.on{background:#3b82f61a}' +
    '.jgf-wide{width:100%;height:44px;margin-top:10px;border:0;border-radius:10px;background:#3b82f6;color:#fff!important;font-weight:800!important}.jgf-wide:disabled{opacity:.5}' +
    '.jgf-danger{background:#ff3b4e22;color:#ff7b86!important;margin-top:18px}' +
    '.jgf-sys{align-self:center;max-width:85%;margin:4px 0;padding:4px 12px;border-radius:999px;background:#ffffff0c;font-size:12px;opacity:.7;text-align:center}' +
    '.jgf-b em{font-style:normal;font-size:12px;font-weight:750;opacity:.7;margin:4px 10px 2px}.jgf-b.hid span{opacity:.5;font-style:italic}' +
    '.jgf-panel{position:absolute;inset:0;z-index:3;display:none;flex-direction:column;background:#121726}.jgf-panel.open{display:flex}' +
    '.jgf-ptop{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #ffffff14;font-size:17px}' +
    '.jgf-pbody{flex:1;overflow:auto;padding:4px 12px 16px}.jgf-pbody h4{margin:16px 4px 6px;font-size:12px;opacity:.6;text-transform:uppercase;letter-spacing:.05em}' +
    '.jgf-pbody .jgf-row .jgf-no{flex:0 0 auto}.jgf-own{font-style:normal;font-size:10.5px;font-weight:800;padding:1px 6px;margin-left:4px;border-radius:6px;background:#facc1533;color:#facc15;vertical-align:2px}' +
    '.jgf-note{opacity:.6;font-size:13px;margin:4px}' +
    '.jgx-friend{display:flex;align-items:center;gap:10px;width:100%;margin:0 0 6px;padding:6px;border:0;background:rgba(30,45,60,.6);color:#fff;text-align:left;cursor:pointer}.jgx-friend:hover{outline:2px solid #fff}' +
    '.jgx-friend .jgf-head{border-radius:0;width:44px;height:44px}.jgx-friend small{display:block;opacity:.75;font-size:12px}.jgx-friend small.on{color:#7be07b}';

  /* Keep the top bar from overflowing. The Friends button sits at the far right,
     so when the bar runs out of room it was the one getting cut off. If things
     don't fit we step down: 1) icon-only Friends/Sign up + tighter tabs,
     2) also hide the "Popular now" link and the logo text. */
  function fitRail(rail) {
    if (!rail || rail.dataset.jgfFit) return;
    rail.dataset.jgfFit = 1;
    var over = function () { return rail.scrollWidth > rail.clientWidth + 1; };
    var queued = false;
    var fit = function () {
      queued = false;
      rail.classList.remove('jgf-t1', 'jgf-t2');
      if (getComputedStyle(rail).display === 'none') return;
      if (over()) rail.classList.add('jgf-t1');
      if (over()) rail.classList.add('jgf-t2');
    };
    var later = function () { if (!queued) { queued = true; requestAnimationFrame(fit); } };
    window.addEventListener('resize', later);
    if (window.ResizeObserver) new ResizeObserver(later).observe(rail);
    // buttons change text (sign in, badges, coin count) so re-check when they do
    if (window.MutationObserver) new MutationObserver(later).observe(rail, { childList: true, subtree: true, characterData: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(later);
    fit();
  }

  function init() {
    var st = doc.createElement('style'); st.textContent = css; doc.head.appendChild(st);
    if (!isPlay) {
      var place = function () {
        var after = doc.getElementById('jga-btn'); if (!after) return setTimeout(place, 300);
        btn = doc.createElement('button'); btn.id = 'jgf-btn'; btn.type = 'button'; btn.title = snap() ? 'Snapmatic' : 'Friends and messages';
        after.parentNode.insertBefore(btn, after.nextSibling); btn.onclick = function () { open(); }; badge();
        fitRail(btn.closest('.console-rail'));
      };
      place();
    }
    setTimeout(presence, isPlay ? 5000 : 1500);
    setInterval(presence, 30000);
    doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible') presence(); });
    if (window.JGAvatar && JGAvatar.onChange) JGAvatar.onChange(function () { clearTimeout(init.t); init.t = setTimeout(presence, 1500); });
    doc.addEventListener('jg-theme', function () { badge(); if (btn) btn.title = snap() ? 'Snapmatic' : 'Friends and messages'; if (m && m.classList.contains('open')) { if (view === 'chat' && (chatWith || groupId)) { var h2 = m.querySelector('.jgf-top h2'); if (h2) h2.innerHTML = snap() ? '<span class="jgf-snapcam">📸</span><span class="jgf-snaplogo">Snapmatic</span>' : 'Friends'; } else render(); } });
    window.JGFriends = {
      open: open, onChange: function (f) { listeners.push(f); },
      online: function () { return data.friends.filter(function (f) { return f.online; }); },
      all: function () { return data.friends.slice(); }, counts: function () { return counts; }, refresh: load,
      signedIn: function () { return !!acct(); }, head: head
    };
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
})();
